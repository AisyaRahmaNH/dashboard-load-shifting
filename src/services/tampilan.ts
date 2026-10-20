/**
 * tampilan.ts — satu pilihan waktu untuk seluruh grafik dashboard (SPEC.md 7.8).
 *  - Langsung: grafik = hari ini menurut jam ALAT (jam asli; atau jam simulasi bila ESP32 palsu sedang simulasi).
 *  - Historis: grafik = tanggal pilihan. Hanya tampilan: kartu, kontrol, dan relai tetap kondisi alat sekarang.
 * Tidak disimpan saat halaman dimuat ulang: dashboard selalu mulai di Langsung (aman untuk expo).
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import type { SystemState } from "./dataService";
import { sekarang } from "./jam";
import { tanggalWIB } from "./sumberAsli";

export type ModeWaktu = "langsung" | "historis";
let pilihan: { mode: ModeWaktu; tanggal: string } = { mode: "langsung", tanggal: tanggalWIB(sekarang()) };
const pendengar = new Set<() => void>();

export function setModeWaktu(mode: ModeWaktu, tanggal = pilihan.tanggal) {
  pilihan = { mode, tanggal };
  pendengar.forEach((l) => l());
}

export function usePilihanWaktu() {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => pendengar.delete(l);
    },
    () => pilihan,
  );
}

/** Simulasi ESP32 palsu masih aktif bila pesan `simulasi` terakhir < 20 s (SPEC 5.1). */
export const simulasiAktif = (sys: SystemState, now = sekarang()) => !!sys.simulasi && now - sys.simulasi.ts <= 20_000;

/** Jam alat (ms): jam simulasi yang diteruskan bila ESP32 palsu sedang simulasi, selain itu jam asli. */
export function jamAlat(sys: SystemState, now = sekarang()) {
  const s = sys.simulasi;
  return s && simulasiAktif(sys, now) ? s.tsSim + Math.max(0, now - s.ts) * s.percepat : now;
}

/**
 * Tanggal yang sedang ditampilkan grafik + jam alat (untuk garis "Sekarang"; null di mode Historis).
 * Diperbarui tiap 10 detik, bukan tiap detik, supaya grafik tidak digambar ulang terus.
 */
export function useWaktuTampilan(sys: SystemState) {
  const p = usePilihanWaktu();
  const [now, setNow] = useState(sekarang);
  useEffect(() => {
    const id = setInterval(() => setNow(sekarang()), 10_000);
    return () => clearInterval(id);
  }, []);
  const historis = p.mode === "historis";
  const alat = jamAlat(sys, now);
  return {
    historis,
    tanggal: historis ? p.tanggal : tanggalWIB(alat),
    jamAlat: historis ? null : alat,
    /** ESP32 palsu mode profil: tanggal simulasi tak punya riwayat Firebase, jadi grafik memakai simulasi Dess */
    simulasiProfil: !historis && simulasiAktif(sys, now) && sys.simulasi!.sumber.startsWith("profil"),
  };
}
