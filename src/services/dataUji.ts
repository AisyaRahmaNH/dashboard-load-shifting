/**
 * dataUji.ts — data uji (ESP32 palsu) dan hari yang diisi simulasi cuaca Dess disembunyikan dari grafik riwayat,
 * kecuali pengguna menyalakan "Tampilkan data uji & simulasi" di Pengaturan (per browser, SPEC 7.14).
 */
import { useSyncExternalStore } from "react";

/** Sebelum tanggal ini belum ada firmware asli, jadi semua riwayat dianggap ESP32 palsu (SPEC 5.2). */
export const AWAL_TANDA_PALSU = "2026-10-23";
/** Baris riwayat / kejadian berasal dari ESP32 palsu: bertanda `palsu: true` atau bertanggal sebelum AWAL_TANDA_PALSU. */
export const dataPalsu = (tanggal: string, palsu?: boolean) => !!palsu || tanggal < AWAL_TANDA_PALSU;

const KUNCI = "lsh-tampilkan-uji";
function baca() {
  try {
    return localStorage.getItem(KUNCI) === "1";
  } catch {
    return false;
  }
}
let tampil = baca();
const pendengar = new Set<() => void>();

export const getTampilkanUji = () => tampil;
export function setTampilkanUji(v: boolean) {
  tampil = v;
  try {
    localStorage.setItem(KUNCI, v ? "1" : "0");
  } catch {
    /* mode privat: pilihan tidak diingat */
  }
  pendengar.forEach((l) => l());
}
export function useTampilkanUji() {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => pendengar.delete(l);
    },
    () => tampil,
  );
}
