/**
 * dataService.ts — satu-satunya modul sumber data.
 * Semua data tiruan ada di sini. Untuk beralih ke MQTT over WebSocket (mqtt.js),
 * cukup buat class baru yang mengimplementasikan `Transport` lalu ganti `new MockTransport()`.
 *   - subscribe  `${prefix}/telemetri`, `${prefix}/status`, `${prefix}/online`
 *   - publish    `${prefix}/perintah`  (payload = Command)
 */
import { useSyncExternalStore } from "react";

/* ------------------------------ Tipe data ------------------------------ */
export type ChannelId = "ch1" | "ch2" | "ch3";
export const CHANNEL_IDS: ChannelId[] = ["ch1", "ch2", "ch3"];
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
  demo: boolean;
  broker: string;
  topicPrefix: string;
}
export interface LogEvent {
  ts: number;
  channel: string;
  event: "AUTO ON" | "AUTO OFF" | "MANUAL ON" | "MANUAL OFF" | "Kembali ke AUTO" | "Proteksi aktif" | "Proteksi selesai" | "Alat offline" | "Alat online";
  source: "Otomatis" | "Pengguna";
}
export type Scenario = "normal" | "proteksi" | "offline";

export interface Handlers {
  onTelemetry(t: Telemetry): void;
  onStatus(s: Status): void;
  onOnline(o: boolean): void;
  onEvent(e: LogEvent): void;
  onMeta(m: { nextDecisionAt: number }): void;
}
export interface Transport {
  connect(h: Handlers): () => void;
  publish(cmd: Command): void;
  configure(p: { settings: Settings; priority: ChannelId[] }): void;
  setScenario?(s: Scenario): void;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/* ------------------------- Perangkat tiruan (mock) ------------------------- */
class MockTransport implements Transport {
  private h!: Handlers;
  private timer: ReturnType<typeof setInterval> | undefined;
  private n = 0;
  private v = 13.2;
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
    setTimeout(() => this.tick(), 600);
    return () => clearInterval(this.timer);
  }

  configure(p: { settings: Settings; priority: ChannelId[] }) {
    this.settings = p.settings;
    this.priority = p.priority;
    this.nextAt = Date.now() + p.settings.waitSec * 1000;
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
      this.nextAt = Date.now() + s.waitSec * 1000;
    }

    this.h.onMeta({ nextDecisionAt: this.nextAt });
    this.h.onStatus(structuredClone(this.status));
    this.h.onTelemetry({
      v: this.v,
      i,
      p: this.v * i,
      pv_w: pv,
      load_w: this.loadW(),
      limit,
      kuras,
      ts: Date.now(),
    });
    this.h.onOnline(true);
  }
}

/* ------------------------------- Store ------------------------------- */
export interface SystemState {
  ready: boolean;
  online: boolean;
  lastSeen: number;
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
  };
}

const now0 = Date.now();
let state: SystemState = {
  ready: false,
  online: true,
  lastSeen: now0,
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
    windowStart: "09:00",
    windowEnd: "15:30",
    tarif: 1444.7,
    demo: true,
    broker: "wss://broker.emqx.io:8084/mqtt",
    topicPrefix: "lsh/a02-demo",
  },
  priority: ["ch1", "ch2", "ch3"],
  scenario: "normal",
  nextDecisionAt: now0 + 10000,
  events: [],
  today: {
    divertedWh: 128.4,
    runtimeSec: { ch1: 3 * 3600 + 20 * 60, ch2: 1 * 3600 + 45 * 60, ch3: 2 * 3600 + 5 * 60 },
    lastChange: { ch1: now0 - 42 * 60000, ch2: now0 - 9 * 60000, ch3: now0 - 27 * 60000 },
  },
};
const listeners = new Set<() => void>();
function set(patch: Partial<SystemState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const transport: Transport = new MockTransport();
let prevStatus: Status | null = null;
transport.configure({ settings: state.settings, priority: state.priority });
transport.connect({
  onTelemetry(t) {
    const td = state.today;
    const runtimeSec = { ...td.runtimeSec };
    CHANNEL_IDS.forEach((id) => {
      if (state.status[id].on) runtimeSec[id] += 2;
    });
    set({
      ready: true,
      telemetry: t,
      lastSeen: t.ts,
      today: { ...td, runtimeSec, divertedWh: td.divertedWh + (t.limit ? (t.load_w * 2) / 3600 : 0) },
    });
  },
  onStatus(s) {
    if (prevStatus) {
      const lc = { ...state.today.lastChange };
      let changed = false;
      CHANNEL_IDS.forEach((id) => {
        if (prevStatus![id].on !== s[id].on || prevStatus![id].mode !== s[id].mode) {
          lc[id] = Date.now();
          changed = true;
        }
      });
      if (changed) state = { ...state, today: { ...state.today, lastChange: lc } };
    }
    prevStatus = s;
    set({ status: s });
  },
  onOnline(o) {
    if (o !== state.online) set({ online: o });
  },
  onEvent(e) {
    set({ events: [e, ...state.events].slice(0, 200) });
  },
  onMeta(m) {
    state = { ...state, nextDecisionAt: m.nextDecisionAt };
  },
});
setTimeout(() => !state.ready && set({ ready: true }), 1400);

/* ------------------------------- API publik ------------------------------- */
export function sendCommand(cmd: Command) {
  transport.publish(cmd);
}
export function allToAuto() {
  CHANNEL_IDS.forEach((channel) => transport.publish({ channel, mode: "AUTO" }));
}
export function allToManual() {
  CHANNEL_IDS.forEach((channel) => transport.publish({ channel, mode: "MANUAL", on: state.status[channel].on }));
}
export function saveSettings(s: Settings) {
  const demoChanged = s.demo !== state.settings.demo;
  set({ settings: s });
  transport.configure({ settings: s, priority: state.priority });
  if (demoChanged) setScenario(s.demo ? "normal" : "offline");
}
export function setPriority(priority: ChannelId[]) {
  set({ priority });
  transport.configure({ settings: state.settings, priority });
}
export function setScenario(s: Scenario) {
  set({ scenario: s });
  transport.setScenario?.(s);
}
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
export function batteryPct(v: number) {
  // perkiraan kasar SoC aki timbal 12 V dari tegangan
  const pts: [number, number][] = [[11.8, 0], [12.0, 10], [12.2, 25], [12.4, 45], [12.6, 65], [12.8, 85], [13.2, 93], [13.6, 100]];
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
export const fmtInt = (n: number) => Math.round(n).toLocaleString("id-ID");
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const p2 = (n: number) => String(n).padStart(2, "0");
export const fmtClock = (ts: number) => {
  const d = new Date(ts);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
export const fmtDateTime = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()} ${fmtClock(ts)}`;
};
export const fmtDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${BULAN[d.getMonth()]}`;
};
export const fmtHour = (h: number) => `${p2(Math.floor(h))}.${p2(Math.round((h % 1) * 60))}`;
export const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  return `${Math.floor(m / 60)} j ${p2(m % 60)} m`;
};

