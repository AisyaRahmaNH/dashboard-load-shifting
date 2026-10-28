/**
 * replay.ts — mode "Request" (SPEC 7.16): seluruh dashboard memutar simulasi purwarupa 50 Wp dengan cuaca asli Dess,
 * langkah 5 menit (seperti data inverter asli), mulai tanggal pilihan pukul 06.00 dan berlanjut ke hari berikutnya
 * (SoC aki dibawa dari hari sebelumnya). Kecepatan 1×–16×: 1× = satu langkah 5 menit tiap 4 detik.
 * Hanya tampilan: tidak mengirim apa pun ke MQTT/relai; Kontrol Perangkat tetap mengendalikan alat asli.
 * Rumus simulasi sama dengan ESP32 palsu & firmware (tools/profil-langit-inti.mjs, CSTC v2).
 */
import { useSyncExternalStore } from "react";
import { CHANNEL_IDS, CHANNEL_META, type ChannelId, type Settings, type Status, type SystemState, type Telemetry } from "./dataService";
import { muatProfil, opsiDari } from "./hariDess";
import type { Baris } from "./riwayat";
import { tanggalWIB } from "./sumberAsli";
import { sekarang } from "./jam";

export const KECEPATAN = [1, 2, 4, 8, 16] as const;
export type Kecepatan = (typeof KECEPATAN)[number];
export const MENIT_LANGKAH = 5;
export const DETIK_PER_LANGKAH = 4;
const LANGKAH_MS = MENIT_LANGKAH * 60_000;
const JAM_MULAI = 6;
const SOC_AWAL = 0.8;
const NOTIF_MS = 250; // layar diperbarui paling sering 4× per detik
const HARI_MS = 86_400_000;

export interface LangkahReplay {
  ts: number;
  v: number;
  i: number;
  p: number;
  pv: number;
  beban: number;
  soc: number;
  on: Record<ChannelId, boolean>;
  limit: boolean;
  kuras: boolean;
  proteksi: boolean;
  /** W: surplus yang terbuang dengan CSTC / tanpa beban fleksibel */
  terbuang: number;
  terbuangTanpa: number;
}
export interface HariReplay {
  tanggal: string;
  tanggalData: string | null;
  langkah: LangkahReplay[];
  /** Wh beban AC kumulatif sampai akhir langkah ke-k */
  whKum: number[];
  socAkhir: number;
}
export interface KeadaanReplay {
  mode: "langsung" | "request";
  mulai: string;
  ts: number;
  playing: boolean;
  speed: Kecepatan;
  /** hari untuk `ts` sudah dihitung */
  siap: boolean;
  galat: string | null;
}

const awalHari = (t: string) => Date.parse(`${t}T00:00:00+07:00`);
const tanggalBerikut = (t: string) => tanggalWIB(awalHari(t) + HARI_MS + 12 * 3600_000);
const tanggalSebelum = (t: string) => tanggalWIB(awalHari(t) - 12 * 3600_000);

let k: KeadaanReplay = { mode: "langsung", mulai: tanggalWIB(sekarang()), ts: 0, playing: false, speed: 1, siap: false, galat: null };
const pendengar = new Set<() => void>();
function ubah(patch: Partial<KeadaanReplay>) {
  k = { ...k, ...patch };
  pendengar.forEach((l) => l());
}
export function useReplay() {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => pendengar.delete(l);
    },
    () => k,
  );
}

/* --------------------------------- hitung hari --------------------------------- */
let param: { settings: Settings; priority: ChannelId[] } | null = null;
let kunciParam = "";
const cache = new Map<string, HariReplay>();
const sedang = new Map<string, Promise<HariReplay>>();

/** Dipanggil App saat pengaturan berubah: hasil lama dibuang supaya replay memakai parameter CSTC terbaru. */
export function aturParameter(settings: Settings, priority: ChannelId[]) {
  const kunci = JSON.stringify([settings.floatV, settings.kurasA, settings.protV, settings.waitSec, settings.windowStart, settings.windowEnd, priority]);
  if (kunci === kunciParam) return;
  kunciParam = kunci;
  param = { settings, priority };
  cache.clear();
  sedang.clear();
  if (k.mode === "request") void siapkan(tanggalWIB(k.ts));
}

