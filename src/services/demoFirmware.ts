/**
 * demoFirmware.ts — demo "cara kerja alat" di Simulasi Beban (SPEC 7.55).
 *
 * Satu hari data Dess TERUKUR (per 5 menit, ÷ 99 ke skala purwarupa 50 Wp) diputar dari pukul 00.00 sampai 23.55, tidak
 * mengikuti jam asli. Aki purwarupa 12 V 27 Ah disimulasikan dengan rumus SoC firmware (coulomb counting, efisiensi
 * 0,90, Peukert 1,15), dan keputusan beban memakai LOGIKA FIRMWARE `jalankanLoadShifting` (firmware/lsh_a02, 7.52):
 *   - status PENUH: V ≥ float − 0,1 dan |I| ≤ 0,54 A (sinkron, ≥ 3 menit) → SoC 100 %; lepas bila SoC < 98 %
 *   - tambah 1 kanal (urut prioritas): PENUH dan V ≥ float − 0,1 bertahan waitSec, tidak dalam 10 menit setelah lepas
 *   - lepas 1 kanal prioritas terendah: SoC < 98 % (firmware 14 Nov 2026, SPEC 7.80; 6 detik ≤ 1 langkah). Demo TIDAK memakai batas cadangan firmware
 *     V < 12,7 V (keputusan Aisya, SPEC 7.59): di alat, batas itu bisa memutus lebih awal saat aki ikut menyuplai beban
 * Saat "Kendalikan relai nyata" aktif, setiap perubahan relai di simulasi dikirim ke ESP32 sebagai perintah MQTT
 * `cmd/chN` (MANUAL ON/OFF), bergantian per kanal dan paling cepat 1 perintah per kanal tiap 1,5 detik (melindungi relai).
 */
import { useSyncExternalStore } from "react";
import { CHANNEL_IDS, CHANNEL_META, allToAuto, allToManual, ambilState, fmt, sendCommand, tandaiPerintah, type ChannelId } from "./dataService";
import { SKALA, aturJamDemo, hentikanSimulasi, teksJam } from "./simulasiBeban";

export const LANGKAH_MENIT = 5;
export const N_LANGKAH = (24 * 60) / LANGKAH_MENIT; // 288
const DT_JAM = LANGKAH_MENIT / 60;

/* ------------------------- konstanta firmware (lsh_a02.ino) ------------------------- */
export const FW = {
  kapasitasAh: 27,
  efisiensiCas: 0.9,
  arusRatingA: 27 / 20,
  peukert: 1.15,
  arusEkorA: 0.02 * 27,
  maksSocHitung: 99.5,
  batasPenuhSoc: 98,
  batasLepasSoc: 98, // SPEC 7.80: sama dengan firmware 14 Nov 2026 (dulu 90)
  /** batas cadangan firmware (V); ditampilkan saja, tidak dipakai keputusan demo (SPEC 7.59) */
  teganganAman: 12.7,
  jedaLepasMenit: 10,
  /** mode uji firmware (perintah Serial "uji on", SPEC 7.67): tambah beban bila V ≥ 12,5 V tiap 10 s, lepas bila V < 12,2 V */
  vUjiTambah: 12.5,
  vUjiLepas: 12.2,
  waitUjiSec: 10,
};
/** Hambatan dalam aki 12 V 27 Ah (Ω, perkiraan tipikal VRLA) untuk tegangan saat berbeban */
const R_DALAM = 0.05;
/** Kenaikan tegangan saat mengisi (bulk) di atas OCV */
const NAIK_ISI_V = 0.45;
/** Tabel OCV aki timbal 12 V (sama dengan firmware) */
const OCV_V = [11.36, 11.51, 11.66, 11.81, 11.96, 12.1, 12.24, 12.37, 12.5, 12.62, 12.73];
const ocv = (soc: number) => {
  const x = Math.max(0, Math.min(100, soc)) / 10;
  const a = Math.min(9, Math.floor(x));
  return OCV_V[a] + (OCV_V[a + 1] - OCV_V[a]) * (x - a);
};
/** Aki rumah Dess dianggap penuh (inverter membatasi PV, SPEC 5.3) */
const V_PENUH_DESS = 52.3;

