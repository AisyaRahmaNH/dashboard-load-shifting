/**
 * kinerja.ts — statistik kinerja load shifting dari Firebase (SPEC 7.13): lama alat menyala, energi dialihkan, dan
 * perpindahan relai oleh CSTC, untuk sesi yang sedang/terakhir berjalan dan sejak data pertama.
 *
 *   lama menyala   = jumlah baris riwayat × 60 s (ESP32 menulis satu baris tiap ±60 s; alat mati = tidak ada baris)
 *   energi         = rating kanal yang menyala dalam mode AUTO × lama menyala (taksiran, sama dengan Riwayat Data)
 *   perpindahan    = kejadian AUTO ON / AUTO OFF oleh CSTC (log kejadian)
 *
 * Data ESP32 palsu ditandai `palsu: true` (baris & kejadian). Sebelum AWAL_TANDA_PALSU belum ada firmware asli,
 * jadi semua data sebelum tanggal itu dihitung sebagai ESP32 palsu.
 * Ringkasan hari yang sudah lewat disimpan di browser (localStorage) supaya tidak diunduh ulang.
 */
import { useEffect, useState } from "react";
import { get, limitToFirst, orderByKey, query, ref, startAt } from "firebase/database";
import { db } from "../lib/firebase";
import { useRumah } from "./sesi";
import { CHANNEL_IDS, CHANNEL_META } from "./dataService";
import { HARI, awalanPushId } from "./riwayat";
import { tanggalWIB } from "./sumberAsli";
import { sekarang } from "./jam";
import { dataPalsu } from "./dataUji";

const DETIK_BARIS = 60;
const JEDA_SESI_MS = 3 * 60_000; // jeda riwayat lebih dari ini = alat sempat mati, sesi baru
const VERSI_CACHE = "lsh-kinerja-1";

export type Jenis = "asli" | "palsu";
export interface Angka {
  detik: number;
  wh: number;
  pindah: number;
  hari: number;
}
export interface SesiKinerja extends Omit<Angka, "hari"> {
  mulai: number;
  akhir: number;
  aktif: boolean;
  jenis: Jenis;
}
export interface Kinerja {
  total: Record<Jenis, Angka>;
  mulai: Record<Jenis, string | null>;
  sesi: SesiKinerja | null;
}

interface BarisFb {
  palsu?: boolean;
  ch1?: boolean;
  ch2?: boolean;
  ch3?: boolean;
  m1?: string;
  m2?: string;
  m3?: string;
}
interface KejadianFb {
  ts?: number;
  kanal?: string;
  jenis?: string;
  sumber?: string;
  palsu?: boolean;
}

const kosong = (): Angka => ({ detik: 0, wh: 0, pindah: 0, hari: 0 });
const MODE = { ch1: "m1", ch2: "m2", ch3: "m3" } as const;

export const jenisData = (tanggal: string, palsu?: boolean): Jenis => (dataPalsu(tanggal, palsu) ? "palsu" : "asli");
export const whMenit = (b: BarisFb) => CHANNEL_IDS.reduce((a, k) => a + (b[k] && b[MODE[k]] !== "MANUAL" ? CHANNEL_META[k].watt / 60 : 0), 0);
export const pindahCstc = (k: KejadianFb) =>
  k.sumber === "Otomatis" && (k.jenis === "AUTO ON" || k.jenis === "AUTO OFF") && typeof k.kanal === "string" && k.kanal in CHANNEL_META;

/** Ringkasan satu hari, dipisah alat asli / ESP32 palsu. */
export function ringkasHari(tanggal: string, baris: [number, BarisFb][], kejadian: KejadianFb[]): Record<Jenis, Angka> {
  const r = { asli: kosong(), palsu: kosong() };
  for (const [, b] of baris) {
    const j = r[jenisData(tanggal, b.palsu)];
    j.detik += DETIK_BARIS;
    j.wh += whMenit(b);
  }
  for (const k of kejadian) if (pindahCstc(k)) r[jenisData(tanggal, k.palsu)].pindah++;
  for (const j of Object.values(r)) j.hari = j.detik > 0 ? 1 : 0;
  return r;
}

/** Sesi = blok baris riwayat terakhir tanpa jeda > 3 menit. `baris` urut waktu (detik Unix). */
export function cariSesi(tanggal: string, baris: [number, BarisFb][], kejadian: KejadianFb[], now: number): SesiKinerja | null {
  if (!baris.length) return null;
  let a = baris.length - 1;
  while (a > 0 && (baris[a][0] - baris[a - 1][0]) * 1000 <= JEDA_SESI_MS) a--;
  const blok = baris.slice(a);
  const mulai = (blok[0][0] - DETIK_BARIS) * 1000; // baris ditulis di akhir menitnya
  const akhir = blok[blok.length - 1][0] * 1000;
  return {
    mulai,
    akhir,
    aktif: now - akhir <= JEDA_SESI_MS,
    jenis: jenisData(tanggal, blok[blok.length - 1][1].palsu),
    detik: blok.length * DETIK_BARIS,
    wh: blok.reduce((x, [, b]) => x + whMenit(b), 0),
    pindah: kejadian.filter((k) => pindahCstc(k) && (k.ts ?? 0) >= mulai).length,
  };
}