async function hitung(t: string, socAwal: number): Promise<HariReplay> {
  const { inti, profil } = await muatProfil();
  const p = param!;
  const h = inti.simulasikanHari(profil, t, { ...opsiDari(p.settings, p.priority), socAwal });
  const langkah: LangkahReplay[] = [];
  const whKum: number[] = [];
  let wh = 0;
  for (let m = 0; m < h.length; m += MENIT_LANGKAH) {
    const r = h[m];
    langkah.push({ ts: r.ts, v: r.v, i: r.i, p: r.p, pv: r.pv, beban: r.beban, soc: r.soc, on: r.on, limit: r.limit, kuras: r.kuras, proteksi: r.proteksi, terbuang: r.terbuang, terbuangTanpa: r.terbuangTanpa });
    wh += (r.beban * MENIT_LANGKAH) / 60;
    whKum.push(wh);
  }
  return { tanggal: t, tanggalData: h[0]?.tanggalData ?? null, langkah, whKum, socAkhir: h[h.length - 1]?.soc ?? socAwal };
}

/** Hari `t` dihitung berurutan dari tanggal mulai (SoC akhir hari sebelumnya = SoC awal hari ini). */
function siapkan(t: string): Promise<HariReplay> {
  const ada = cache.get(t);
  if (ada) return Promise.resolve(ada);
  const jalan = sedang.get(t);
  if (jalan) return jalan;
  if (!param) return Promise.reject(new Error("Pengaturan belum terbaca"));
  const janji = (t <= k.mulai ? hitung(t, SOC_AWAL) : siapkan(tanggalSebelum(t)).then((s) => hitung(t, s.socAkhir))).then((h) => {
    cache.set(t, h);
    sedang.delete(t);
    if (k.mode === "request" && tanggalWIB(k.ts) === t && !k.siap) ubah({ siap: true, galat: null });
    return h;
  });
  janji.catch((e: Error) => {
    sedang.delete(t);
    ubah({ galat: e.message });
  });
  sedang.set(t, janji);
  return janji;
}

/* ----------------------------------- mesin putar ----------------------------------- */
let timer: ReturnType<typeof setInterval> | undefined;
function hentikanTimer() {
  if (timer) clearInterval(timer);
  timer = undefined;
}
function pasangTimer() {
  hentikanTimer();
  if (!k.playing || k.mode !== "request") return;
  let sebelum = performance.now();
  let ts = k.ts;
  let terakhirLapor = 0;
  timer = setInterval(() => {
    const kini = performance.now();
    const dt = Math.min(1000, kini - sebelum);
    sebelum = kini;
    const hariIni = tanggalWIB(ts);
    if (!cache.has(hariIni)) return void siapkan(hariIni); // tunggu hari ini selesai dihitung
    const lanjut = ts + k.speed * dt * (LANGKAH_MS / (DETIK_PER_LANGKAH * 1000));
    const besok = tanggalWIB(lanjut);
    if (besok !== hariIni && !cache.has(besok)) return void siapkan(besok); // tunggu di akhir hari
    ts = lanjut;
    if (tanggalWIB(ts + 6 * 3600_000) !== tanggalWIB(ts)) void siapkan(tanggalBerikut(tanggalWIB(ts))); // hitung besok lebih awal
    if (kini - terakhirLapor >= NOTIF_MS) {
      terakhirLapor = kini;
      ubah({ ts, siap: true });
    }
  }, 100);
}

/** Masuk mode Request: mulai tanggal `t` pukul 06.00, langsung berputar. */
export function mulaiRequest(t = tanggalWIB(sekarang())) {
  const ts = awalHari(t) + JAM_MULAI * 3600_000;
  ubah({ mode: "request", mulai: t, ts, playing: true, siap: cache.has(t), galat: null });
  void siapkan(t);
  pasangTimer();
}
export function keLangsung() {
  hentikanTimer();
  ubah({ mode: "langsung", playing: false });
}
export function setPutar(p: boolean) {
  ubah({ playing: p });
  pasangTimer();
}
export function setKecepatan(s: Kecepatan) {
  ubah({ speed: s });
  pasangTimer();
}
/** Pindah waktu di hari yang sedang diputar (geser titik saat jeda). */
export function setWaktu(ts: number) {
  ubah({ ts, siap: cache.has(tanggalWIB(ts)) });
  void siapkan(tanggalWIB(ts));
}
export const ulangRequest = () => mulaiRequest(k.mulai);

