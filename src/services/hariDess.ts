/**
 * hariDess.ts — simulasi purwarupa dari cuaca asli Dess untuk tanggal yang tidak punya riwayat alat (SPEC.md 7.8).
 * Rumusnya SAMA dengan ESP32 palsu (tools/profil-langit-inti.mjs). CSV profil (±400 KB) dimuat hanya saat pertama
 * dibutuhkan, terpisah dari file JS utama.
 */
import type { ProfilLangit } from "../../tools/profil-langit-inti.mjs";
import type { ChannelId, Settings, TwinRow } from "./dataService";
import type { Baris } from "./riwayat";
import { keJamDesimal } from "./jam";

let janji: Promise<{ profil: ProfilLangit; inti: typeof import("../../tools/profil-langit-inti.mjs") }> | null = null;

export function muatProfil() {
  janji ??= Promise.all([
    import("../../tools/profil-langit-inti.mjs"),
    import("../../data/profil-langit-bulanan.csv?raw"),
    import("../../data/indeks-langit-15menit.csv?raw"),
  ]).then(([inti, b, k]) => ({ inti, profil: inti.buatProfilLangit(b.default, k.default) }));
  return janji;
}

/** Riwayat simulasi 1 menit untuk `tanggal` dengan pengaturan CSTC yang sedang aktif. */
export async function barisDess(tanggal: string, settings: Settings, priority: ChannelId[]): Promise<{ baris: Baris[]; tanggalData: string | null }> {
  const { inti, profil } = await muatProfil();
  const h = inti.simulasikanHari(profil, tanggal, {
    floatV: settings.floatV,
    kurasA: settings.kurasA,
    protV: settings.protV,
    tungguS: settings.waitSec,
    jamMulai: keJamDesimal(settings.windowStart),
    jamSelesai: keJamDesimal(settings.windowEnd),
    prioritas: priority,
  });
  return {
    tanggalData: h[0]?.tanggalData ?? null,
    baris: h.map((r) => ({ ts: r.ts, v: r.v, i: r.i, pv_w: r.pv, load_w: r.beban, on: r.on, auto: { ch1: true, ch2: true, ch3: true } })),
  };
}

/** Bahan replay "digital twin" di halaman Otomatis: PV & SoC aki tanpa beban fleksibel, tiap 10 menit 05.00–19.00. */
export async function twinDess(tanggal: string): Promise<{ rows: TwinRow[]; tanggalData: string | null }> {
  const { inti, profil } = await muatProfil();
  const h = inti.simulasikanHari(profil, tanggal, { langkahS: 600 });
  return {
    tanggalData: h[0]?.tanggalData ?? null,
    rows: h.filter((_, k) => k >= 30 && k <= 114).map((r, k) => ({ t: Math.round((5 + k / 6) * 100) / 100, pv: Math.round(r.pv * 10) / 10, soc: Math.round(r.socTanpa * 1000) / 10 })),
  };
}
