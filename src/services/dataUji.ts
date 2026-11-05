/**
 * dataUji.ts — data uji (ESP32 palsu) dan hari yang diisi simulasi cuaca Dess disembunyikan dari grafik riwayat,
 * selalu (sakelar di Pengaturan dihapus 5 Nov 2026, SPEC 7.63).
 */

/** Sebelum tanggal ini belum ada firmware asli, jadi semua riwayat dianggap ESP32 palsu (SPEC 5.2). */
export const AWAL_TANDA_PALSU = "2026-10-23";
/** Baris riwayat / kejadian berasal dari ESP32 palsu: bertanda `palsu: true` atau bertanggal sebelum AWAL_TANDA_PALSU. */
export const dataPalsu = (tanggal: string, palsu?: boolean) => !!palsu || tanggal < AWAL_TANDA_PALSU;

/**
 * Sakelar "Sertakan data uji & simulasi" dihapus dari Pengaturan (SPEC 7.63): grafik, ringkasan, log, dan unduhan selalu
 * hanya memakai data alat asli. Pilihan lama di browser (kunci "lsh-tampilkan-uji") diabaikan.
 */
export const getTampilkanUji = () => false;
export const useTampilkanUji = () => false;