/* --------------------------------- data turunan --------------------------------- */
export const hariReplay = (t: string) => cache.get(t) ?? null;
export function indeksLangkah(h: HariReplay, ts: number) {
  return Math.max(0, Math.min(h.langkah.length - 1, Math.floor((ts - awalHari(h.tanggal)) / LANGKAH_MS)));
}
/** Hari ke-berapa sejak tanggal mulai (1 = tanggal mulai). */
export const hariKe = (s: KeadaanReplay) => Math.round((awalHari(tanggalWIB(s.ts)) - awalHari(s.mulai)) / HARI_MS) + 1;

/** Baris riwayat simulasi sampai `sampaiTs` (untuk grafik Produksi & Konsumsi). */
export function barisReplay(t: string, sampaiTs: number): Baris[] | null {
  const h = cache.get(t);
  if (!h) return null;
  return h.langkah
    .filter((l) => l.ts <= sampaiTs)
    .map((l) => ({ ts: l.ts, v: l.v, i: l.i, pv_w: l.pv, load_w: l.beban, on: l.on, auto: { ch1: true, ch2: true, ch3: true }, palsu: false }));
}

/** Energi beban AC kumulatif sejak tanggal mulai (untuk kWh PZEM-004T tiruan). */
function whSejakMulai(s: KeadaanReplay, h: HariReplay, idx: number) {
  let wh = h.whKum[idx];
  for (let t = s.mulai; t < h.tanggal; t = tanggalBerikut(t)) {
    const d = cache.get(t);
    if (d) wh += d.whKum[d.whKum.length - 1];
  }
  return wh;
}

/**
 * Keadaan sistem tiruan dari replay: kartu, alur energi, pengukuran listrik, ringkasan, dan lampu CSTC memakai data
 * simulasi pada jam replay. Yang lain (pengaturan, prioritas, log) tetap dari sistem asli.
 */
export function sysReplay(sys: SystemState, s: KeadaanReplay): SystemState {
  const h = cache.get(tanggalWIB(s.ts));
  if (!h) return sys;
  const idx = indeksLangkah(h, s.ts);
  const l = h.langkah[idx];
  const status: Status = {
    ch1: { mode: "AUTO", on: l.on.ch1 },
    ch2: { mode: "AUTO", on: l.on.ch2 },
    ch3: { mode: "AUTO", on: l.on.ch3 },
    proteksi: l.proteksi,
  };
  const telemetry: Telemetry = {
    v: l.v,
    i: l.i,
    p: l.p,
    pv_w: l.pv,
    load_w: l.beban,
    limit: l.limit,
    kuras: l.kuras,
    ts: s.ts,
    ac_v: 220,
    ac_w: l.beban,
    ac_pf: l.beban ? 0.95 : 0,
    ac_kwh: whSejakMulai(s, h, idx) / 1000,
  };
  const runtimeSec: Record<ChannelId, number> = { ch1: 0, ch2: 0, ch3: 0 };
  let divertedWh = 0;
  for (let j = 0; j <= idx; j++)
    for (const c of CHANNEL_IDS)
      if (h.langkah[j].on[c]) {
        runtimeSec[c] += MENIT_LANGKAH * 60;
        divertedWh += (CHANNEL_META[c].watt * MENIT_LANGKAH) / 60;
      }
  return {
    ...sys,
    ready: true,
    online: true,
    lastSeen: Date.now(),
    telemetry,
    status,
    nextDecisionAt: 0,
    simulasi: { tsSim: s.ts, percepat: 0, sumber: `request · cuaca asli Dess ${h.tanggalData ?? "-"}`, ts: Date.now() },
    today: { divertedWh, runtimeSec, lastChange: { ch1: 0, ch2: 0, ch3: 0 }, perubahan: { ch1: null, ch2: null, ch3: null } },
    notifikasi: sys.notifikasi,
  };
}
