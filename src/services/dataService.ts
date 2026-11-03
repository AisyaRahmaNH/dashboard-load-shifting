/**
 * dataService.ts — satu-satunya pintu sumber data untuk komponen.
 * Sumber dipilih di `pasangTransport()`:
 *   - Mode DEMO        → MockTransport (data tiruan, di file ini)
 *   - admin / anggota  → MqttTransport (EMQX, realtime) — sumberAsli.ts
 *   - tamu             → FirebaseTransport (riwayat terbaru tiap ±60 s) — sumberAsli.ts
 * Pengaturan, prioritas, dan log kejadian disimpan di Firebase (SPEC.md bagian 5.2).
 */
import { useSyncExternalStore } from "react";
import { get, onValue, ref } from "firebase/database";
import { db } from "../lib/firebase";
import { ZONA, bagianWIB, jamDesimalWIB, keJamDesimal } from "./jam";
import { getTampilkanUji } from "./dataUji";
import type { Peran } from "./sesi";
import {
  FirebaseTransport,
  MqttTransport,
  catatPerintah,
  dengarKejadian,
  pengaturanKeSettings,
  prioritasValid,
  ringkasanHariIni,
  simpanPengaturan,
  simpanPengaturanAki,
  simpanPrioritas,
  type AkunMqtt,
} from "./sumberAsli";

/* ------------------------------ Tipe data ------------------------------ */
export type ChannelId = "ch1" | "ch2" | "ch3";
export const CHANNEL_IDS: ChannelId[] = ["ch1", "ch2", "ch3"];
/** Kapasitas aki menurut label: 3 × 12 V 9 Ah paralel (SPEC 3). */
export const KAPASITAS_LABEL_AH = 27;
export const CHANNEL_META: Record<
  ChannelId,
  { code: string; name: string; short: string; watt: number; icon: "pump" | "heater" | "lamp" }
> = {
  ch1: { code: "CH1", name: "Pompa Akuarium", short: "Pompa", watt: 25, icon: "pump" },
  ch2: { code: "CH2", name: "Pemanas Akuarium", short: "Pemanas", watt: 25, icon: "heater" },
  ch3: { code: "CH3", name: "Lampu LED", short: "LED", watt: 10, icon: "lamp" },
};

export interface Telemetry {
  v: number;
  i: number;
  p: number;
  pv_w: number;
  load_w: number;
  limit: boolean;
  kuras: boolean;
  ts: number;
  /** PZEM-004T sisi AC (SPEC 5.1), opsional: firmware lama / ESP32 palsu lama tidak mengirim */
  ac_v?: number;
  ac_w?: number;
  ac_kwh?: number;
  ac_pf?: number;
  /** false = pin VBS INA226 tidak mendapat tegangan (firmware SPEC 7.30); firmware lama: dideteksi dari v < 5 V */
  v_ok?: boolean;
  /** SoC aki (%) dari coulomb counting firmware (SPEC 7.27), opsional: firmware lama tidak mengirim */
  soc?: number;
  /** SoC pernah dikalibrasi 100% oleh charger/SCC */
  soc_kal?: boolean;
  /** Ah bersih keluar sejak terakhir penuh (uji kapasitas/SoH) */
  ah_keluar?: number;
  /** INA226 #2 di keluaran SCC (SPEC 7.29), opsional: tegangan & arus sumber; `pv_ukur` = `pv_w` hasil ukur, bukan taksiran */
  pv_v?: number;
  pv_i?: number;
  pv_ukur?: boolean;
}
export interface ChannelState {
  mode: "AUTO" | "MANUAL";
  on: boolean; // kondisi relai aktual
  want?: boolean; // keinginan pengguna saat MANUAL (bisa ditimpa proteksi)
}
export interface Status {
  ch1: ChannelState;
  ch2: ChannelState;
  ch3: ChannelState;
  proteksi: boolean;
}
export type Command =
  | { channel: ChannelId; mode: "AUTO" }
  | { channel: ChannelId; mode: "MANUAL"; on: boolean };

export interface Settings {
  floatV: number;
  kurasA: number;
  protV: number;
  waitSec: number;
  windowStart: string;
  windowEnd: string;
  tarif: number;
  /** Kapasitas aki terukur (Ah) untuk SoC & SoH; label 27 Ah (SPEC 7.27) */
  kapasitasAh: number;
  /** Sumber pengisian aki: panel surya, atau charger aki saat expo (label kartu & alur energi) */
  sumberIsi: "panel" | "charger";
  demo: boolean;
  broker: string;
  topicPrefix: string;
}
export interface LogEvent {
  ts: number;
  channel: string;
  event: "AUTO ON" | "AUTO OFF" | "MANUAL ON" | "MANUAL OFF" | "Kembali ke AUTO" | "Proteksi aktif" | "Proteksi selesai" | "Alat offline" | "Alat online";
  source: "Otomatis" | "Pengguna";
  /** dari ESP32 palsu (SPEC 7.14) */
  palsu?: boolean;
}
/** Perubahan relai terakhir per kanal (jenis, jam, alasan) untuk notifikasi; dulu juga keterangan di Kontrol Perangkat Beranda. */
export interface Perubahan {
  ts: number;
  jenis: LogEvent["event"];
  oleh: "CSTC" | "Pengguna" | "Proteksi" | "Simulasi";
  alasan?: string;
  /** terjadi saat layar ini terbuka (bukan dibaca dari riwayat) → boleh disorot */
  langsung?: boolean;
}
/** Notifikasi kecil di pojok layar, hilang sendiri setelah beberapa detik. */
export interface Notifikasi {
  id: number;
  judul: string;
  isi: string;
  nada: "ok" | "warn" | "danger" | "info";
}
export type Scenario = "normal" | "proteksi" | "offline";
/** Jam simulasi ESP32 palsu: tsSim (ms) saat pesan dikirim pada jam asli ts (ms), dipercepat `percepat` kali. */
export interface InfoSimulasi {
  tsSim: number;
  percepat: number;
  sumber: string;
  ts: number;
}