/* ------------------------ Data tiruan: grafik hari ini ------------------------ */
export interface DayPoint {
  label: string;
  hour: number;
  produksi: number;
  konsumsi: number;
}
export function buildDayCurve(): DayPoint[] {
  const out: DayPoint[] = [];
  for (let h = 6; h <= 22; h += 0.5) {
    const x = (h - 6) / 12.5;
    const pv = h <= 18.5 ? 48 * Math.pow(Math.sin(Math.PI * x), 1.25) : 0;
    const wobble = 1 + 0.05 * Math.sin(h * 5.3);
    const load = h < 9 ? 6 : h < 10 ? 25 : h < 11 ? 35 : h < 15.5 ? 50 : h < 16 ? 25 : h < 20 ? 14 : 10;
    out.push({ label: fmtHour(h), hour: h, produksi: Math.round(pv * wobble * 10) / 10, konsumsi: load });
  }
  return out;
}
export const DAY_CURVE = buildDayCurve();
export const WINDOW_START_LABEL = "09.00";
export const WINDOW_END_LABEL = "15.30";

/* ------------------------- Data tiruan: riwayat data ------------------------- */
export type RangeKey = "today" | "7" | "30" | "custom";
export interface HistorySample {
  t: number;
  v: number;
  i: number;
}
export type Segments = Record<ChannelId, [number, number][]>;
export interface History {
  days: number;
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
export function sampleTwinData(): TwinRow[] {
  const rows: TwinRow[] = [];
  const r = rng(7);
  let soc = 62;
  for (let h = 6; h <= 18; h += 1 / 6) {
    const x = (h - 6) / 12;
    const cloud = h > 12.6 && h < 13.2 ? 0.55 : 1;
    const pv = Math.max(0, 50 * Math.pow(Math.sin(Math.PI * x), 1.3) * cloud + (r() - 0.5) * 2);
    soc = clamp(soc + (pv - 9) * 0.0105, 0, 100);
    rows.push({ t: Math.round(h * 100) / 100, pv: Math.round(pv * 10) / 10, soc: Math.round(soc * 10) / 10 });
  }
  return rows;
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
export function runTwin(rows: TwinRow[], priority: ChannelId[]): TwinResult {
  const on: Record<ChannelId, boolean>[] = [];
  const loadW: number[] = [];
  const wb: number[] = [];
  const wa: number[] = [];
  let cb = 0;
  let ca = 0;
  const cur: Record<ChannelId, boolean> = { ch1: false, ch2: false, ch3: false };
  rows.forEach((row, k) => {
    const dt = k > 0 ? row.t - rows[k - 1].t : 0;
    const limiting = row.soc >= 97 && row.pv > 12;
    const load = () => CHANNEL_IDS.reduce((a, id) => a + (cur[id] ? CHANNEL_META[id].watt : 0), 0);
    if (row.soc < 40 || row.pv < 12) priority.forEach((id) => (cur[id] = false));
    else if (limiting) {
      const off = priority.find((id) => !cur[id]);
      if (off && row.pv - 6 - load() >= CHANNEL_META[off].watt - 8) cur[off] = true;
    } else if (row.pv - 6 < load()) {
      const last = [...priority].reverse().find((id) => cur[id]);
      if (last) cur[last] = false;
    }
    on.push({ ...cur });
    loadW.push(load());
    if (limiting) {
      cb += Math.max(0, row.pv - 6) * dt;
      ca += Math.max(0, row.pv - 6 - load()) * dt;
    }
    wb.push(cb);
    wa.push(ca);
  });
  return { on, loadW, wastedBefore: wb, wastedAfter: wa };
}