/* ------------------------------ cache browser ------------------------------ */
const kunci = (rumahId: string, nama: string) => `${VERSI_CACHE}/${rumahId}/${nama}`;
function bacaCache<T>(k: string): T | null {
  try {
    const s = localStorage.getItem(k);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}
function tulisCache(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* mode privat / penuh: dihitung ulang lain kali */
  }
}

/** Hapus semua ringkasan tersimpan untuk rumah ini (mis. setelah riwayat Firebase dikosongkan, SPEC 7.14). */
function hapusCache(rumahId: string) {
  try {
    const awalan = kunci(rumahId, "");
    Object.keys(localStorage)
      .filter((k) => k.startsWith(awalan))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* tidak bisa akses localStorage: tidak ada yang perlu dihapus */
  }
}

/* ------------------------------ muat dari Firebase ------------------------------ */
// Tanggal riwayat pertama dicek ulang ke Firebase sekali per pemuatan halaman: bila berbeda dari yang tersimpan
// (riwayat lama dihapus), semua ringkasan tersimpan dibuang supaya data uji lama tidak ikut terhitung.
const sudahDicek = new Set<string>();
const tanggalBerikut = (t: string) => tanggalWIB(Date.parse(`${t}T12:00:00+07:00`) + HARI);

async function muatKinerja(rumahId: string): Promise<Kinerja> {
  const now = sekarang();
  const hariIni = tanggalWIB(now);
  const basis = `rumah/${rumahId}`;

  let pertama = bacaCache<string>(kunci(rumahId, "pertama"));
  if (!pertama || !sudahDicek.has(rumahId)) {
    let diFirebase: string | null = null;
    const snap = await get(query(ref(db!, `${basis}/telemetri`), orderByKey(), limitToFirst(1)));
    snap.forEach((a) => {
      diFirebase = a.key;
    });
    sudahDicek.add(rumahId);
    if (diFirebase !== pertama) hapusCache(rumahId);
    pertama = diFirebase;
    if (pertama) tulisCache(kunci(rumahId, "pertama"), pertama);
  }
  const hasil: Kinerja = { total: { asli: kosong(), palsu: kosong() }, mulai: { asli: null, palsu: null }, sesi: null };
  if (!pertama) return hasil;

  const tanggal: string[] = [];
  for (let t: string = pertama; t <= hariIni; t = tanggalBerikut(t)) tanggal.push(t);
  const perHari = new Map<string, Record<Jenis, Angka>>();
  for (const t of tanggal) {
    const c = t < hariIni ? bacaCache<Record<Jenis, Angka>>(kunci(rumahId, t)) : null;
    if (c) perHari.set(t, c);
  }
  const belum = tanggal.filter((t) => !perHari.has(t));

  // Kejadian sejak hari pertama yang belum diringkas (push-id urut waktu → dipotong lewat kunci, tanpa indeks)
  const kejadian = new Map<string, KejadianFb[]>();
  const snapK = await get(query(ref(db!, `${basis}/kejadian`), orderByKey(), startAt(awalanPushId(Date.parse(`${belum[0]}T00:00:00+07:00`) - 60_000))));
  snapK.forEach((a) => {
    const k = a.val() as KejadianFb;
    if (typeof k.ts !== "number") return;
    const t = tanggalWIB(k.ts);
    kejadian.set(t, [...(kejadian.get(t) ?? []), k]);
  });

  let barisHariIni: [number, BarisFb][] = [];
  await Promise.all(
    belum.map(async (t) => {
      const snap = await get(ref(db!, `${basis}/telemetri/${t}`));
      const baris: [number, BarisFb][] = [];
      snap.forEach((a) => {
        baris.push([Number(a.key), a.val() as BarisFb]);
      });
      baris.sort((x, y) => x[0] - y[0]);
      const r = ringkasHari(t, baris, kejadian.get(t) ?? []);
      perHari.set(t, r);
      if (t < hariIni) tulisCache(kunci(rumahId, t), r);
      else barisHariIni = baris;
    }),
  );

  for (const t of tanggal) {
    const r = perHari.get(t)!;
    for (const j of ["asli", "palsu"] as const) {
      const tot = hasil.total[j];
      tot.detik += r[j].detik;
      tot.wh += r[j].wh;
      tot.pindah += r[j].pindah;
      tot.hari += r[j].hari;
      if (!hasil.mulai[j] && r[j].detik > 0) hasil.mulai[j] = t;
    }
  }
  // Sesi hanya dari data alat asli (kartu Kinerja tidak menampilkan uji ESP32 palsu, SPEC 7.21)
  const asli = <T extends { palsu?: boolean }>(x: T) => jenisData(hariIni, x.palsu) === "asli";
  hasil.sesi = cariSesi(hariIni, barisHariIni.filter(([, b]) => asli(b)), (kejadian.get(hariIni) ?? []).filter(asli), now);
  return hasil;
}

/** Kinerja dari Firebase; hari ini dimuat ulang tiap 60 detik (ESP32 menulis riwayat tiap ±60 s). */
export function useKinerja() {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [k, setK] = useState<Kinerja | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [putaran, setPutaran] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setPutaran((x) => x + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!db || !rumahId) return;
    let batal = false;
    muatKinerja(rumahId)
      .then((h) => !batal && (setK(h), setGalat(null)))
      .catch((e: Error) => {
        console.warn("Gagal menghitung kinerja:", e.message);
        if (!batal) setGalat(e.message);
      });
    return () => {
      batal = true;
    };
  }, [rumahId, putaran]);

  return { kinerja: k, galat };
}