export interface Handlers {
  onTelemetry(t: Telemetry): void;
  onStatus(s: Status): void;
  onOnline(o: boolean): void;
  onEvent(e: LogEvent): void;
  onMeta(m: { nextDecisionAt: number }): void;
  /** Hanya dari ESP32 palsu mode simulasi (SPEC 5.1 topik `simulasi`); null = simulasi berhenti. */
  onSimulasi?(s: InfoSimulasi | null): void;
}
export interface Transport {
  connect(h: Handlers): () => void;
  publish(cmd: Command, selesai?: (galat?: Error) => void): void;
  /** Kirim parameter CSTC ke ESP32 (MQTT `config`, retained; SPEC 5.1). Hanya transport MQTT. */
  kirimConfig?(p: { settings: Settings; priority: ChannelId[] }): void;
  configure(p: { settings: Settings; priority: ChannelId[] }): void;
  setScenario?(s: Scenario): void;
  /** Samakan SoC ESP32 dengan layar PZEM-015 (MQTT `cmd/soc`, tidak retained; SPEC 7.27). */
  kirimSoc?(persen: number, selesai?: (galat?: Error) => void): void;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/* ------------------------- Perangkat tiruan (mock) ------------------------- */
class MockTransport implements Transport {
  private h!: Handlers;
  private timer: ReturnType<typeof setInterval> | undefined;
  private n = 0;
  private v = 13.2;
  private acKwh = 0.412; // PZEM-004T tiruan: energi kumulatif sejak alat dinyalakan
  private socAh = 0.86 * KAPASITAS_LABEL_AH; // SoC tiruan (coulomb counting, SPEC 7.27)
  private scenario: Scenario = "normal";
  private settings!: Settings;
  private priority: ChannelId[] = ["ch1", "ch2", "ch3"];
  private nextAt = Date.now() + 10000;
  private status: Status = {
    ch1: { mode: "AUTO", on: true },
    ch2: { mode: "AUTO", on: false },
    ch3: { mode: "AUTO", on: true },
    proteksi: false,
  };

  connect(h: Handlers) {
    this.h = h;
    this.timer = setInterval(() => this.tick(), 2000);
    const awal = setTimeout(() => this.tick(), 600);
    return () => {
      clearInterval(this.timer);
      clearTimeout(awal);
    };
  }

  configure(p: { settings: Settings; priority: ChannelId[] }) {
    this.settings = p.settings;
    this.priority = p.priority;
    this.nextAt = Date.now() + this.tungguMs();
  }

  /** Mode DEMO dipercepat: paling lama 15 detik, walau pengaturan asli 600 detik. */
  private tungguMs() {
    return Math.min(this.settings.waitSec, 15) * 1000;
  }

  kirimSoc(persen: number, selesai?: (galat?: Error) => void) {
    this.socAh = (persen / 100) * (this.settings?.kapasitasAh ?? KAPASITAS_LABEL_AH);
    selesai?.();
  }

  setScenario(s: Scenario) {
    const prev = this.scenario;
    this.scenario = s;
    if (s === "offline") {
      this.h.onOnline(false);
      this.h.onEvent({ ts: Date.now(), channel: "Sistem", event: "Alat offline", source: "Otomatis" });
    } else {
      if (prev === "proteksi" && s === "normal") this.v = 12.8;
      if (prev === "offline") {
        this.h.onOnline(true);
        this.h.onEvent({ ts: Date.now(), channel: "Sistem", event: "Alat online", source: "Otomatis" });
      }
      this.tick(true);
    }
  }

  publish(cmd: Command) {
    if (this.scenario === "offline") return;
    const c = this.status[cmd.channel];
    const name = CHANNEL_META[cmd.channel].code;
    if (cmd.mode === "AUTO") {
      c.mode = "AUTO";
      c.want = undefined;
      this.log(name, "Kembali ke AUTO", "Pengguna");
    } else {
      c.mode = "MANUAL";
      c.want = cmd.on;
      if (!this.status.proteksi) c.on = cmd.on;
      this.log(name, cmd.on ? "MANUAL ON" : "MANUAL OFF", "Pengguna");
    }
    this.h.onStatus(structuredClone(this.status));
  }

  private log(channel: string, event: LogEvent["event"], source: LogEvent["source"]) {
    this.h.onEvent({ ts: Date.now(), channel, event, source });
  }

  private loadW() {
    return CHANNEL_IDS.reduce((a, id) => a + (this.status[id].on ? CHANNEL_META[id].watt : 0), 0);
  }

  private setRelay(id: ChannelId, on: boolean) {
    this.status[id].on = on;
    this.log(CHANNEL_META[id].code, on ? "AUTO ON" : "AUTO OFF", "Otomatis");
  }

