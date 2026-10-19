/**
 * riwayat.ts — grafik dari riwayat Firebase `rumah/<id>/telemetri/<tanggal WIB>/<detik>` (SPEC.md 5.2, 7.4).
 * ESP32 menulis satu baris tiap ±60 detik. Grafik memakai rata-rata per slot waktu (bukan rumus),
 * dan slot tanpa data dibiarkan kosong supaya saat alat mati grafik terlihat bolong, bukan disambung.
 */
import { useEffect, useState } from "react";
import { endAt, get, limitToLast, onValue, orderByKey, query, ref, startAt } from "firebase/database";
import { db } from "../lib/firebase";
import { useRumah } from "./sesi";
import { CHANNEL_IDS, CHANNEL_META, fmtDate, type ChannelId, type History, type HistorySample, type LogEvent, type Segments } from "./dataService";
import { dariBaris, kejadianKeLog, tanggalWIB, type BarisRiwayat } from "./sumberAsli";
import { awalHariWIB, sekarang } from "./jam";

export const HARI = 86_400_000;
const MENIT = 60_000;

export interface Baris {
  ts: number;
  v: number;
  i: number;
  pv_w: number; // taksiran: daya aki + beban
  load_w: number; // taksiran: rating kanal yang menyala
  on: Record<ChannelId, boolean>;
  auto: Record<ChannelId, boolean>;
}

function keBaris(detik: string, b: BarisRiwayat): Baris {
  const { status, telemetri } = dariBaris(detik, b);
  return {
    ts: telemetri.ts,
    v: telemetri.v,
    i: telemetri.i,
    pv_w: telemetri.pv_w,
    load_w: telemetri.load_w,
    on: { ch1: status.ch1.on, ch2: status.ch2.on, ch3: status.ch3.on },
    auto: { ch1: status.ch1.mode === "AUTO", ch2: status.ch2.mode === "AUTO", ch3: status.ch3.mode === "AUTO" },
  };
}

/* --------------------------- memuat dari Firebase --------------------------- */
// Hari yang sudah lewat tidak berubah lagi, jadi cukup diunduh sekali (hemat kuota Firebase).
const simpanan = new Map<string, Baris[]>();

async function muatHari(rumahId: string, tanggal: string): Promise<Baris[]> {
  const kunci = `${rumahId}/${tanggal}`;
  const ada = simpanan.get(kunci);
  if (ada) return ada;
  const snap = await get(ref(db!, `rumah/${rumahId}/telemetri/${tanggal}`));
  const baris: Baris[] = [];
  snap.forEach((anak) => {
    baris.push(keBaris(anak.key!, anak.val()));
  });
  if (tanggal < tanggalWIB(sekarang())) simpanan.set(kunci, baris);
  return baris;
}

/** Tanggal WIB untuk `hari` hari mulai `awal` (pukul 00.00 WIB). */
const daftarTanggal = (awal: number, hari: number) => Array.from({ length: hari }, (_, k) => tanggalWIB(awal + k * HARI + 12 * 3600_000));

/** Riwayat hari ini, ikut bertambah setiap ESP32 menulis baris baru. Pindah tanggal otomatis lewat tengah malam. */
export function useHariIni(aktif: boolean): { awal: number; baris: Baris[] | null } {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [tanggal, setTanggal] = useState(() => tanggalWIB(sekarang()));
  const [baris, setBaris] = useState<Baris[] | null>(null);

  useEffect(() => {
    const id = setInterval(() => setTanggal(tanggalWIB(sekarang())), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!aktif || !db || !rumahId) return;
    setBaris(null);
    return onValue(
      ref(db, `rumah/${rumahId}/telemetri/${tanggal}`),
      (snap) => {
        const hasil: Baris[] = [];
        snap.forEach((anak) => {
          hasil.push(keBaris(anak.key!, anak.val()));
        });
        setBaris(hasil);
      },
      (e) => console.warn("Gagal membaca riwayat hari ini:", e.message),
    );
  }, [aktif, rumahId, tanggal]);

  return { awal: awalHariWIB(sekarang()), baris };
}

