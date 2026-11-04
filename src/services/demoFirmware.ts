/**
 * demoFirmware.ts — demo "cara kerja alat" di Simulasi Beban (SPEC 7.55).
 *
 * Satu hari data Dess TERUKUR (per 5 menit, ÷ 99 ke skala purwarupa 50 Wp) diputar dari pukul 00.00 sampai 23.55, tidak
 * mengikuti jam asli. Aki purwarupa 12 V 27 Ah disimulasikan dengan rumus SoC firmware (coulomb counting, efisiensi
 * 0,90, Peukert 1,15), dan keputusan beban memakai LOGIKA FIRMWARE `jalankanLoadShifting` (firmware/lsh_a02, 7.52):
 *   - status PENUH: V ≥ float − 0,1 dan |I| ≤ 0,54 A (sinkron, ≥ 3 menit) → SoC 100 %; lepas bila SoC < 98 %
 *   - tambah 1 kanal (urut prioritas): PENUH dan V ≥ float − 0,1 bertahan waitSec, tidak dalam 10 menit setelah lepas
 *   - lepas 1 kanal prioritas terendah: SoC < 90 % atau V < 12,0 V (pengaman; 6 detik ≤ 1 langkah). Dulu 12,7 V, yang
 *     memutus beban walau SoC ±99 % setiap kali aki ikut menyuplai (nyala-mati), SPEC 7.57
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
  batasLepasSoc: 90,
  teganganAman: 12.0,
  jedaLepasMenit: 10,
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
}
export interface KejadianDemo {
  ch: ChannelId;
  on: boolean;
  alasan: string;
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

function satuHari(h: HariDess, awalTs: number, potensiPada: (ts: number) => number, o: OpsiDemo, socAwal: number) {
  const vPenuh = o.floatV - 0.1;
  const langkahTunggu = Math.max(1, Math.ceil(o.waitSec / (LANGKAH_MENIT * 60)));
  const langkahJeda = FW.jedaLepasMenit / LANGKAH_MENIT;
  const watt = (k: ChannelId) => CHANNEL_META[k].watt;
  let soc = socAwal;
  let penuh = false;
  let hitTambah = 0;
  let jedaSampai = -1;
  const on: ChannelId[] = [];
  const hasil: LangkahDemo[] = [];
  for (let s = 0; s < N_LANGKAH; s++) {
    const pvRumah = h.pv[s];
    const pv = pvRumah === null ? null : pvRumah / SKALA;
    const beban = h.beban[s] === null ? null : h.beban[s]! / SKALA;
    const vDess = h.v[s];
    const dessPenuh = vDess !== null && vDess >= V_PENUH_DESS && (pvRumah ?? 0) > 50;
    const potensi = Math.min(50, potensiPada(awalTs + (s * LANGKAH_MENIT + LANGKAH_MENIT / 2) * 60_000) / SKALA);
    const tersedia = dessPenuh ? Math.max(pv ?? 0, potensi) : (pv ?? 0);
    const flexSebelum = on.reduce((a, k) => a + watt(k), 0);
    const net = tersedia - (beban ?? 0) - flexSebelum;

    // ---- aki purwarupa (rumus SoC firmware) ----
    let v: number;
    let i: number;
    let terbuang = 0;
    if (net >= 0) {
      if (penuh || soc >= FW.maksSocHitung) {
        // SCC menahan tegangan di float; arus tinggal arus ekor → sinkron PENUH (langkah 5 menit ≥ 3 menit)
        v = o.floatV;
        i = Math.min(net / v, 0.3);
        penuh = true;
        soc = 100;
        terbuang = Math.max(0, net - i * v);
      } else {
        v = Math.min(o.floatV, ocv(soc) + NAIK_ISI_V);
        i = net / v;
        soc = Math.min(FW.maksSocHitung, soc + ((i * FW.efisiensiCas * DT_JAM) / FW.kapasitasAh) * 100);
        v = Math.min(o.floatV, ocv(soc) + NAIK_ISI_V + R_DALAM * i);
      }
    } else {
      const vKira = Math.max(10, ocv(soc) - 0.1);
      i = net / vKira; // negatif
      const iLepas = -i;
      const iEfektif = iLepas > FW.arusRatingA ? FW.arusRatingA * Math.pow(iLepas / FW.arusRatingA, FW.peukert) : iLepas;
      soc = Math.max(0, soc - ((iEfektif * DT_JAM) / FW.kapasitasAh) * 100);
      v = ocv(soc) - R_DALAM * iLepas;
    }
    if (penuh && soc < FW.batasPenuhSoc) penuh = false;

    // ---- keputusan firmware (jalankanLoadShifting) ----
    const kejadian: KejadianDemo[] = [];
    const tambah = penuh && v >= vPenuh;
    const lepas = soc < FW.batasLepasSoc || v < FW.teganganAman;
    hitTambah = tambah ? hitTambah + 1 : 0;
    const terakhir = [...o.prioritas].reverse().find((k) => on.includes(k));
    const berikut = o.prioritas.find((k) => !on.includes(k));
    if (terakhir && lepas) {
      on.splice(on.indexOf(terakhir), 1);
      kejadian.push({
        ch: terakhir,
        on: false,
        alasan: soc < FW.batasLepasSoc ? `SoC ${fmt(soc, 1)} % < ${FW.batasLepasSoc} %` : `tegangan ${fmt(v, 2)} V < ${fmt(FW.teganganAman, 1)} V`,
      });
      jedaSampai = s + langkahJeda;
      hitTambah = 0;
    } else if (berikut && hitTambah >= langkahTunggu && s >= jedaSampai) {
      on.push(berikut);
      kejadian.push({ ch: berikut, on: true, alasan: `aki PENUH & ${fmt(v, 2)} V ≥ ${fmt(vPenuh, 2)} V selama ${o.waitSec} s` });
      hitTambah = 0;
    }
    const status = Object.fromEntries(CHANNEL_IDS.map((k) => [k, on.includes(k)])) as Record<ChannelId, boolean>;
    hasil.push({
      menit: s * LANGKAH_MENIT,
      pv,
      potensi: (pv ?? 0) > 0 || potensi > 0 ? potensi : null,
      tersedia,
      beban,
      flex: on.reduce((a, k) => a + watt(k), 0),
      on: status,
      soc,
      v,
      i,
      penuh,
      terbuang,
      kejadian,
    });
  }
  return hasil;
}

/**
 * Timeline satu hari. SoC pukul 00.00 dicari supaya hari itu berulang (SoC akhir ≈ awal), seperti dashboard HTML rujukan,
 * jadi kurva harian stabil dan tidak bergantung pada tebakan SoC awal.
 */
export function simulasikanHari(hRaw: HariDess, tanggal: string, potensiPada: (ts: number) => number, o: OpsiDemo): LangkahDemo[] {
  const h = { pv: isiKosong(hRaw.pv), beban: isiKosong(hRaw.beban), v: isiKosong(hRaw.v) };
  const awalTs = Date.parse(`${tanggal}T00:00:00+07:00`);
  let socAwal = 70;
  for (let n = 0; n < 25; n++) {
    const r = satuHari(h, awalTs, potensiPada, o, socAwal);
    socAwal = (socAwal + r[r.length - 1].soc) / 2;
  }
  return satuHari(h, awalTs, potensiPada, o, socAwal);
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
