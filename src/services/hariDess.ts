/**
 * hariDess.ts — simulasi purwarupa dari cuaca asli Dess untuk tanggal yang tidak punya riwayat alat (SPEC.md 7.8).
 * Rumusnya SAMA dengan ESP32 palsu (tools/profil-langit-inti.mjs). CSV profil (±400 KB) dimuat hanya saat pertama
 * dibutuhkan, terpisah dari file JS utama.
 */
import type { LangkahSimulasi, ProfilLangit } from "../../tools/profil-langit-inti.mjs";
import type { ChannelId, Settings, TwinResult, TwinRow } from "./dataService";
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

/** Parameter CSTC v2 dari pengaturan yang sedang aktif (SPEC 4). */
export const opsiDari = (settings: Settings, priority: ChannelId[]) => ({
  floatV: settings.floatV,
  kurasA: settings.kurasA,
  protV: settings.protV,
  tungguS: settings.waitSec,
  jamMulai: keJamDesimal(settings.windowStart),
  jamSelesai: keJamDesimal(settings.windowEnd),
  prioritas: priority,
});

/** Riwayat simulasi 1 menit untuk `tanggal` dengan pengaturan CSTC yang sedang aktif. */
export async function barisDess(tanggal: string, settings: Settings, priority: ChannelId[]): Promise<{ baris: Baris[]; tanggalData: string | null }> {
  const { inti, profil } = await muatProfil();
  const h = inti.simulasikanHari(profil, tanggal, opsiDari(settings, priority));
  return {
    tanggalData: h[0]?.tanggalData ?? null,
    baris: h.map((r) => ({ ts: r.ts, v: r.v, i: r.i, pv_w: r.pv, load_w: r.beban, on: r.on, auto: { ch1: true, ch2: true, ch3: true }, palsu: false })),
  };
}

/**
 * Bahan replay "digital twin" (halaman Otomatis): langkah 1 menit → baris tiap 10 menit + kumulatif energi terbuang
 * (Wh) dengan CSTC v2 dan tanpa beban fleksibel. Sama persis dengan algoritma ESP32 palsu.
 */
function keTwin(h: LangkahSimulasi[], dari: number, sampai: number): { rows: TwinRow[]; twin: TwinResult } {
  const rows: TwinRow[] = [];
  const twin: TwinResult = { on: [], loadW: [], wastedBefore: [], wastedAfter: [] };
  let sebelum = 0;
  let sesudah = 0;
  h.forEach((r, k) => {
    sebelum += r.terbuangTanpa / 60;
    sesudah += r.terbuang / 60;
    if (k % 10 || k < dari || k > sampai) return;
    rows.push({ t: Math.round((k / 60) * 100) / 100, pv: Math.round(r.pv * 10) / 10, soc: Math.round(r.soc * 1000) / 10 });
    twin.on.push(r.on);
    twin.loadW.push(r.beban);
    twin.wastedBefore.push(sebelum);
    twin.wastedAfter.push(sesudah);
  });
  return { rows, twin };
}

/** Replay untuk tanggal (cuaca asli Dess), satu hari penuh 00.00–23.50 (SPEC 7.15). */
export async function twinDess(tanggal: string, settings: Settings, priority: ChannelId[]) {
  const { inti, profil } = await muatProfil();
  const h = inti.simulasikanHari(profil, tanggal, opsiDari(settings, priority));
  return { ...keTwin(h, 0, 24 * 60 - 10), tanggalData: h[0]?.tanggalData ?? null };
}

/** Replay untuk CSV yang diunggah (kolom jam, daya panel, SoC awal): algoritma yang sama, PV diinterpolasi. */
export async function twinDariRows(baris: TwinRow[], settings: Settings, priority: ChannelId[]) {
  const { inti } = await muatProfil();
  const t0 = baris[0].t;
  const t1 = baris[baris.length - 1].t;
  const awal = Date.parse("2026-01-01T00:00:00+07:00") + t0 * 3600_000;
  const pvPada = (ts: number) => {
    const jam = t0 + (ts - awal) / 3600_000;
    const sesudah = baris.findIndex((r) => r.t > jam);
    const k = sesudah === -1 ? baris.length - 1 : Math.max(0, sesudah - 1);
    const a = baris[k];
    const b = baris[Math.min(baris.length - 1, k + 1)];
    return { pv: b.t > a.t ? a.pv + ((b.pv - a.pv) * (jam - a.t)) / (b.t - a.t) : a.pv };
  };
  const socAwal = Number.isFinite(baris[0].soc) ? baris[0].soc / 100 : 0.8;
  const h = inti.simulasikanDeret(pvPada, awal, Math.round((t1 - t0) * 3600) + 60, { ...opsiDari(settings, priority), socAwal });
  const hasil = keTwin(h, 0, h.length);
  hasil.rows.forEach((r) => (r.t = Math.round((r.t + t0) * 100) / 100));
  return hasil;
}