/* ------------------------------ kejadian per rentang ------------------------------ */
const PUSH = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
/** 8 huruf pertama push-id Firebase adalah waktu pembuatannya, jadi rentang waktu bisa dipotong lewat kunci (tanpa indeks). */
function awalanPushId(ts: number) {
  let s = "";
  for (let k = 0; k < 8; k++) {
    s = PUSH[ts % 64] + s;
    ts = Math.floor(ts / 64);
  }
  return s;
}

/**
 * Riwayat untuk halaman Riwayat Data: baris telemetri `muatHari` hari terakhir sampai akhir rentang
 * (minimal 7 hari untuk grafik batang), dan kejadian dalam rentang. Hari ini dimuat ulang tiap 60 detik.
 */
export function useRiwayat(aktif: boolean, awal: number, hari: number) {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [baris, setBaris] = useState<Baris[] | null>(null);
  const [log, setLog] = useState<LogEvent[] | null>(null);
  const [putaran, setPutaran] = useState(0);
  const akhir = awal + hari * HARI;
  const hariMuat = Math.max(hari, 7);

  useEffect(() => {
    const id = setInterval(() => setPutaran((x) => x + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!aktif || !db || !rumahId) return;
    let batal = false;
    Promise.all(daftarTanggal(akhir - hariMuat * HARI, hariMuat).map((t) => muatHari(rumahId, t)))
      .then((semua) => !batal && setBaris(semua.flat()))
      .catch((e) => console.warn("Gagal membaca riwayat:", e.message));
    return () => {
      batal = true;
    };
  }, [aktif, rumahId, akhir, hariMuat, putaran]);

  useEffect(() => {
    if (!aktif || !db || !rumahId) return;
    setLog(null);
    const q = query(ref(db, `rumah/${rumahId}/kejadian`), orderByKey(), startAt(awalanPushId(awal - MENIT)), endAt(awalanPushId(akhir) + "~"), limitToLast(2000));
    return onValue(
      q,
      (snap) => {
        const hasil: LogEvent[] = [];
        snap.forEach((anak) => {
          const l = kejadianKeLog(anak.val());
          if (l && l.ts >= awal && l.ts < akhir) hasil.push(l);
        });
        setLog(hasil.sort((a, b) => b.ts - a.ts));
      },
      (e) => console.warn("Gagal membaca kejadian:", e.message),
    );
  }, [aktif, rumahId, awal, akhir]);

  return { baris, log };
}

/* ------------------------------ olah data ------------------------------ */
/** Rata-rata per slot. Slot tanpa baris → null (grafik bolong). */
function rataSlot<K extends string>(baris: Baris[], awal: number, slotMs: number, jumlah: number, ambil: (b: Baris) => Record<K, number>) {
  const jml = new Array<number>(jumlah).fill(0);
  const total: Record<string, number>[] = Array.from({ length: jumlah }, () => ({}));
  for (const b of baris) {
    const k = Math.floor((b.ts - awal) / slotMs);
    if (k < 0 || k >= jumlah) continue;
    jml[k]++;
    for (const [n, x] of Object.entries(ambil(b)) as [string, number][]) total[k][n] = (total[k][n] ?? 0) + x;
  }
  return total.map((t, k) => (jml[k] ? (Object.fromEntries(Object.entries(t).map(([n, x]) => [n, x / jml[k]])) as Record<K, number>) : null));
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

export interface TitikHarian {
  hour: number;
  produksi: number | null;
  konsumsi: number | null;
}
/** Kurva 24 jam untuk Beranda: rata-rata per `menitSlot` menit, x = jam desimal WIB (titik tengah slot). */
export function kurvaHarian(baris: Baris[], awal: number, menitSlot = 15): TitikHarian[] {
  const jumlah = (24 * 60) / menitSlot;
  return rataSlot(baris, awal, menitSlot * MENIT, jumlah, (b) => ({ pv: b.pv_w, load: b.load_w })).map((s, k) => ({
    hour: ((k + 0.5) * menitSlot) / 60,
    produksi: s ? r1(s.pv) : null,
    konsumsi: s ? r1(s.load) : null,
  }));
}

/**
 * Rata-rata V & I untuk rentang [mulai, akhir) sekitar `titik` titik, dipakai saat grafik Riwayat diperbesar.
 * Slot minimal 2 menit: baris ESP32 tiap ±60 s tidak selalu tepat, slot 1 menit bisa kosong dan grafik putus-putus.
 */
export function sampelVI(baris: Baris[], mulai: number, akhir: number, keX: (ts: number) => number, titik = 300): HistorySample[] {
  const slotMs = Math.max(2 * MENIT, Math.ceil((akhir - mulai) / titik / MENIT) * MENIT);
  return rataSlot(baris, mulai, slotMs, Math.ceil((akhir - mulai) / slotMs), (b) => ({ v: b.v, i: b.i })).map((s, k) => ({
    t: keX(mulai + (k + 0.5) * slotMs),
    v: s ? r2(s.v) : null,
    i: s ? r2(s.i) : null,
  }));
}

/** Energi (Wh) yang dialihkan CSTC per kanal: rating kanal × menit menyala dalam mode AUTO. */
const whBaris = (b: Baris, k: ChannelId) => (b.on[k] && b.auto[k] ? CHANNEL_META[k].watt / 60 : 0);

/** Bentuk `History` yang sama dengan data tiruan, supaya halaman Riwayat Data tidak perlu dua versi. */
export function susunRiwayat(semua: Baris[], awal: number, hari: number, logs: LogEvent[]): History {
  const akhir = awal + hari * HARI;
  const single = hari === 1;
  const satuan = single ? 3600_000 : HARI; // x dalam jam (1 hari) atau hari (beberapa hari)
  const keX = (ts: number) => (ts - awal) / satuan;
  const baris = semua.filter((b) => b.ts >= awal && b.ts < akhir).sort((a, b) => a.ts - b.ts);

  // V & I: 5 menit (1 hari), 30 menit (≤ 7 hari), 2 jam (lebih panjang)
  const slotMs = (single ? 5 : hari <= 7 ? 30 : 120) * MENIT;
  const samples: HistorySample[] = rataSlot(baris, awal, slotMs, Math.ceil((hari * HARI) / slotMs), (b) => ({ v: b.v, i: b.i })).map((s, k) => ({
    t: keX(awal + (k + 0.5) * slotMs),
    v: s ? r2(s.v) : null,
    i: s ? r2(s.i) : null,
  }));

  // Timeline kanal: potong segmen bila relai OFF atau ada jeda > 3 menit (alat mati)
  const segments: Segments = { ch1: [], ch2: [], ch3: [] };
  for (const k of CHANNEL_IDS) {
    let mulai: number | null = null;
    let sebelum = 0;
    for (const b of baris) {
      if (mulai !== null && (!b.on[k] || b.ts - sebelum > 3 * MENIT)) {
        segments[k].push([keX(mulai), keX(sebelum + MENIT)]);
        mulai = null;
      }
      if (b.on[k] && mulai === null) mulai = b.ts;
      sebelum = b.ts;
    }
    if (mulai !== null) segments[k].push([keX(mulai), keX(sebelum + MENIT)]);
  }

  // Batang energi per hari: minimal 7 hari terakhir sampai akhir rentang
  const hariBatang = Math.max(hari, 7);
  const awalBatang = akhir - hariBatang * HARI;
  const bars = Array.from({ length: hariBatang }, (_, d) => {
    const a = awalBatang + d * HARI;
    const isi = semua.filter((b) => b.ts >= a && b.ts < a + HARI);
    const wh = (k: ChannelId) => Math.round(isi.reduce((x, b) => x + whBaris(b, k), 0));
    return { label: hariBatang > 14 ? fmtDate(a + 12 * 3600_000).split(" ")[0] : fmtDate(a + 12 * 3600_000), ch1: wh("ch1"), ch2: wh("ch2"), ch3: wh("ch3") };
  });

  return { days: hari, startTs: awal, domain: single ? [0, 24] : [0, hari], samples, segments, bars, logs };
}