export interface HariDess {
  pv: (number | null)[];
  beban: (number | null)[];
  v: (number | null)[];
  /** daya aki rumah terukur (W, + mengisi / − menyuplai) */
  aki: (number | null)[];
}
export interface KejadianDemo {
  ch: ChannelId;
  on: boolean;
  alasan: string;
  /** menit setelah awal langkah: firmware menambah 1 kanal tiap waitSec, jadi beberapa kanal dalam 1 langkah berjarak (SPEC 7.68) */
  menitLebih?: number;
}
export interface LangkahDemo {
  menit: number;
  /** PV terukur Dess ÷ 99 (W) */
  pv: number | null;
  /** potensi PV (langit cerah × indeks awan) ÷ 99 (W) */
  potensi: number | null;
  /** PV yang bisa dipakai purwarupa: terukur, atau potensi saat aki Dess penuh (PV Dess dibatasi) */
  tersedia: number;
  beban: number | null;
  /** daya beban relai yang menyala SETELAH keputusan langkah ini (W) */
  flex: number;
  on: Record<ChannelId, boolean>;
  soc: number;
  v: number;
  i: number;
  penuh: boolean;
  /** PV tidak terpakai karena SCC membatasi (W) */
  terbuang: number;
  kejadian: KejadianDemo[];
}
export interface OpsiDemo {
  prioritas: ChannelId[];
  floatV: number;
  waitSec: number;
  /**
   * SPEC 7.70 (pilihan Aisya): simulasi penuh (tidak membaca nilai alat). Tambah beban memakai ambang mode uji firmware
   * (V ≥ 12,5 V, tiap 10 s, tanpa syarat 13,5 V tertahan) saat aki berstatus PENUH supaya tidak nyala-mati berulang;
   * pelepasan HANYA SoC < 98 % (SPEC 7.80; dulu 90 %).
   */
  uji?: boolean;
  /**
   * SPEC 7.72 (Aisya): nyala-lepas BERTAHAP, 1 keputusan tiap langkah 5 menit, memakai batas SoC firmware:
   * - aki PENUH (sinkron ≥ 99,5 % → 100 %, bertahan selama SoC ≥ 98 %): tambah 1 beban per langkah (1 → 1+2 → 1+2+3);
   * - SoC < 98 % (tidak PENUH lagi = batas lepas firmware sejak 14 Nov 2026, SPEC 7.80): lepas 1 beban prioritas terendah
   *   per langkah sampai semua lepas. (Dulu: 90–98 % sisakan beban 1, < 90 % lepas semua.)
   */
  bertahap?: boolean;
  /** SPEC 7.73: jarak minimum antar penambahan beban di mode bertahap (menit, kelipatan 5); bawaan 5 */
  jarakTambahMenit?: number;
}

/** Isi slot kosong (sampel inverter tidak selalu tepat 5 menit) dari nilai sebelumnya / sesudahnya. */
export function isiKosong(a: (number | null)[]): (number | null)[] {
  const out = [...a];
  for (let k = 0; k < out.length; k++) {
    if (out[k] !== null) continue;
    let kiri = k - 1;
    while (kiri >= 0 && a[kiri] === null) kiri--;
    let kanan = k + 1;
    while (kanan < a.length && a[kanan] === null) kanan++;
    const x = kiri >= 0 ? a[kiri] : null;
    const y = kanan < a.length ? a[kanan] : null;
    out[k] = x !== null && y !== null && kanan - kiri <= 6 ? x + ((y - x) * (k - kiri)) / (kanan - kiri) : (x ?? y);
  }
  return out;
}

/** Perubahan SoC (%) satu langkah untuk daya aki P (W, + mengisi), rumus SoC firmware. */
function deltaSoc(P: number, soc: number) {
  const v = P >= 0 ? 13.2 : Math.max(10, ocv(soc) - 0.1);
  const i = P / v;
  if (Math.abs(i) < 0.05) return 0; // deadband firmware
  if (i > 0) return ((i * FW.efisiensiCas * DT_JAM) / FW.kapasitasAh) * 100;
  const iLepas = -i;
  const iEfektif = iLepas > FW.arusRatingA ? FW.arusRatingA * Math.pow(iLepas / FW.arusRatingA, FW.peukert) : iLepas;
  return -((iEfektif * DT_JAM) / FW.kapasitasAh) * 100;
}

/**
 * Timeline satu hari (SPEC 7.58). Aki purwarupa MENGIKUTI aki rumah Dess yang terukur (daya aki ÷ 99): saat aki rumah penuh
 * (V ≥ 52,3 V, PV dipangkas inverter) aki purwarupa juga PENUH, jadi beban langsung dinyalakan tanpa jeda. Beban relai
 * memakai PV terbuang (potensi − PV terukur) lebih dulu; kekurangannya diambil dari aki purwarupa. Setelah dikuras, aki
 * purwarupa baru PENUH lagi bila kekurangannya sudah terisi dari PV terbuang (SoC ≥ 99,5 %). SoC pukul 00.00 dihitung
 * mundur dari saat pertama aki rumah penuh (SoC 100 %); hari tanpa aki penuh mulai dari 70 %.
 */