  private tick(silent = false) {
    if (this.scenario === "offline") return;
    if (!silent) this.n++;
    const s = this.settings;
    const pv = clamp(38 + 8 * Math.sin(this.n / 18) + 3 * Math.sin(this.n / 5) + (Math.random() - 0.5) * 2, 18, 50);
    const load = this.loadW();
    const net = pv - load - 2;
    let i: number;
    let limit = false;

    if (this.scenario === "proteksi") {
      this.v = 11.8 + (Math.random() - 0.5) * 0.04;
      i = -0.25 + (Math.random() - 0.5) * 0.1;
    } else if (this.v >= s.floatV - 0.1 && net > 0) {
      limit = true;
      i = 0.02 + Math.random() * 0.06;
      this.v = s.floatV - 0.05 + Math.random() * 0.06;
    } else {
      i = clamp(net / this.v, -3, 3);
      this.v = clamp(this.v + i * 0.03 + (Math.random() - 0.5) * 0.01, 11.5, 14.4);
    }
    const kuras = i < -s.kurasA;

    // proteksi
    const wasProt = this.status.proteksi;
    const prot = this.scenario === "proteksi" || (wasProt ? this.v < s.protV + 0.5 : this.v <= s.protV);
    if (prot && !wasProt) {
      this.status.proteksi = true;
      CHANNEL_IDS.forEach((id) => (this.status[id].on = false));
      this.log("Sistem", "Proteksi aktif", "Otomatis");
    } else if (!prot && wasProt) {
      this.status.proteksi = false;
      CHANNEL_IDS.forEach((id) => {
        if (this.status[id].mode === "MANUAL") this.status[id].on = !!this.status[id].want;
      });
      this.log("Sistem", "Proteksi selesai", "Otomatis");
    }

    // keputusan CSTC tiap "waktu tunggu"
    if (!silent && !this.status.proteksi && Date.now() >= this.nextAt) {
      const auto = this.priority.filter((id) => this.status[id].mode === "AUTO");
      if (limit) {
        const off = auto.find((id) => !this.status[id].on);
        if (off) this.setRelay(off, true);
      } else if (kuras) {
        const on = [...auto].reverse().find((id) => this.status[id].on);
        if (on) this.setRelay(on, false);
      } else if (pv - load > 8 && this.v > 13) {
        const off = auto.find((id) => !this.status[id].on);
        if (off) this.setRelay(off, true);
      }
      this.nextAt = Date.now() + this.tungguMs();
    }

    // PZEM-004T tiruan (SPEC 5.1): beban resistif, sedikit derau
    const acW = this.loadW() ? this.loadW() * (0.97 + Math.random() * 0.04) : 0;
    if (!silent) this.acKwh += (acW * 2) / 3_600_000;
    const kap = this.settings?.kapasitasAh ?? KAPASITAS_LABEL_AH;
    if (!silent) this.socAh = Math.min(kap, Math.max(0, this.socAh + ((i > 0 ? i * 0.9 : i) * 2) / 3600));
    if (this.scenario === "proteksi") this.socAh = Math.min(this.socAh, 0.05 * kap);

    this.h.onMeta({ nextDecisionAt: this.nextAt });
    this.h.onStatus(structuredClone(this.status));
    this.h.onTelemetry({
      v: this.v,
      i,
      p: this.v * i,
      pv_w: pv,
      // INA226 #2 tiruan (SPEC 7.29): daya sumber di keluaran SCC
      pv_v: this.v,
      pv_i: pv / this.v,
      pv_ukur: true,
      load_w: this.loadW(),
      ac_v: 220 + (Math.random() - 0.5) * 4,
      ac_w: acW,
      ac_kwh: this.acKwh,
      ac_pf: acW ? 0.95 + Math.random() * 0.03 : 0,
      soc: Math.round((this.socAh / kap) * 1000) / 10,
      soc_kal: true,
      ah_keluar: Math.round((kap - this.socAh) * 100) / 100,
      limit,
      kuras,
      ts: Date.now(),
    });
    this.h.onOnline(true);
  }
}

/* ------------------------------- Store ------------------------------- */
export type Sumber = "demo" | "mqtt" | "firebase";
export interface SystemState {
  ready: boolean;
  online: boolean;
  lastSeen: number;
  sumber: Sumber;
  simulasi: InfoSimulasi | null;
  telemetry: Telemetry;
  status: Status;
  settings: Settings;
  priority: ChannelId[];
  scenario: Scenario;
  nextDecisionAt: number;
  events: LogEvent[];
  today: {
    divertedWh: number;
    runtimeSec: Record<ChannelId, number>;
    lastChange: Record<ChannelId, number>;
    perubahan: Record<ChannelId, Perubahan | null>;
  };
  notifikasi: Notifikasi[];
}

// Pilihan Mode DEMO disimpan per browser (bukan Firebase), supaya layar lain tidak ikut berubah.
const DEMO_KEY = "lsh-demo";
function bacaDemo() {
  try {
    return localStorage.getItem(DEMO_KEY) === "1";
  } catch {
    return false;
  }
}
function simpanDemo(v: boolean) {
  try {
    localStorage.setItem(DEMO_KEY, v ? "1" : "0");
  } catch {
    /* mode privat: pilihan tidak diingat */
  }
}

const hariTiruan = (now: number): SystemState["today"] => ({
  divertedWh: 128.4,
  runtimeSec: { ch1: 3 * 3600 + 20 * 60, ch2: 1 * 3600 + 45 * 60, ch3: 2 * 3600 + 5 * 60 },
  lastChange: { ch1: now - 42 * 60000, ch2: now - 9 * 60000, ch3: now - 27 * 60000 },
  perubahan: {
    ch1: { ts: now - 42 * 60000, jenis: "AUTO ON", oleh: "CSTC", alasan: "SCC membatasi, aki penuh" },
    ch2: { ts: now - 9 * 60000, jenis: "AUTO OFF", oleh: "CSTC", alasan: "aki terkuras" },
    ch3: { ts: now - 27 * 60000, jenis: "AUTO ON", oleh: "CSTC", alasan: "SCC membatasi, aki penuh" },
  },
});
const hariKosong = (): SystemState["today"] => ({
  divertedWh: 0,
  runtimeSec: { ch1: 0, ch2: 0, ch3: 0 },
  lastChange: { ch1: 0, ch2: 0, ch3: 0 },
  perubahan: { ch1: null, ch2: null, ch3: null },
});

const now0 = Date.now();
let state: SystemState = {
  ready: false,
  online: false,
  lastSeen: now0,
  sumber: "demo",
  simulasi: null,
  telemetry: { v: 13.2, i: 1.2, p: 15.8, pv_w: 38, load_w: 35, limit: false, kuras: false, ts: now0 },
  status: {
    ch1: { mode: "AUTO", on: true },
    ch2: { mode: "AUTO", on: false },
    ch3: { mode: "AUTO", on: true },
    proteksi: false,
  },
  settings: {
    floatV: 13.6,
    kurasA: 0.5,
    protV: 11.9,
    waitSec: 10,
    windowStart: "07:30",
    windowEnd: "15:45",
    tarif: 1444.7,
    kapasitasAh: KAPASITAS_LABEL_AH,
    sumberIsi: "panel",
    demo: bacaDemo(),
    broker: "",
    topicPrefix: "lsh/a02-demo",
  },
  priority: ["ch1", "ch2", "ch3"],
  scenario: "normal",
  nextDecisionAt: 0,
  events: [],
  today: hariKosong(),
  notifikasi: [],
};
const listeners = new Set<() => void>();
function set(patch: Partial<SystemState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let transport: Transport | null = null;
let hentikanTransport: (() => void) | null = null;
let giliran = 0; // naik tiap ganti transport; hasil async dari transport lama diabaikan
let sesiAktif: { rumahId: string; uid: string; peran: Peran } | null = null;
let prevStatus: Status | null = null;
let tsSebelum = 0;
let mulaiPada = 0;
let logLokal: LogEvent[] = []; // dari MockTransport, atau "Alat online/offline" (tidak disimpan)
let logFirebase: LogEvent[] = []; // rumah/<id>/kejadian

/** Jam alat (WIB, desimal): jam simulasi bila ESP32 palsu mengirim `simulasi`, selain itu jam laptop. */
function jamAlatSekarang(now: number) {
  const sim = state.simulasi;
  return jamDesimalWIB(sim && now - sim.ts <= 20_000 ? sim.tsSim + (now - sim.ts) * sim.percepat : now);
}

/** Alasan perintah dari menu Simulasi Beban (SPEC 7.25); dipakai jelaskan() saat status kanal itu berubah (berlaku 10 detik). */
const tandaPerintah: Partial<Record<ChannelId, { alasan: string; sampai: number }>> = {};
export function tandaiPerintah(ch: ChannelId, alasan: string) {
  tandaPerintah[ch] = { alasan, sampai: Date.now() + 10_000 };
}

/** Jelaskan perubahan satu kanal dari status lama `a` ke status baru `b` (SPEC 4: siapa yang mengubah & kenapa). */
function jelaskan(id: ChannelId, a: ChannelState, b: ChannelState, s: Status, sebelum: Status, now: number): Perubahan {
  const dasar = { ts: now, langsung: true };
  if (a.mode === "MANUAL" && b.mode === "AUTO") return { ...dasar, jenis: "Kembali ke AUTO", oleh: "Pengguna" };
  if (s.proteksi && !b.on) return { ...dasar, jenis: b.mode === "AUTO" ? "AUTO OFF" : "MANUAL OFF", oleh: "Proteksi", alasan: "tegangan aki di bawah batas proteksi" };
  if (b.mode === "MANUAL") {
    const jenis = (b.want ?? b.on) ? "MANUAL ON" : "MANUAL OFF";
    if (sebelum.proteksi && !s.proteksi) return { ...dasar, jenis, oleh: "Proteksi", alasan: "proteksi selesai, kembali ke pilihan pengguna" };
    const tanda = tandaPerintah[id];
    delete tandaPerintah[id];
    if (tanda && tanda.sampai > now) return { ...dasar, jenis, oleh: "Simulasi", alasan: tanda.alasan };
    return { ...dasar, jenis, oleh: "Pengguna", alasan: "dari Kontrol Manual" };
  }
  const t = state.telemetry;
  if (b.on) return { ...dasar, jenis: "AUTO ON", oleh: "CSTC", alasan: t.limit ? "SCC membatasi, aki penuh" : "ada surplus panel" };
  const jam = jamAlatSekarang(now);
  const diJendela = jam >= keJamDesimal(state.settings.windowStart) && jam < keJamDesimal(state.settings.windowEnd);
  // Simulator DEMO (MockTransport) tidak memakai jendela operasi; firmware & ESP32 palsu memakainya (SPEC 4 aturan 2)
  if (!diJendela && state.sumber !== "demo") return { ...dasar, jenis: "AUTO OFF", oleh: "CSTC", alasan: "di luar jendela operasi" };
  return { ...dasar, jenis: "AUTO OFF", oleh: "CSTC", alasan: state.sumber === "demo" ? "aki terkuras" : "aki terkuras, dikunci 10 menit" };
}

let idNotif = 0;
const NOTIF_MS = 6000;
export function tutupNotifikasi(id: number) {
  set({ notifikasi: state.notifikasi.filter((n) => n.id !== id) });
}
function beriNotifikasi(n: Omit<Notifikasi, "id">) {
  const id = ++idNotif;
  set({ notifikasi: [...state.notifikasi, { ...n, id }].slice(-3) });
  setTimeout(() => tutupNotifikasi(id), NOTIF_MS);
}
const KATA: Partial<Record<LogEvent["event"], string>> = {
  "AUTO ON": "dinyalakan",
  "AUTO OFF": "dimatikan",
  "MANUAL ON": "MANUAL ON",
  "MANUAL OFF": "MANUAL OFF",
  "Kembali ke AUTO": "kembali ke AUTO",
};

/** Titik telemetri langsung untuk grafik realtime Beranda (sejak halaman dibuka, ±2 jam terakhir). */
export interface TitikLangsung {
  ts: number;
  beban: number | null;
  /** daya sumber terukur INA226 #2 (SPEC 7.29), null bila sensor tidak ada */
  sumberW: number | null;
  /** tegangan & arus aki INA226 (kartu Pengisian Aki, SPEC 7.27) */
  v: number;
  i: number;
}
const SIMPAN_LANGSUNG_MS = 2 * 3600_000;
let titikLangsung: TitikLangsung[] = [];
export const ambilTitikLangsung = () => titikLangsung;

/**
 * Rekaman telemetri ASLI selama halaman terbuka (SPEC 7.30) untuk Unduh CSV: tiap pesan ESP32 (±2 s) + status relai.
 * Maks 24 jam (43.200 baris); hilang bila halaman dimuat ulang.
 */
export interface BarisRekam {
  t: Telemetry;
  s: Status;
}
const REKAM_MAKS = 43_200;
let rekaman: BarisRekam[] = [];
export const ambilRekaman = () => rekaman;

const fmtWaktuCsv = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const kolom = (x: number | undefined, d: number) => (x === undefined || !Number.isFinite(x) ? "" : x.toFixed(d));
/**
 * CSV rekaman: hanya nilai terukur/dilaporkan alat, tanpa taksiran (pv_w taksiran & load_w tidak diekspor).
 * Pemisah koma, desimal titik (Excel Indonesia: Data → From Text/CSV, pilih desimal titik).
 */
export function csvRekaman(): string {
  const kepala = [
    "waktu_wib", "ts_ms", "aki_v", "aki_a", "aki_w", "soc_pct", "soc_kalibrasi", "ah_keluar",
    "ac_v", "ac_w", "ac_kwh", "ac_pf", "sumber_v", "sumber_a", "sumber_w",
    "limit", "kuras", "proteksi", "ch1", "ch1_mode", "ch2", "ch2_mode", "ch3", "ch3_mode", "sumber_data",
  ];
  const baris = rekaman.map(({ t, s }) => {
    const ukur = !!t.pv_ukur;
    return [
      fmtWaktuCsv.format(t.ts), t.ts, kolom(t.v, 3), kolom(t.i, 3), kolom(t.v * t.i, 2), kolom(t.soc, 1), t.soc_kal === undefined ? "" : t.soc_kal ? 1 : 0, kolom(t.ah_keluar, 3),
      kolom(t.ac_v, 1), kolom(t.ac_w, 1), kolom(t.ac_kwh, 3), kolom(t.ac_pf, 2), ukur ? kolom(t.pv_v, 2) : "", ukur ? kolom(t.pv_i, 3) : "", ukur ? kolom(t.pv_w, 1) : "",
      t.limit ? 1 : 0, t.kuras ? 1 : 0, s.proteksi ? 1 : 0,
      ...CHANNEL_IDS.flatMap((id) => [s[id].on ? 1 : 0, s[id].mode]),
      state.sumber,
    ].join(",");
  });
  return [kepala.join(","), ...baris].join("\n");
}

/**
 * Sesi pengisian aki (SPEC 7.27): mulai saat arus masuk > 0,3 A, selesai bila tidak mengisi > 60 detik.
 * Ah & Wh masuk dihitung dashboard dari telemetri selama halaman terbuka.
 */
export interface SesiIsi {
  mulai: number;
  akhir: number;
  ahMasuk: number;
  whMasuk: number;
  socAwal: number | null;
  aktif: boolean;
}
export const ARUS_ISI_A = 0.3;

/**
 * Hambatan dalam aki (SPEC 7.27, indikator SoH): saat relai berpindah, arus aki melompat sehingga R = −ΔV ÷ ΔI.
 * Diambil dari telemetri sebelum & sesudah perpindahan (≤ 6 detik), |ΔI| ≥ 0,5 A; tampil median 15 ukuran terakhir.
 */
let ukurR: { v: number; i: number; terima: number } | null = null;
let daftarR: number[] = [];
let terimaTerakhir = 0;
export function ambilHambatan() {
  if (!daftarR.length) return null;
  const urut = [...daftarR].sort((a, b) => a - b);
  return { mohm: urut[Math.floor(urut.length / 2)] * 1000, n: urut.length };
}
function ukurHambatan(t: Telemetry, now: number) {
  if (!ukurR) return;
  const awal = ukurR;
  if (now - awal.terima > 6000) return void (ukurR = null);
  const dI = t.i - awal.i;
  if (Math.abs(dI) < 0.5) return; // relai belum terbaca berpindah; tunggu telemetri berikutnya
  const r = -(t.v - awal.v) / dI;
  if (r > 0.001 && r < 0.5) daftarR = [...daftarR, r].slice(-15);
  ukurR = null;
}
let sesiIsi: SesiIsi | null = null;
export const ambilSesiIsi = () => sesiIsi;
function catatSesiIsi(t: Telemetry) {
  if (t.i > ARUS_ISI_A) {
    if (!sesiIsi?.aktif) sesiIsi = { mulai: t.ts, akhir: t.ts, ahMasuk: 0, whMasuk: 0, socAwal: t.soc ?? null, aktif: true };
    else {
      const dtJam = Math.min(Math.max(0, t.ts - sesiIsi.akhir), 10_000) / 3_600_000;
      sesiIsi = { ...sesiIsi, akhir: t.ts, ahMasuk: sesiIsi.ahMasuk + t.i * dtJam, whMasuk: sesiIsi.whMasuk + t.i * t.v * dtJam };
    }
  } else if (sesiIsi?.aktif && t.ts - sesiIsi.akhir > 60_000) sesiIsi = { ...sesiIsi, aktif: false };
}

function gabungLog() {
  set({ events: [...logLokal, ...logFirebase].sort((a, b) => b.ts - a.ts).slice(0, 200) });
}

const penanganan: Handlers = {
  onTelemetry(t) {
    // Grafik realtime Beranda (SPEC 7.23/7.28): simpan titik ±2 jam terakhir; daya aki (v × i, INA226) & beban (ac_w, PZEM)
    const akhir = titikLangsung[titikLangsung.length - 1];
    if (!akhir || t.ts > akhir.ts) {
      const terukur = t.ac_w !== undefined && Number.isFinite(t.ac_w);
      titikLangsung = titikLangsung
        .filter((x) => x.ts > t.ts - SIMPAN_LANGSUNG_MS)
        .concat({ ts: t.ts, beban: terukur ? t.ac_w! : null, sumberW: sumberTerukur(t), v: t.v, i: t.i });
      catatSesiIsi(t);
      rekaman.push({ t, s: state.status });
      if (rekaman.length > REKAM_MAKS + 1000) rekaman = rekaman.slice(-REKAM_MAKS);
      terimaTerakhir = Date.now();
      ukurHambatan(t, terimaTerakhir);
    }
    // Energi dialihkan = rating kanal yang dinyalakan CSTC (mode AUTO) × durasi (SPEC bagian 7.3)
    const td = state.today;
    const dt = tsSebelum ? clamp((t.ts - tsSebelum) / 1000, 0, 90) : 0;
    tsSebelum = t.ts;
    const runtimeSec = { ...td.runtimeSec };
    let divertedWh = td.divertedWh;
    CHANNEL_IDS.forEach((id) => {
      if (!state.status[id].on) return;
      runtimeSec[id] += dt;
      if (state.status[id].mode === "AUTO") divertedWh += (CHANNEL_META[id].watt * dt) / 3600;
    });
    set({ ready: true, telemetry: t, lastSeen: t.ts, today: { ...td, runtimeSec, divertedWh } });
  },
  onStatus(s) {
    if (prevStatus) {
      const sebelum = prevStatus;
      const now = Date.now();
      const lc = { ...state.today.lastChange };
      const pr = { ...state.today.perubahan };
      const baru: [ChannelId, Perubahan][] = [];
      CHANNEL_IDS.forEach((id) => {
        if (sebelum[id].on === s[id].on && sebelum[id].mode === s[id].mode) return;
        lc[id] = now;
        pr[id] = jelaskan(id, sebelum[id], s[id], s, sebelum, now);
        baru.push([id, pr[id]!]);
      });
      if (baru.length) state = { ...state, today: { ...state.today, lastChange: lc, perubahan: pr } };
      // Hambatan dalam: patokan = telemetri terakhir sebelum relai berpindah (bila masih segar, ≤ 3 detik)
      if (CHANNEL_IDS.some((id) => sebelum[id].on !== s[id].on) && now - terimaTerakhir <= 3000)
        ukurR = { v: state.telemetry.v, i: state.telemetry.i, terima: now };
      // Notifikasi proteksi aki dimatikan (permintaan Aisya 30 Okt 2026, SPEC 7.24): saat proteksi aktif/selesai tidak ada
      // notifikasi sama sekali; banner merah proteksi di Beranda tetap tampil
      if (s.proteksi === sebelum.proteksi)
        baru.filter(([, p]) => p.oleh !== "Proteksi").forEach(([id, p]) =>
          beriNotifikasi({
            judul: `${p.oleh}: ${CHANNEL_META[id].code} ${CHANNEL_META[id].name} ${KATA[p.jenis] ?? p.jenis}`,
            isi: p.alasan ?? "",
            nada: p.oleh === "Pengguna" ? "info" : s[id].on ? "ok" : "warn",
          }),
        );
    }
    prevStatus = s;
    set({ status: s });
  },
  onOnline(o) {
    if (o === state.online) return;
    // Data asli: catat putus/sambung di log (hanya di layar ini), kecuali saat baru membuka halaman.
    if (state.sumber !== "demo" && Date.now() - mulaiPada > 10_000) {
      logLokal = [{ ts: Date.now(), channel: "Sistem", event: o ? "Alat online" : "Alat offline", source: "Otomatis" as const }, ...logLokal];
      state = { ...state, online: o };
      gabungLog();
    } else set({ online: o });
  },
  onEvent(e) {
    logLokal = [e, ...logLokal].slice(0, 200);
    gabungLog();
  },
  onMeta(m) {
    state = { ...state, nextDecisionAt: m.nextDecisionAt };
  },
  onSimulasi(x) {
    set({ simulasi: x });
  },
};

function lepasTransport() {
  giliran++;
  hentikanTransport?.();
  hentikanTransport = null;
  transport = null;
}

async function pasangTransport() {
  lepasTransport();
  const ini = giliran;
  const lepas: (() => void)[] = [];
  hentikanTransport = () => lepas.forEach((f) => f());
  const demo = state.settings.demo;
  const now = Date.now();
  prevStatus = null;
  tsSebelum = 0;
  mulaiPada = now;
  logLokal = [];
  logFirebase = [];
  titikLangsung = [];
  sesiIsi = null;
  rekaman = [];
  ukurR = null;
  daftarR = [];
  set({ ready: false, online: demo, sumber: "demo", simulasi: null, scenario: "normal", events: [], notifikasi: [], nextDecisionAt: demo ? now + 10000 : 0, today: demo ? hariTiruan(now) : hariKosong() });

  let t: Transport = new MockTransport();
  const sesi = sesiAktif;
  if (!demo && db && sesi) {
    const database = db;
    let akun: AkunMqtt | null = null;
    if (sesi.peran !== "tamu") {
      try {
        akun = (await get(ref(database, `rumah/${sesi.rumahId}/rahasia/mqtt`))).val();
      } catch (e) {
        console.warn("Gagal membaca akun MQTT, memakai riwayat Firebase:", e);
      }
      if (ini !== giliran) return;
    }
    t = akun?.url ? new MqttTransport(akun) : new FirebaseTransport(database, sesi.rumahId);
    set({
      sumber: akun?.url ? "mqtt" : "firebase",
      settings: { ...state.settings, broker: akun?.url ?? "", topicPrefix: akun?.prefix ?? state.settings.topicPrefix },
    });
    lepas.push(
      dengarKejadian(database, sesi.rumahId, (log) => {
        logFirebase = log;
        const lastChange = { ...state.today.lastChange };
        const perubahan = { ...state.today.perubahan };
        CHANNEL_IDS.forEach((id) => {
          const l = log.find((x) => x.channel === CHANNEL_META[id].code);
          if (l && l.ts > lastChange[id]) lastChange[id] = l.ts;
          // Riwayat Firebase mengisi keterangan saat layar baru dibuka; perubahan langsung (punya alasan) tidak ditimpa
          const p = perubahan[id];
          if (l && (!p || (p.langsung ? l.ts > p.ts + 30_000 : l.ts > p.ts)))
            perubahan[id] = { ts: l.ts, jenis: l.event, oleh: l.source === "Otomatis" ? "CSTC" : "Pengguna" };
        });
        state = { ...state, today: { ...state.today, lastChange, perubahan } };
        gabungLog();
      }),
    );
    ringkasanHariIni(database, sesi.rumahId, getTampilkanUji())
      .then((r) => {
        if (ini !== giliran) return;
        const td = state.today;
        const runtimeSec = { ...td.runtimeSec };
        CHANNEL_IDS.forEach((id) => (runtimeSec[id] += r.runtimeSec[id]));
        set({ today: { ...td, runtimeSec, divertedWh: td.divertedWh + r.divertedWh } });
      })
      .catch((e) => console.warn("Gagal membaca ringkasan hari ini:", e.message));
  }
  transport = t;
  t.configure({ settings: state.settings, priority: state.priority });
  lepas.push(t.connect(penanganan));
  const id = setTimeout(() => !state.ready && set({ ready: true }), demo ? 1400 : 4000);
  lepas.push(() => clearTimeout(id));
}

/**
 * Dipanggil sekali setelah login (App.tsx). Mendengarkan pengaturan di Firebase dan memasang
 * sumber data. Mengembalikan fungsi untuk berhenti (saat keluar).
 */
export function mulaiData(sesi: { rumahId: string; uid: string; peran: Peran }) {
  sesiAktif = sesi;
  const lepas: (() => void)[] = [];
  if (db) {
    lepas.push(
      onValue(
        ref(db, `rumah/${sesi.rumahId}/pengaturan`),
        (snap) => {
          const p = snap.val() ?? {};
          const settings = pengaturanKeSettings(p, state.settings);
          const priority = prioritasValid(p.prioritas) ? p.prioritas : state.priority;
          set({ settings, priority });
          transport?.configure({ settings, priority });
        },
        (e) => console.warn("Gagal membaca pengaturan:", e.message),
      ),
    );
  }
  void pasangTransport();
  return () => {
    lepas.forEach((f) => f());
    lepasTransport();
    sesiAktif = null;
  };
}

/* ------------------------------- API publik ------------------------------- */
export function sendCommand(cmd: Command) {
  const sesi = sesiAktif;
  transport?.publish(cmd, (galat) => {
    if (galat) return console.warn("Perintah tidak terkirim:", galat.message);
    if (state.sumber !== "demo" && db && sesi)
      catatPerintah(db, sesi.rumahId, sesi.uid, cmd).catch((e) => console.warn("Gagal mencatat kejadian:", e.message));
  });
}
export function allToAuto() {
  CHANNEL_IDS.forEach((channel) => state.status[channel].mode !== "AUTO" && sendCommand({ channel, mode: "AUTO" }));
}
export function allToManual() {
  CHANNEL_IDS.forEach((channel) => state.status[channel].mode !== "MANUAL" && sendCommand({ channel, mode: "MANUAL", on: state.status[channel].on }));
}
/** Simpan ke Firebase (admin). Mengembalikan pesan galat, atau null kalau berhasil. */
export async function saveSettings(s: Settings): Promise<string | null> {
  const sesi = sesiAktif;
  if (db && sesi) {
    try {
      await simpanPengaturan(db, sesi.rumahId, s);
    } catch (e) {
      return `Gagal menyimpan ke Firebase: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  // Kapasitas aki & sumber pengisian (SPEC 7.27) disimpan terpisah: Rules lama menolak kunci baru, pengaturan lain tetap aman
  let galatAki: string | null = null;
  if (db && sesi && (s.kapasitasAh !== state.settings.kapasitasAh || s.sumberIsi !== state.settings.sumberIsi)) {
    try {
      await simpanPengaturanAki(db, sesi.rumahId, s);
    } catch {
      galatAki =
        "Pengaturan lain tersimpan, tetapi kapasitas aki & sumber pengisian ditolak Firebase. Perbarui Rules di Firebase Console dengan isi firebase/database.rules.json (SPEC 7.27). Untuk sementara nilainya hanya berlaku di layar ini.";
    }
  }
  const demoBerubah = s.demo !== state.settings.demo;
  set({ settings: { ...s, broker: state.settings.broker, topicPrefix: state.settings.topicPrefix } });
  transport?.configure({ settings: state.settings, priority: state.priority });
  transport?.kirimConfig?.({ settings: state.settings, priority: state.priority }); // ke ESP32 (MQTT config, SPEC 5.1)
  if (demoBerubah) {
    simpanDemo(s.demo);
    void pasangTransport();
  }
  return galatAki;
}
export function setPriority(priority: ChannelId[]) {
  set({ priority });
  transport?.configure({ settings: state.settings, priority });
  transport?.kirimConfig?.({ settings: state.settings, priority });
  if (db && sesiAktif) simpanPrioritas(db, sesiAktif.rumahId, priority).catch((e) => console.warn("Gagal menyimpan prioritas:", e.message));
}
/** Samakan SoC ESP32 dengan angka SoC di layar PZEM-015 (admin). Mengembalikan pesan galat, atau null. */
export function samakanSoc(persen: number): Promise<string | null> {
  return new Promise((selesai) => {
    if (!transport?.kirimSoc) return selesai("Tidak tersambung ke broker MQTT (tamu/Firebase tidak bisa mengirim).");
    transport.kirimSoc(persen, (galat) => selesai(galat ? `Gagal mengirim: ${galat.message}` : null));
  });
}
/** Skenario khusus hanya ada di Mode DEMO. */
export function setScenario(s: Scenario) {
  if (!transport?.setScenario) return;
  set({ scenario: s });
  transport.setScenario(s);
}
/** Keadaan sistem di luar React (dipakai mesin Simulasi Beban). */
export const ambilState = () => state;
export function useSystem(): SystemState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/* ------------------------- Turunan logika CSTC ------------------------- */
export function logicStep(t: Telemetry, s: Status): 1 | 2 | 3 | 4 {
  if (s.proteksi) return 4;
  if (t.limit) return 1;
  if (t.kuras) return 3;
  return 2;
}
/**
 * SoC aki untuk layar (SPEC 7.27): dari coulomb counting ESP32 bila ada (`soc`), selain itu taksiran kasar dari tegangan.
 * `kal` = firmware pernah mengkalibrasi 100% saat charger/SCC membatasi arus.
 */
export function socAki(t: Telemetry): { pct: number | null; sumber: "esp32" | "tegangan"; kal: boolean } {
  if (t.soc !== undefined && Number.isFinite(t.soc)) return { pct: Math.round(Math.min(100, Math.max(0, t.soc))), sumber: "esp32", kal: !!t.soc_kal };
  return { pct: teganganValid(t) ? batteryPct(t.v) : null, sumber: "tegangan", kal: false };
}
/**
 * Tegangan aki terbaca wajar? (SPEC 7.30) Aki 12 V tidak mungkin < 5 V; angka itu berarti pin VBS INA226 tidak mendapat
 * tegangan (fuse F5 / kabel W12b), bukan aki kosong. Arus tetap terbaca karena lewat pin IN+/IN−.
 */
export const TEGANGAN_SENSOR_MIN_V = 5;
export const teganganValid = (t: Telemetry) => t.v_ok !== false && t.v >= TEGANGAN_SENSOR_MIN_V;
/** Arah arus aki dengan pita mati ±0,1 A (derau/offset INA226): "isi" | "suplai" | "diam". */
export const arahArus = (i: number) => (i > 0.1 ? "isi" : i < -0.1 ? "suplai" : "diam");
/** Daya sumber (SCC/charger) TERUKUR INA226 #2, atau null bila hanya taksiran (SPEC 7.29). */
export const sumberTerukur = (t: Telemetry) => (t.pv_ukur && Number.isFinite(t.pv_w) ? t.pv_w : null);
/** SoH (%) = kapasitas terukur ÷ kapasitas label. */
export const sohAki = (kapasitasAh: number) => Math.round((kapasitasAh / KAPASITAS_LABEL_AH) * 100);

/**
 * Perkiraan SoC aki VRLA 12 V dari tegangan, SAMA dengan tabel firmware `socDariTegangan()` (SPEC 7.31: kembali mengikuti
 * firmware, bukan rumus PZEM-015). Hanya dipakai bila firmware belum mengirim `soc` (coulomb counting).
 */
const TABEL_SOC_V: [number, number][] = [[11.8, 0], [12.0, 10], [12.2, 25], [12.4, 45], [12.6, 65], [12.8, 85], [13.2, 93], [13.6, 100]];
export function batteryPct(v: number) {
  const pts = TABEL_SOC_V;
  if (v <= pts[0][0]) return 0;
  for (let k = 1; k < pts.length; k++) {
    if (v <= pts[k][0]) {
      const [x0, y0] = pts[k - 1];
      const [x1, y1] = pts[k];
      return Math.round(y0 + ((v - x0) / (x1 - x0)) * (y1 - y0));
    }
  }
  return 100;
}

/* --------------------------- Format & utilitas --------------------------- */
export const fmt = (n: number, d = 1) => n.toFixed(d).replace(".", ",");

/** Daya beban AC: total dari PZEM-004T (`ac_w`) dan bagian tiap kanal (SPEC 7.19). */
export interface DayaBeban {
  total: number;
  perKanal: Record<ChannelId, number>;
  /** "pzem" = terukur; "rating" = firmware belum mengirim ac_w, ditaksir dari rating kanal yang menyala */
  sumber: "pzem" | "rating";
  /** true bila lebih dari satu kanal menyala: PZEM hanya punya satu CT, jadi bagian per kanal dibagi menurut rating */
  dibagi: boolean;
}
/** Teks daya untuk layar: hanya angka terukur PZEM; tanpa PZEM → "—" (bukan angka rating), SPEC 7.22. */
export const teksDaya = (d: DayaBeban, w: number, desimal = 1) => (d.sumber === "pzem" ? fmt(w, desimal) : "—");
export function dayaBeban(t: Telemetry, s: Status): DayaBeban {
  const nyala = CHANNEL_IDS.filter((k) => s[k].on);
  const rating = nyala.reduce((a, k) => a + CHANNEL_META[k].watt, 0);
  const terukur = t.ac_w !== undefined && Number.isFinite(t.ac_w);
  const total = terukur ? Math.max(0, t.ac_w!) : rating;
  const perKanal = Object.fromEntries(CHANNEL_IDS.map((k) => [k, s[k].on && rating > 0 ? (total * CHANNEL_META[k].watt) / rating : 0])) as Record<ChannelId, number>;
  return { total, perKanal, sumber: terukur ? "pzem" : "rating", dibagi: terukur && nyala.length > 1 };
}
export const fmtInt = (n: number) => Math.round(n).toLocaleString("id-ID");
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const p2 = (n: number) => String(n).padStart(2, "0");
// Semua format jam & tanggal memakai WIB (jam.ts), bukan zona waktu perangkat.
export const fmtClock = (ts: number) => {
  const b = bagianWIB(ts);
  return `${p2(b.jam)}:${p2(b.menit)}`;
};
export const fmtClockDetik = (ts: number) => `${fmtClock(ts)}:${p2(bagianWIB(ts).detik)}`;
export const fmtDateTime = (ts: number) => {
  const b = bagianWIB(ts);
  return `${b.tanggal} ${BULAN[b.bulan - 1]} ${b.tahun} ${fmtClock(ts)}`;
};
export const fmtDate = (ts: number) => {
  const b = bagianWIB(ts);
  return `${b.tanggal} ${BULAN[b.bulan - 1]}`;
};
export const fmtHour = (h: number) => {
  const m = Math.round(h * 60);
  return `${p2(Math.floor(m / 60))}.${p2(m % 60)}`;
};
/** "3 dtk lalu", "5 mnt lalu", "2 jam lalu" */
export const fmtUmur = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} dtk lalu` : s < 3600 ? `${Math.floor(s / 60)} mnt lalu` : `${Math.floor(s / 3600)} jam lalu`;
};
export const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  return `${Math.floor(m / 60)} j ${p2(m % 60)} m`;
};

/* ------------------------ Data tiruan: grafik hari ini ------------------------ */
export interface DayPoint {
  label: string;
  hour: number;
  /** daya aki (W): + mengisi, − menyuplai beban (SPEC 7.28) */
  aki: number;
  konsumsi: number;
  /** daya sumber INA226 #2 tiruan (SPEC 7.29) */
  sumberW: number;
}
export function buildDayCurve(): DayPoint[] {
  const out: DayPoint[] = [];
  for (let h = 6; h <= 22; h += 0.5) {
    const x = (h - 6) / 12.5;
    const pv = h <= 18.5 ? 48 * Math.pow(Math.sin(Math.PI * x), 1.25) : 0;
    const wobble = 1 + 0.05 * Math.sin(h * 5.3);
    const load = h < 9 ? 6 : h < 10 ? 25 : h < 11 ? 35 : h < 15.5 ? 50 : h < 16 ? 25 : h < 20 ? 14 : 10;
    out.push({ label: fmtHour(h), hour: h, aki: Math.round((pv * wobble - load / 0.9) * 10) / 10, konsumsi: load, sumberW: Math.round(pv * wobble * 10) / 10 });
  }
  return out;
}
export const DAY_CURVE = buildDayCurve();

/* ------------------------- Data tiruan: riwayat data ------------------------- */
export type RangeKey = "today" | "7" | "30" | "custom";
export interface HistorySample {
  t: number;
  v: number | null; // null = tidak ada data (alat mati) → grafik bolong
  i: number | null;
}
export type Segments = Record<ChannelId, [number, number][]>;
export interface History {
  days: number;
  startTs?: number; // data asli: pukul 00.00 WIB hari pertama (x = hari sejak startTs)
  domain: [number, number];
  samples: HistorySample[];
  segments: Segments;
  bars: { label: string; ch1: number; ch2: number; ch3: number }[];
  logs: LogEvent[];
}
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function buildHistory(days: number, nowTs = Date.now()): History {
  const r = rng(days * 97 + 13);
  const DAY = 86400000;
  const samples: HistorySample[] = [];
  const segments: Segments = { ch1: [], ch2: [], ch3: [] };
  const logs: LogEvent[] = [];
  const single = days === 1;
  const domain: [number, number] = single ? [6, 22] : [0, days];

  const stamp = (d: number, hour: number) => {
    const base = new Date(nowTs - (days - 1 - d) * DAY);
    base.setHours(0, 0, 0, 0);
    return base.getTime() + hour * 3600000;
  };

  if (single) {
    for (let h = 6; h <= 22; h += 0.25) {
      const v = h < 11 ? 12.5 + (h - 6) * 0.22 : h < 16 ? 13.58 : 13.58 - (h - 16) * 0.28;
      const i = h < 11 ? 2.7 - (h - 6) * 0.5 : h < 16 ? 0.08 : -0.5 - (h - 16) * 0.2;
      samples.push({ t: h, v: clamp(v + (r() - 0.5) * 0.06, 11.9, 14.4), i: clamp(i + (r() - 0.5) * 0.3, -3, 3) });
    }
  } else {
    for (let t = 0; t <= days + 1e-9; t += 0.125) {
      const ph = (t % 1) * 2 * Math.PI;
      const v = 13.0 - 0.55 * Math.cos(ph - 0.6) + (r() - 0.5) * 0.12;
      const i = -1.4 * Math.cos(ph - 0.9) + (r() - 0.5) * 0.4;
      samples.push({ t, v: clamp(v, 11.9, 14.4), i: clamp(i, -3, 3) });
    }
  }

  const bars: History["bars"] = [];
  const barDays = days === 1 ? 7 : days;
  for (let d = 0; d < barDays; d++) {
    const ds = new Date(nowTs - (barDays - 1 - d) * DAY);
    bars.push({
      label: barDays > 14 ? String(ds.getDate()) : fmtDate(ds.getTime()),
      ch1: Math.round(130 + r() * 50),
      ch2: Math.round(55 + r() * 60),
      ch3: Math.round(25 + r() * 30),
    });
  }

  for (let d = 0; d < days; d++) {
    const j = () => (r() - 0.5) * 0.4;
    const s1 = 9 + 0.05 + j() * 0.5;
    const e1 = 15.5 - 0.05 + j() * 0.3;
    const a2 = 10.2 + j();
    const b2 = 13.1 + j();
    const a3 = 11 + j();
    const e3 = 15.3 + j() * 0.3;
    const off3 = 12.4 + j();
    const on3 = off3 + 0.4;
    const seg: Record<ChannelId, [number, number][]> = {
      ch1: [[s1, e1]],
      ch2: [[a2, b2], [b2 + 0.5, b2 + 1.7]],
      ch3: [[a3, off3], [on3, e3]],
    };
    CHANNEL_IDS.forEach((id) =>
      seg[id].forEach(([a, b]) => {
        const dayBase = single ? 0 : d;
        segments[id].push(single ? [a, b] : [dayBase + a / 24, dayBase + b / 24]);
        logs.push({ ts: stamp(d, a), channel: CHANNEL_META[id].code, event: "AUTO ON", source: "Otomatis" });
        logs.push({ ts: stamp(d, b), channel: CHANNEL_META[id].code, event: "AUTO OFF", source: "Otomatis" });
      }),
    );
    if (r() < 0.3) {
      const ch: ChannelId = CHANNEL_IDS[Math.floor(r() * 3)];
      logs.push({ ts: stamp(d, 17.2 + r()), channel: CHANNEL_META[ch].code, event: "MANUAL ON", source: "Pengguna" });
      logs.push({ ts: stamp(d, 18.4 + r()), channel: CHANNEL_META[ch].code, event: "MANUAL OFF", source: "Pengguna" });
    }
    if (r() < 0.15) logs.push({ ts: stamp(d, 19.1 + r()), channel: "Sistem", event: "Proteksi aktif", source: "Otomatis" });
    if (r() < 0.12) logs.push({ ts: stamp(d, 7.3 + r()), channel: "Sistem", event: "Alat offline", source: "Otomatis" });
  }
  return { days, domain, samples, segments, bars, logs: logs.filter((l) => l.ts <= nowTs).sort((a, b) => b.ts - a.ts) };
}

/* ---------------------- Data tiruan: Simulator Digital Twin ---------------------- */
export interface TwinRow {
  t: number; // jam desimal
  pv: number;
  soc: number;
}
export function parseTwinCsv(text: string): TwinRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 3) throw new Error("File terlalu pendek");
  const sep = lines[0].includes(";") ? ";" : ",";
  const head = lines[0].split(sep).map((x) => x.trim().toLowerCase());
  const find = (re: RegExp, fb: number) => {
    const k = head.findIndex((x) => re.test(x));
    return k >= 0 ? k : fb;
  };
  const ti = find(/time|waktu|jam|date|tanggal/, 0);
  const pi = find(/pv|panel|solar|daya|power/, 1);
  const si = find(/soc|kapasitas|battery|baterai/, 2);
  const rows: TwinRow[] = [];
  for (const line of lines.slice(1)) {
    const c = line.split(sep);
    const tm = c[ti]?.match(/(\d{1,2}):(\d{2})/);
    const pv = parseFloat((c[pi] ?? "").replace(",", "."));
    const soc = parseFloat((c[si] ?? "").replace(",", "."));
    if (!tm || Number.isNaN(pv)) continue;
    rows.push({ t: +tm[1] + +tm[2] / 60, pv: clamp(pv, 0, 50), soc: Number.isNaN(soc) ? NaN : clamp(soc, 0, 100) });
  }
  if (rows.length < 3) throw new Error("Kolom waktu / daya panel tidak terbaca");
  let s = 60;
  rows.forEach((row, k) => {
    if (Number.isNaN(row.soc)) {
      s = clamp(s + (row.pv - 9) * 0.01 * ((rows[k + 1]?.t ?? row.t + 0.1) - row.t) * 6, 0, 100);
      row.soc = Math.round(s * 10) / 10;
    } else s = row.soc;
  });
  return rows;
}
export interface TwinResult {
  on: Record<ChannelId, boolean>[];
  loadW: number[];
  wastedBefore: number[]; // kumulatif Wh
  wastedAfter: number[];
}
