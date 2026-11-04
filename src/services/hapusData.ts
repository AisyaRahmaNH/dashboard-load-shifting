/**
 * hapusData.ts — admin menghapus data hari yang tidak terpakai, seluruh hari atau rentang jam (SPEC 7.45).
 * Yang bisa dihapus: riwayat telemetri Firebase (grafik), log kejadian Firebase, dan salinan per menit di browser ini.
 * Aturan Firebase hanya mengizinkan peran admin MENGHAPUS (tidak mengubah) `telemetri/<tanggal>[/<detik>]` dan
 * `kejadian/<id>` (firebase/database.rules.json; perlu di-Publish di console).
 */
import { endAt, get, orderByKey, query, ref, remove, startAt, update } from "firebase/database";
import { db } from "../lib/firebase";
import { awalanPushId, segarkanRiwayat } from "./riwayat";
import { barisLokal, hapusRentangLokal } from "./rekamanLokal";

export interface RencanaHapus {
  /** "YYYY-MM-DD" (WIB) */
  tanggal: string;
  /** null = seluruh hari; selain itu rentang jam "HH:MM" (sampai boleh "24:00") */
  jam: { dari: string; sampai: string } | null;
  telemetri: boolean;
  kejadian: boolean;
  lokal: boolean;
}
export interface HasilPeriksa {
  awal: number;
  akhir: number;
  kunciTelemetri: string[];
  /** true = seluruh node tanggal dihapus sekaligus */
  seluruhHari: boolean;
  kunciKejadian: string[];
  nLokal: number;
}

/** Rentang waktu [awal, akhir) rencana, ms. */
export function rentangHapus(r: RencanaHapus): [number, number] {
  const hari = Date.parse(`${r.tanggal}T00:00:00+07:00`);
  if (!r.jam) return [hari, hari + 86_400_000];
  const keMs = (j: string) => {
    const [h, m] = j.split(":").map(Number);
    return hari + (h * 60 + m) * 60_000;
  };
  return [keMs(r.jam.dari), keMs(r.jam.sampai)];
}

/** Hitung dulu apa saja yang akan terhapus (belum menghapus apa pun). */
export async function periksaHapus(rumahId: string, r: RencanaHapus): Promise<HasilPeriksa> {
  const [awal, akhir] = rentangHapus(r);
  let kunciTelemetri: string[] = [];
  let kunciKejadian: string[] = [];
  if (r.telemetri && db) {
    const snap = await get(ref(db, `rumah/${rumahId}/telemetri/${r.tanggal}`));
    snap.forEach((anak) => {
      const ts = Number(anak.key) * 1000;
      if (!r.jam || (ts >= awal && ts < akhir)) kunciTelemetri.push(anak.key!);
    });
  }
  if (r.kejadian && db) {
    const q = query(ref(db, `rumah/${rumahId}/kejadian`), orderByKey(), startAt(awalanPushId(awal - 60_000)), endAt(awalanPushId(akhir) + "~"));
    const snap = await get(q);
    snap.forEach((anak) => {
      const ts = Number((anak.val() as { ts?: unknown })?.ts);
      if (ts >= awal && ts < akhir) kunciKejadian.push(anak.key!);
    });
  }
  kunciTelemetri = [...new Set(kunciTelemetri)];
  kunciKejadian = [...new Set(kunciKejadian)];
  return { awal, akhir, kunciTelemetri, seluruhHari: !r.jam, kunciKejadian, nLokal: r.lokal ? barisLokal(awal, akhir).length : 0 };
}

/** Jalankan penghapusan hasil `periksaHapus`. Melempar galat bila Firebase menolak (mis. Rules belum di-Publish). */
export async function jalankanHapus(rumahId: string, r: RencanaHapus, p: HasilPeriksa) {
  if (db && p.kunciTelemetri.length) {
    const jalur = `rumah/${rumahId}/telemetri/${r.tanggal}`;
    if (p.seluruhHari) await remove(ref(db, jalur));
    else await update(ref(db, jalur), Object.fromEntries(p.kunciTelemetri.map((k) => [k, null])));
  }
  if (db && p.kunciKejadian.length) {
    await update(ref(db, `rumah/${rumahId}/kejadian`), Object.fromEntries(p.kunciKejadian.map((k) => [k, null])));
  }
  const nLokal = r.lokal ? hapusRentangLokal(p.awal, p.akhir) : 0;
  segarkanRiwayat(rumahId, r.tanggal);
  return { telemetri: p.kunciTelemetri.length, kejadian: p.kunciKejadian.length, lokal: nLokal };
}