export function simulasikanHari(hRaw: HariDess, tanggal: string, potensiPada: (ts: number) => number, o: OpsiDemo): LangkahDemo[] {
  const h = { pv: isiKosong(hRaw.pv), beban: isiKosong(hRaw.beban), v: isiKosong(hRaw.v), aki: isiKosong(hRaw.aki) };
  const awalTs = Date.parse(`${tanggal}T00:00:00+07:00`);
  const vPenuh = o.floatV - 0.1;
  const tunggu = o.uji ? FW.waitUjiSec : o.waitSec;
  const tambahPerLangkah = Math.max(1, Math.floor((LANGKAH_MENIT * 60) / Math.max(1, tunggu)));
  const langkahJeda = FW.jedaLepasMenit / LANGKAH_MENIT;
  const watt = (k: ChannelId) => CHANNEL_META[k].watt;
  const dessPenuh = (s: number) => (h.v[s] ?? 0) >= V_PENUH_DESS && (h.pv[s] ?? 0) > 50;
  const akiRumah = (s: number) => (h.aki[s] ?? 0) / SKALA;

  // SoC 00.00: mundur dari saat pertama aki rumah penuh
  const sPenuh = Array.from({ length: N_LANGKAH }, (_, s) => s).find(dessPenuh);
  let soc = 70;
  if (sPenuh !== undefined) {
    soc = 100;
    for (let s = sPenuh - 1; s >= 0; s--) soc = Math.max(0, Math.min(100, soc - deltaSoc(akiRumah(s), soc)));
  }

  let penuh = false;
  let jedaSampai = -1;
  let tambahTerakhir = -Infinity; // langkah terakhir beban ditambah (mode bertahap)
  const langkahJarak = Math.max(1, Math.round((o.jarakTambahMenit ?? LANGKAH_MENIT) / LANGKAH_MENIT));
  const on: ChannelId[] = [];
  const hasil: LangkahDemo[] = [];
  for (let s = 0; s < N_LANGKAH; s++) {
    const pvRumah = h.pv[s];
    const pv = pvRumah === null ? null : pvRumah / SKALA;
    const beban = h.beban[s] === null ? null : h.beban[s]! / SKALA;
    const potensi = Math.min(50, potensiPada(awalTs + (s * LANGKAH_MENIT + LANGKAH_MENIT / 2) * 60_000) / SKALA);
    const terbuangPv = dessPenuh(s) ? Math.max(0, potensi - (pv ?? 0)) : 0;
    const tersedia = dessPenuh(s) ? Math.max(pv ?? 0, potensi) : (pv ?? 0);

    // ---- aki purwarupa ----
    const flex = on.reduce((a, k) => a + watt(k), 0);
    const kurang = Math.max(0, flex - terbuangPv); // beban relai yang tidak tertutup PV terbuang → dari aki
    const isiSisa = penuh ? 0 : Math.max(0, terbuangPv - flex); // aki belum penuh: sisa PV terbuang mengisi aki
    const P = akiRumah(s) - kurang + isiSisa;
    soc = Math.max(0, Math.min(penuh ? 100 : FW.maksSocHitung, soc + deltaSoc(P, soc)));
    let v: number;
    if (dessPenuh(s) && kurang === 0 && (penuh || soc >= FW.maksSocHitung)) {
      penuh = true; // sinkron PENUH: tegangan float tertahan & arus kecil
      soc = 100;
      v = o.floatV;
    } else if (P >= 0) v = Math.min(o.floatV, ocv(soc) + NAIK_ISI_V);
    else v = ocv(soc) - R_DALAM * (-P / 12.4);
    if (penuh && soc < FW.batasPenuhSoc) penuh = false;
    const i = P / v;

    // ---- keputusan firmware (jalankanLoadShifting) ----
    const kejadian: KejadianDemo[] = [];
    if (o.bertahap) {
      const terendah = () => [...o.prioritas].reverse().find((k) => on.includes(k))!;
      if (on.length && soc < FW.batasLepasSoc) {
        const t = terendah();
        on.splice(on.indexOf(t), 1);
        kejadian.push({ ch: t, on: false, alasan: `SoC ${fmt(Math.floor(soc * 10) / 10, 1)} % < ${FW.batasLepasSoc} %` });
        jedaSampai = s + langkahJeda;
      } else if (on.length > 1 && soc < FW.batasPenuhSoc) {
        const t = terendah();
        on.splice(on.indexOf(t), 1);
        kejadian.push({ ch: t, on: false, alasan: `SoC ${fmt(Math.floor(soc * 10) / 10, 1)} % < ${FW.batasPenuhSoc} % (tidak PENUH): sisakan beban prioritas 1` });
      } else if (penuh && soc >= FW.batasPenuhSoc && s >= jedaSampai && s >= tambahTerakhir + langkahJarak) {
        const b = o.prioritas.find((k) => !on.includes(k));
        if (b) {
          on.push(b);
          tambahTerakhir = s;
          kejadian.push({ ch: b, on: true, alasan: `aki PENUH (SoC ${fmt(soc, 1)} % ≥ ${FW.batasPenuhSoc} %): tambah 1 beban` });
        }
      }
    } else if (on.length && soc < FW.batasLepasSoc) {
      const t = [...o.prioritas].reverse().find((k) => on.includes(k))!;
      on.splice(on.indexOf(t), 1);
      kejadian.push({ ch: t, on: false, alasan: `SoC ${fmt(Math.floor(soc * 10) / 10, 1)} % < ${FW.batasLepasSoc} %` });
      jedaSampai = s + langkahJeda;
    } else if (o.uji && penuh && v >= FW.vUjiTambah && s >= jedaSampai) {
      // Mode uji: 1 kanal tiap 10 s selama tegangan (sesudah beban baru ikut menarik arus) masih ≥ 12,5 V
      for (let n = 0; n < tambahPerLangkah; n++) {
        const b = o.prioritas.find((k) => !on.includes(k));
        if (!b) break;
        const defisit = Math.max(0, on.reduce((a, k) => a + watt(k), 0) + watt(b) - terbuangPv - Math.max(0, akiRumah(s)));
        const vBaru = defisit > 0 ? ocv(soc) - R_DALAM * (defisit / 12.4) : v;
        if (n > 0 && vBaru < FW.vUjiTambah) break;
        on.push(b);
        kejadian.push({
          ch: b,
          on: true,
          alasan: `aki PENUH & ${fmt(n === 0 ? v : vBaru, 2)} V ≥ ${fmt(FW.vUjiTambah, 1)} V (ambang mode uji, tiap ${tunggu} s)`,
          menitLebih: (n * tunggu) / 60,
        });
      }
    } else if (!o.uji && penuh && v >= vPenuh && s >= jedaSampai) {
      // Firmware menambah 1 kanal tiap waitSec selama tegangan float tertahan; begitu beban melebihi PV terbuang,
      // aki ikut menyuplai, tegangan turun, dan penambahan berhenti
      for (let n = 0; n < tambahPerLangkah; n++) {
        const b = o.prioritas.find((k) => !on.includes(k));
        if (!b) break;
        on.push(b);
        kejadian.push({
          ch: b,
          on: true,
          alasan: `aki PENUH & ${fmt(v, 2)} V ≥ ${fmt(vPenuh, 2)} V (PV dipangkas, ada energi terbuang)`,
          menitLebih: (n * o.waitSec) / 60,
        });
        if (on.reduce((a, k) => a + watt(k), 0) > terbuangPv) break;
      }
    }
    const flexSesudah = on.reduce((a, k) => a + watt(k), 0);
    hasil.push({
      menit: s * LANGKAH_MENIT,
      pv,
      potensi: (pv ?? 0) > 0 || potensi > 0 ? potensi : null,
      tersedia,
      beban,
      flex: flexSesudah,
      on: Object.fromEntries(CHANNEL_IDS.map((k) => [k, on.includes(k)])) as Record<ChannelId, boolean>,
      soc,
      v,
      i,
      penuh,
      terbuang: Math.max(0, terbuangPv - flexSesudah),
      kejadian,
    });
  }
  return hasil;
}

