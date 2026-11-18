/**
 * latensi.ts — latensi sensor → dashboard (SPEC 7.93; uji spesifikasi no. 4, Subbab 5.1.8).
 *
 * Latensi satu pesan = t_terima − ts
 *   t_terima : jam dashboard saat pesan telemetri MQTT diterima, dikoreksi selisih jam server Firebase (jam.ts `sekarang()`)
 *   ts       : waktu baca sensor yang disisipkan ESP32 di paket telemetri (jam NTP, ms Unix)
 * Statistik dari N pesan terakhir: rata-rata, P95 (95 % pesan ≤ nilai ini), terkecil, terbesar.
 * Hanya pesan MQTT dari ESP32 asli (bukan ESP32 palsu, bukan riwayat Firebase per menit).
 *
 * Catatan ketelitian: firmware yang mengirim ts dari time(nullptr) × 1000 hanya teliti per detik, sehingga ts dibulatkan
 * ke bawah dan latensi terukur bisa lebih besar 0–1 s dari sebenarnya. Dashboard mendeteksinya (semua ts kelipatan 1000).
 */
import { useSyncExternalStore } from "react";
import { sekarang } from "./jam";

export const N_LATENSI = 100;
/** Selisih di luar ±60 s dianggap jam ESP32 belum sinkron NTP, tidak ikut dihitung */
const BATAS_MS = 60_000;

export interface StatLatensi {
  n: number;
  terakhirMs: number | null;
  rataMs: number | null;
  p95Ms: number | null;
  minMs: number | null;
  maksMs: number | null;
  /** true = semua ts kelipatan 1000 ms (firmware kirim ts per detik) */
  perDetik: boolean;
  /** pesan yang dibuang karena selisih jam > 60 s */
  dibuang: number;
}

const KOSONG: StatLatensi = { n: 0, terakhirMs: null, rataMs: null, p95Ms: null, minMs: null, maksMs: null, perDetik: false, dibuang: 0 };
let sampel: { l: number; ts: number }[] = [];
let dibuang = 0;
let snap: StatLatensi = KOSONG;
const pendengar = new Set<() => void>();

function hitung(): StatLatensi {
  if (!sampel.length) return { ...KOSONG, dibuang };
  const l = sampel.map((s) => s.l);
  const urut = [...l].sort((a, b) => a - b);
  const p95 = urut[Math.min(urut.length - 1, Math.ceil(0.95 * urut.length) - 1)];
  return {
    n: l.length,
    terakhirMs: l[l.length - 1],
    rataMs: l.reduce((a, b) => a + b, 0) / l.length,
    p95Ms: p95,
    minMs: urut[0],
    maksMs: urut[urut.length - 1],
    perDetik: sampel.length >= 5 && sampel.every((s) => s.ts % 1000 === 0),
    dibuang,
  };
}

/** Dipanggil transport MQTT setiap telemetri ESP32 asli diterima. `tsMs` = ts dari ESP32 (ms Unix). */
export function catatLatensi(tsMs: number) {
  if (!Number.isFinite(tsMs) || tsMs <= 0) return;
  const l = sekarang() - tsMs;
  if (Math.abs(l) > BATAS_MS) {
    dibuang++;
  } else {
    sampel = sampel.concat({ l, ts: tsMs }).slice(-N_LATENSI);
  }
  snap = hitung();
  pendengar.forEach((f) => f());
}

/** Dipanggil saat sumber data berganti / logout supaya angka lama tidak tercampur. */
export function resetLatensi() {
  sampel = [];
  dibuang = 0;
  snap = KOSONG;
  pendengar.forEach((f) => f());
}

export function useLatensi(): StatLatensi {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => snap,
  );
}
