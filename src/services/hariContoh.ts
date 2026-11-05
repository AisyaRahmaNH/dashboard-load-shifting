/**
 * hariContoh.ts — HARI CONTOH untuk "Simulasi Cara Kerja Alat" (SPEC 7.68, permintaan Aisya 5 Nov 2026).
 *
 * Data KARANGAN, bukan hari terukur dan tanpa tanggal. Angkanya disusun supaya tetap di dalam batas alat (panel 50 Wp,
 * aki 12 V 27 Ah) dan bisa memperlihatkan ketiga beban menyala satu per satu dengan logika firmware:
 * - Potensi PV langit cerah, puncak ±46 W pukul 12.00 (panel 50 Wp).
 * - Beban rumah: dasar ±4 W (inverter & alat kecil) + beban rumah 35 W pagi (06.00–06.30) dan malam (18.30–19.30).
 * - Aki rumah diisi PV sejak pagi; begitu penuh, inverter memangkas PV (curtailment) sehingga ada energi terbuang
 *   yang dialihkan ke relai.
 *
 * Bentuk datanya sama dengan hari Dess (skala RUMAH = skala purwarupa × 99), supaya `simulasikanHari` tidak berubah.
 */
import type { HariDess } from "./demoFirmware";
import { LANGKAH_MENIT, N_LANGKAH } from "./demoFirmware";
import { SKALA } from "./simulasiBeban";

/** Kunci internal (tidak pernah ditampilkan); jam dihitung dari menit dalam sehari, bukan dari tanggal ini. */
export const KUNCI_CONTOH = "2000-01-01";

const PUNCAK_PV_W = 46; // potensi PV purwarupa langit cerah (W), di bawah 50 Wp
const BEBAN_DASAR_W = 4;
const BEBAN_RUMAH_W = 35;
const KAPASITAS_WH = 27 * 12.5; // aki rumah dibuat setara aki purwarupa (skala ×99)
const SOC_AWAL = 74; // % pukul 00.00, dipilih supaya hari berulang (SoC 23.55 ≈ 00.00)

/** Potensi PV purwarupa (W) pada menit ke-m dalam sehari: kurva lonceng 06.00–18.00 */
function potensiMenit(m: number) {
  const jam = m / 60;
  if (jam <= 6 || jam >= 18) return 0;
  return PUNCAK_PV_W * Math.pow(Math.sin((Math.PI * (jam - 6)) / 12), 1.2);
}

/** Derau kecil yang selalu sama (bukan acak tiap muat ulang) */
function derau(s: number) {
  const x = Math.sin(s * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5; // −0,5 … 0,5
}

function bebanMenit(m: number, s: number) {
  const jam = m / 60;
  const rumah = (jam >= 6 && jam < 6.5) || (jam >= 18.5 && jam < 19.5) ? BEBAN_RUMAH_W : 0;
  return BEBAN_DASAR_W + rumah + derau(s) * 1.2;
}

/** Hari contoh dalam bentuk HariDess (skala rumah) */
export function buatHariContoh(): HariDess {
  const pv: number[] = [];
  const beban: number[] = [];
  const v: number[] = [];
  const aki: number[] = [];
  let soc = SOC_AWAL;
  let penuh = false;
  for (let s = 0; s < N_LANGKAH; s++) {
    const m = s * LANGKAH_MENIT + LANGKAH_MENIT / 2;
    const pot = potensiMenit(m);
    const b = bebanMenit(m, s);
    let pvUkur: number;
    if (penuh && pot >= b) {
      pvUkur = Math.min(pot, b + 0.8); // aki penuh: inverter memangkas PV, aki hanya diisi arus ekor kecil
    } else {
      penuh = false;
      pvUkur = pot;
    }
    const pAki = pvUkur - b; // + mengisi, − menyuplai
    soc += ((pAki >= 0 ? pAki * 0.9 : pAki) * (LANGKAH_MENIT / 60) * 100) / KAPASITAS_WH;
    if (soc >= 100) {
      soc = 100;
      penuh = true;
    }
    soc = Math.max(5, soc);
    const vRumah = penuh ? 53.2 : pAki >= 0 ? 50.2 + (2.0 * soc) / 100 : 49.4 + (2.6 * soc) / 100;
    pv.push(Math.max(0, pvUkur) * SKALA);
    beban.push(b * SKALA);
    v.push(Number(vRumah.toFixed(2)));
    aki.push(pAki * SKALA);
  }
  return { pv, beban, v, aki };
}

/** Potensi PV skala rumah (W) pada waktu ts; hanya jam & menit WIB yang dipakai */
export function potensiContoh(ts: number) {
  const menitWib = (((ts / 60_000 + 7 * 60) % 1440) + 1440) % 1440;
  return potensiMenit(menitWib) * SKALA;
}