/* ------------------------------------ pemutar ------------------------------------ */
/** 1× = 1 langkah 5 menit tiap 4 detik (sama dengan dashboard HTML rujukan: 10 menit tiap 4 detik di 1×) */
export const KECEPATAN_DEMO = [1, 2, 4, 8, 16, 32, 64, 100] as const;
export type KecepatanDemo = (typeof KECEPATAN_DEMO)[number];
const MS_PER_LANGKAH_1X = 4000;
const JEDA_PERINTAH_MS = 1500;

export interface KeadaanDemo {
  idx: number;
  main: boolean;
  percepat: KecepatanDemo;
  /** perubahan relai di simulasi dikirim ke ESP32 (MQTT) */
  relai: boolean;
  /** jumlah siklus hari yang sudah diputar */
  siklus: number;
}
let d: KeadaanDemo = { idx: 0, main: false, percepat: 1, relai: false, siklus: 0 };
let timeline: LangkahDemo[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let penjaga: ReturnType<typeof setInterval> | null = null;
const terakhirKirim: Partial<Record<ChannelId, number>> = {};
const pendengar = new Set<() => void>();
function ubah(p: Partial<KeadaanDemo>) {
  d = { ...d, ...p };
  pendengar.forEach((l) => l());
}

/** Samakan relai nyata dengan keadaan simulasi langkah sekarang (bila "Kendalikan relai nyata" aktif). */
function sinkronRelai() {
  if (!d.relai || !timeline.length) return;
  const sys = ambilState();
  if (!sys.online) return;
  const target = timeline[d.idx].on;
  const now = Date.now();
  // Bergantian: paling banyak 1 kanal dikirimi perintah per panggilan, urut prioritas
  const urut = sys.priority.length ? sys.priority : CHANNEL_IDS;
  for (const ch of urut) {
    const nyata = sys.status[ch];
    const sudah = nyata.mode === "MANUAL" && (nyata.want ?? nyata.on) === target[ch];
    if (sudah || now - (terakhirKirim[ch] ?? 0) < JEDA_PERINTAH_MS) continue;
    const kj = timeline[d.idx].kejadian.find((k) => k.ch === ch);
    tandaiPerintah(ch, `Demo cara kerja alat pukul ${teksJam(timeline[d.idx].menit)}${kj ? `: ${kj.alasan}` : ""}`);
    sendCommand({ channel: ch, mode: "MANUAL", on: target[ch] });
    terakhirKirim[ch] = now;
    return;
  }
}

function langkah() {
  if (!timeline.length) return;
  const idx = (d.idx + 1) % timeline.length;
  ubah({ idx, siklus: idx === 0 ? d.siklus + 1 : d.siklus });
  aturJamDemo(timeline[idx].menit);
  sinkronRelai();
  timer = setTimeout(langkah, MS_PER_LANGKAH_1X / d.percepat);
}

export function aturTimeline(t: LangkahDemo[]) {
  timeline = t;
  if (d.idx >= t.length) ubah({ idx: 0 });
  if (t.length && (d.main || d.relai)) aturJamDemo(t[d.idx].menit);
  sinkronRelai();
}
export function putarDemo() {
  if (d.main || !timeline.length) return;
  ubah({ main: true });
  aturJamDemo(timeline[d.idx].menit);
  timer = setTimeout(langkah, MS_PER_LANGKAH_1X / d.percepat);
}
export function jedaDemo() {
  if (timer) clearTimeout(timer);
  timer = null;
  ubah({ main: false });
}
export function keLangkah(idx: number) {
  if (!timeline.length) return;
  const i = Math.max(0, Math.min(timeline.length - 1, Math.round(idx)));
  ubah({ idx: i });
  aturJamDemo(timeline[i].menit);
  sinkronRelai();
}
export function aturKecepatanDemo(x: KecepatanDemo) {
  ubah({ percepat: x });
  if (d.main) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(langkah, MS_PER_LANGKAH_1X / x);
  }
}
/** Mulai mengendalikan relai nyata: hentikan Simulasi Beban (proteksi), semua kanal MANUAL, lalu ikuti simulasi. */
export function mulaiRelaiDemo() {
  if (d.relai) return;
  hentikanSimulasi();
  allToManual();
  ubah({ relai: true });
  if (timeline.length) aturJamDemo(timeline[d.idx].menit);
  penjaga = setInterval(sinkronRelai, 500); // susulkan perintah yang tertahan jeda 1,5 s / menunggu status
}
/** Berhenti mengendalikan relai: semua kanal kembali AUTO (logika firmware). */
export function hentikanRelaiDemo() {
  if (!d.relai) return;
  if (penjaga) clearInterval(penjaga);
  penjaga = null;
  ubah({ relai: false });
  allToAuto();
}
/** Dipanggil saat halaman ditinggalkan: hentikan pemutar & kendali relai, jam simulasi kembali ke jam asli. */
export function tutupDemo() {
  jedaDemo();
  hentikanRelaiDemo();
  aturJamDemo(null);
}

export function useDemo(): KeadaanDemo {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => void pendengar.delete(l);
    },
    () => d,
  );
}
