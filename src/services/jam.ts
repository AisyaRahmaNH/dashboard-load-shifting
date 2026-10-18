/**
 * jam.ts — satu sumber waktu untuk seluruh dashboard (SPEC.md bagian 7.4).
 * - Jam perangkat (TV/HP di expo) bisa melenceng, jadi dikoreksi dengan selisih jam server Firebase.
 * - Semua komponen memakai satu detak yang diselaraskan ke awal detik, supaya angkanya berganti bersamaan.
 * - Tampilan selalu WIB (Asia/Jakarta), apa pun zona waktu perangkatnya.
 */
import { useSyncExternalStore } from "react";
import { onValue, ref } from "firebase/database";
import { db } from "../lib/firebase";

export const ZONA = "Asia/Jakarta";
let selisihServer = 0; // ms, dari .info/serverTimeOffset

/** Waktu sekarang (ms Unix) menurut jam server. Pakai ini, bukan Date.now(), untuk yang tampil di layar. */
export const sekarang = () => Date.now() + selisihServer;

if (db) {
  onValue(ref(db, ".info/serverTimeOffset"), (snap) => {
    selisihServer = Number(snap.val()) || 0;
  });
}

/* ------------------------------ detak 1 detik ------------------------------ */
let detik = Math.floor(sekarang() / 1000);
const pendengar = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function jadwalkan() {
  // tunggu sampai pergantian detik berikutnya (bukan setInterval, supaya tidak bergeser)
  timer = setTimeout(() => {
    detik = Math.floor(sekarang() / 1000);
    pendengar.forEach((l) => l());
    jadwalkan();
  }, 1000 - (sekarang() % 1000) + 5);
}

function langganan(l: () => void) {
  pendengar.add(l);
  if (pendengar.size === 1) jadwalkan();
  return () => {
    pendengar.delete(l);
    if (!pendengar.size) clearTimeout(timer);
  };
}

/** Waktu sekarang (ms), diperbarui tepat tiap pergantian detik. */
export function useJam(): number {
  return useSyncExternalStore(langganan, () => detik) * 1000;
}

/* ------------------------------ bagian waktu WIB ------------------------------ */
const pemecah = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONA,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
});

/** Tahun, bulan (1–12), tanggal, jam, menit, detik dalam WIB. */
export function bagianWIB(ts: number) {
  const b: Record<string, number> = {};
  for (const p of pemecah.formatToParts(ts)) if (p.type !== "literal") b[p.type] = Number(p.value);
  return { tahun: b.year, bulan: b.month, tanggal: b.day, jam: b.hour, menit: b.minute, detik: b.second };
}

/** Jam desimal WIB (mis. 13,5 = 13.30). */
export const jamDesimalWIB = (ts: number) => {
  const b = bagianWIB(ts);
  return b.jam + b.menit / 60 + b.detik / 3600;
};

/** Pukul 00.00 WIB pada hari yang memuat `ts`. WIB tidak punya musim panas, selalu UTC+7. */
export const awalHariWIB = (ts: number) => {
  const b = bagianWIB(ts);
  return Date.UTC(b.tahun, b.bulan - 1, b.tanggal) - 7 * 3600_000;
};

/** "HH:MM" → jam desimal. */
export const keJamDesimal = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) + (m || 0) / 60;
};
