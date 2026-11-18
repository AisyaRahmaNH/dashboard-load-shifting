/**
 * sumberAsli.ts — data asli (bukan tiruan): MQTT EMQX untuk realtime, Firebase untuk yang tersimpan.
 * Bentuk data mengikuti SPEC.md bagian 5.1 (topik MQTT) dan 5.2 (Firebase). Ubah SPEC dulu, baru file ini.
 */
import mqtt, { type MqttClient } from "mqtt";
import { get, limitToLast, onValue, orderByKey, push, query, ref, serverTimestamp, update, type Database } from "firebase/database";
import { dataPalsu } from "./dataUji";
import { catatLatensi, resetLatensi } from "./latensi";
import {
  CHANNEL_IDS,
  CHANNEL_META,
  type ChannelId,
  type ChannelState,
  type Command,
  type Handlers,
  type LogEvent,
  type Settings,
  type Status,
  type Telemetry,
  type Transport,
} from "./dataService";

/** Isi rumah/<id>/rahasia/mqtt (hanya admin & anggota yang bisa membaca). */
export interface AkunMqtt {
  url: string;
  username: string;
  password: string;
  prefix: string;
}

/** Tanggal WIB "YYYY-MM-DD", sama dengan kunci telemetri/<tanggal> yang ditulis ESP32. */
export const tanggalWIB = (ts = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(ts);

const STATUS_KOSONG: Status = {
  ch1: { mode: "AUTO", on: false },
  ch2: { mode: "AUTO", on: false },
  ch3: { mode: "AUTO", on: false },
  proteksi: false,
};

/**
 * ESP32 hanya mengukur aki (INA226), jadi daya beban & panel ditaksir (SPEC bagian 9):
 * beban = rating kanal yang menyala, panel = daya aki + beban.
 */
function lengkapi(t: Omit<Telemetry, "pv_w" | "load_w"> & { pv_w?: number; load_w?: number }, s: Status): Telemetry {
  // Firmware baru mengirim pv_w & load_w sendiri (dari PZEM-004T, SPEC 5.1); bila tidak ada, ditaksir di sini.
  const load_w = t.load_w ?? CHANNEL_IDS.reduce((a, k) => a + (s[k].on ? CHANNEL_META[k].watt : 0), 0);
  return { ...t, load_w, pv_w: t.pv_w ?? Math.max(0, t.p + load_w) };
}
const angkaAtau = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : undefined);
/** `ts` resmi dalam milidetik; firmware yang mengirim detik tetap diterima (SPEC 5.1). */
const keMs = (ts: unknown) => {
  const n = Number(ts);
  return !Number.isFinite(n) || n <= 0 ? Date.now() : n < 1e12 ? n * 1000 : n;
};

function bacaStatus(x: unknown): Status | null {
  const o = x as Record<string, { mode?: string; on?: unknown; want?: unknown }> & { proteksi?: unknown; protSebab?: unknown; protV?: unknown; pulihV?: unknown; pulihSoc?: unknown; soc?: unknown };
  if (!o || CHANNEL_IDS.some((k) => typeof o[k]?.on !== "boolean")) return null;
  const kanal = (k: ChannelId): ChannelState => {
    const on = o[k].on as boolean;
    if (o[k].mode !== "MANUAL") return { mode: "AUTO", on };
    // want dari firmware (SPEC 5.1); firmware lama tanpa want → anggap sama dengan relai
    return { mode: "MANUAL", on, want: typeof o[k].want === "boolean" ? o[k].want : on };
  };
  const angka = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const protInfo: Status["protInfo"] =
    o.proteksi === true && typeof o.protSebab === "string"
      ? { sebab: o.protSebab === "V" || o.protSebab === "SOC" ? o.protSebab : "", protV: angka(o.protV), pulihV: angka(o.pulihV), pulihSoc: angka(o.pulihSoc), soc: angka(o.soc) }
      : undefined;
  return { ch1: kanal("ch1"), ch2: kanal("ch2"), ch3: kanal("ch3"), proteksi: o.proteksi === true, ...(protInfo ? { protInfo } : {}) };
}

/* ------------------------- MQTT (admin & anggota) ------------------------- */
export class MqttTransport implements Transport {
  private c: MqttClient | null = null;
  private status: Status | null = null;
  private alatOnline = false;
  private terakhir = 0; // jam laptop saat telemetri terakhir diterima

  constructor(private akun: AkunMqtt) {}

  private T = (x: string) => `${this.akun.prefix}/${x}`;

  connect(h: Handlers) {
    const c = (this.c = mqtt.connect(this.akun.url, {
      username: this.akun.username,
      password: this.akun.password,
      clientId: `web-${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: 5000,
      connectTimeout: 15000,
    }));
    // "Online" = browser tersambung ke broker, ESP32 bilang online, dan telemetri masih segar (< 20 s).
    const lapor = () => h.onOnline(c.connected && this.alatOnline && Date.now() - this.terakhir < 20_000);

    c.on("connect", () => c.subscribe([this.T("telemetri"), this.T("status"), this.T("online"), this.T("simulasi")], { qos: 1 }));
    c.on("close", lapor);
    c.on("error", (e) => console.warn("MQTT galat:", e.message));
    c.on("message", (topic, buf) => {
      const isi = buf.toString();
      try {
        if (topic === this.T("online")) this.alatOnline = isi === "1" || isi === "online";
        else if (topic === this.T("simulasi")) {
          // Khusus ESP32 palsu; payload kosong = simulasi berhenti
          const o = isi ? JSON.parse(isi) : null;
          h.onSimulasi?.(
            o && Number.isFinite(Number(o.ts_sim))
              ? { tsSim: Number(o.ts_sim), percepat: Number(o.percepat) || 1, sumber: String(o.sumber ?? ""), ts: Number(o.ts) || Date.now() }
              : null,
          );
        }
        else if (topic === this.T("status")) {
          const s = bacaStatus(JSON.parse(isi));
          if (s) {
            this.status = s;
            h.onStatus(s);
          }
        } else if (topic === this.T("telemetri")) {
          const t = JSON.parse(isi);
          if (typeof t.v !== "number" || typeof t.i !== "number") return;
          this.terakhir = Date.now();
          // SPEC 7.93: latensi sensor → dashboard, hanya ESP32 asli
          if (t.palsu !== true) catatLatensi(keMs(t.ts));
          const p = typeof t.p === "number" ? t.p : t.v * t.i;
          h.onTelemetry(
            lengkapi(
              {
                v: t.v,
                i: t.i,
                p,
                limit: !!t.limit,
                kuras: !!t.kuras,
                ts: keMs(t.ts),
                pv_w: angkaAtau(t.pv_w),
                load_w: angkaAtau(t.load_w),
                ac_v: angkaAtau(t.ac_v),
                ac_w: angkaAtau(t.ac_w),
                ac_kwh: angkaAtau(t.ac_kwh),
                ac_pf: angkaAtau(t.ac_pf),
                pv_v: angkaAtau(t.pv_v),
                pv_i: angkaAtau(t.pv_i),
                pv_ukur: t.pv_ukur === true && angkaAtau(t.pv_w) !== undefined ? true : undefined,
                palsu: t.palsu === true ? true : undefined,
                uji: t.uji === true ? true : undefined,
                dasar: t.dasar === "soc" || t.dasar === "tegangan" ? t.dasar : undefined,
                v_ok: typeof t.v_ok === "boolean" ? t.v_ok : undefined,
                soc: angkaAtau(t.soc),
                soc_kal: typeof t.soc_kal === "boolean" ? t.soc_kal : undefined,
                ah_keluar: angkaAtau(t.ah_keluar),
              },
              this.status ?? STATUS_KOSONG,
            ),
          );
        }
      } catch {
        console.warn(`Pesan ${topic} bukan JSON yang valid:`, isi);
      }
      lapor();
    });
    const id = setInterval(lapor, 5000);
    resetLatensi();
    return () => {
      clearInterval(id);
      c.end(true);
      this.c = null;
      resetLatensi();
    };
  }

  publish(cmd: Command, selesai?: (galat?: Error) => void) {
    if (!this.c?.connected) return selesai?.(new Error("Belum tersambung ke broker MQTT"));
    const isi = cmd.mode === "AUTO" ? { mode: "AUTO" } : { mode: "MANUAL", on: cmd.on };
    this.c.publish(this.T(`cmd/${cmd.channel}`), JSON.stringify(isi), { qos: 1 }, (e) => selesai?.(e ?? undefined));
  }

  /** SPEC 7.64: tidak ada lagi tebakan "keputusan berikutnya" di dashboard; keputusan sepenuhnya di firmware */
  configure() {}

  kirimSoc(persen: number, selesai?: (galat?: Error) => void) {
    if (!this.c?.connected) return selesai?.(new Error("belum tersambung ke broker"));
    this.c.publish(this.T("cmd/soc"), JSON.stringify({ soc: Math.round(persen) }), { qos: 1 }, (e) => selesai?.(e ?? undefined));
  }

}

/* ------------------------- Firebase (tamu, lihat saja) ------------------------- */
export interface BarisRiwayat {
  v: number;
  i: number;
  p: number;
  limit?: boolean;
  kuras?: boolean;
  proteksi?: boolean;
  ch1?: boolean;
  ch2?: boolean;
  ch3?: boolean;
  m1?: string;
  m2?: string;
  m3?: string;
  soc?: number;
  /** daya sumber rata-rata INA226 #2 (SPEC 7.29); hanya dipakai bila pv_ukur */
  pv_w?: number;
  pv_ukur?: boolean;
  /** daya AC PZEM-004T rata-rata 1 menit (W), SPEC 7.33/7.74 */
  ac_w?: number;
  /** porsi waktu ON tiap kanal dalam menit itu (0–1; 0,5 = 30 detik), firmware 14 Nov 2026 (SPEC 7.92) */
  on1?: number;
  on2?: number;
  on3?: number;
  /** jumlah sampel PZEM valid dalam menit itu (±30 bila PZEM terbaca terus) */
  ac_n?: number;
  palsu?: boolean;
}

export function dariBaris(detik: string, b: BarisRiwayat) {
  const kanal = (on?: boolean, m?: string): ChannelState => (m === "MANUAL" ? { mode: "MANUAL", on: !!on, want: !!on } : { mode: "AUTO", on: !!on });
  const status: Status = { ch1: kanal(b.ch1, b.m1), ch2: kanal(b.ch2, b.m2), ch3: kanal(b.ch3, b.m3), proteksi: !!b.proteksi };
  const ukur = b.pv_ukur === true && angkaAtau(b.pv_w) !== undefined;
  const telemetri = lengkapi(
    { v: b.v, i: b.i, p: b.p, limit: !!b.limit, kuras: !!b.kuras, ts: Number(detik) * 1000, soc: angkaAtau(b.soc), ...(ukur ? { pv_w: b.pv_w, pv_ukur: true } : {}) },
    status,
  );
  return { status, telemetri };
}

/**
 * Tamu tidak boleh membaca rahasia/mqtt, jadi membaca baris riwayat terbaru di Firebase
 * (ditulis ESP32 tiap 60 detik). Tidak bisa mengirim perintah.
 */
export class FirebaseTransport implements Transport {
  constructor(
    private db: Database,
    private rumahId: string,
  ) {}

  connect(h: Handlers) {
    let tanggal = "";
    let terakhir = 0;
    let lepas = () => {};
    const lapor = () => h.onOnline(Date.now() - terakhir < 150_000);
    const pasang = () => {
      lepas();
      tanggal = tanggalWIB();
      lepas = onValue(
        query(ref(this.db, `rumah/${this.rumahId}/telemetri/${tanggal}`), orderByKey(), limitToLast(1)),
        (snap) => {
          snap.forEach((anak) => {
            const { status, telemetri } = dariBaris(anak.key!, anak.val());
            terakhir = telemetri.ts;
            h.onStatus(status);
            h.onTelemetry(telemetri);
          });
          lapor();
        },
        (e) => console.warn("Gagal membaca telemetri:", e.message),
      );
    };
    pasang();
    const id = setInterval(() => {
      if (tanggalWIB() !== tanggal) pasang(); // lewat tengah malam: pindah ke tanggal baru
      lapor();
    }, 10_000);
    return () => {
      clearInterval(id);
      lepas();
    };
  }

  publish(_cmd: Command, selesai?: (galat?: Error) => void) {
    selesai?.(new Error("Mode lihat saja"));
  }

  configure() {}
}

/* ------------------------- Firebase: pengaturan ------------------------- */
export interface PengaturanFb {
  float_v?: number;
  ambang_kuras_a?: number;
  v_proteksi?: number;
  tunggu_detik?: number;
  jam_mulai?: string;
  jam_selesai?: string;
  tarif_rp_kwh?: number;
  prioritas?: ChannelId[];
  mode_demo?: boolean;
  /** SPEC 7.27; perlu Rules Firebase terbaru (firebase/database.rules.json) */
  kapasitas_ah?: number;
  sumber_isi?: "panel" | "charger";
  /** SPEC 7.41: ambang SoC keputusan firmware (%) */
  soc_nyala?: number;
  soc_lepas?: number;
}

export const pengaturanKeSettings = (p: PengaturanFb, lama: Settings): Settings => ({
  ...lama,
  floatV: p.float_v ?? lama.floatV,
  kurasA: p.ambang_kuras_a ?? lama.kurasA,
  protV: p.v_proteksi ?? lama.protV,
  waitSec: p.tunggu_detik ?? lama.waitSec,
  windowStart: p.jam_mulai ?? lama.windowStart,
  windowEnd: p.jam_selesai ?? lama.windowEnd,
  tarif: p.tarif_rp_kwh ?? lama.tarif,
  kapasitasAh: p.kapasitas_ah ?? lama.kapasitasAh,
  sumberIsi: p.sumber_isi === "charger" || p.sumber_isi === "panel" ? p.sumber_isi : lama.sumberIsi,
  socNyala: p.soc_nyala ?? lama.socNyala,
  socLepas: p.soc_lepas ?? lama.socLepas,
});

export const prioritasValid = (x: unknown): x is ChannelId[] =>
  Array.isArray(x) && x.length === 3 && CHANNEL_IDS.every((k) => x.includes(k));

export const simpanPengaturan = (db: Database, rumahId: string, s: Settings) =>
  update(ref(db, `rumah/${rumahId}/pengaturan`), {
    float_v: s.floatV,
    ambang_kuras_a: s.kurasA,
    v_proteksi: s.protV,
    tunggu_detik: s.waitSec,
    jam_mulai: s.windowStart,
    jam_selesai: s.windowEnd,
    tarif_rp_kwh: s.tarif,
  } satisfies PengaturanFb);

/** Disimpan terpisah: bila Rules Firebase belum diperbarui, pengaturan lain tetap tersimpan (SPEC 7.27). */
export const simpanPengaturanAki = (db: Database, rumahId: string, s: Settings) =>
  update(ref(db, `rumah/${rumahId}/pengaturan`), { kapasitas_ah: s.kapasitasAh, sumber_isi: s.sumberIsi, soc_nyala: s.socNyala, soc_lepas: s.socLepas } satisfies PengaturanFb);


/* ------------------------- Firebase: kejadian ------------------------- */
interface KejadianFb {
  ts?: number;
  kanal?: string;
  jenis?: string;
  sumber?: string;
  palsu?: boolean;
}

export function kejadianKeLog(k: KejadianFb): LogEvent | null {
  if (typeof k.ts !== "number" || !k.jenis) return null;
  const channel = k.kanal && k.kanal in CHANNEL_META ? CHANNEL_META[k.kanal as ChannelId].code : "Sistem";
  return { ts: k.ts, channel, event: k.jenis as LogEvent["event"], source: k.sumber === "Pengguna" ? "Pengguna" : "Otomatis", palsu: dataPalsu(tanggalWIB(k.ts), k.palsu) };
}

/** 200 kejadian terakhir, terbaru di depan. Push-id urut waktu, jadi orderByKey tidak butuh indeks. */
export function dengarKejadian(db: Database, rumahId: string, cb: (log: LogEvent[]) => void) {
  return onValue(
    query(ref(db, `rumah/${rumahId}/kejadian`), orderByKey(), limitToLast(200)),
    (snap) => {
      const log: LogEvent[] = [];
      snap.forEach((anak) => {
        const l = kejadianKeLog(anak.val());
        if (l) log.push(l);
      });
      cb(log.sort((a, b) => b.ts - a.ts));
    },
    (e) => console.warn("Gagal membaca kejadian:", e.message),
  );
}

/** Perintah pengguna dicatat oleh dashboard; kejadian otomatis dicatat oleh ESP32. */
export function catatPerintah(db: Database, rumahId: string, uid: string, cmd: Command) {
  const jenis = cmd.mode === "AUTO" ? "Kembali ke AUTO" : cmd.on ? "MANUAL ON" : "MANUAL OFF";
  return push(ref(db, `rumah/${rumahId}/kejadian`), { ts: serverTimestamp(), kanal: cmd.channel, jenis, sumber: "Pengguna", uid });
}

/* ------------------------- Firebase: ringkasan hari ini ------------------------- */
/**
 * Dari riwayat hari ini (satu baris ≈ 60 detik): lama nyala tiap kanal, dan energi dialihkan
 * = rating kanal yang dinyalakan CSTC (mode AUTO) × durasi.
 */
export async function ringkasanHariIni(db: Database, rumahId: string, uji: boolean) {
  const runtimeSec: Record<ChannelId, number> = { ch1: 0, ch2: 0, ch3: 0 };
  let divertedWh = 0;
  const hari = tanggalWIB();
  const snap = await get(ref(db, `rumah/${rumahId}/telemetri/${hari}`));
  snap.forEach((anak) => {
    if (!uji && dataPalsu(hari, (anak.val() as BarisRiwayat).palsu)) return; // data uji disembunyikan (SPEC 7.14)
    const { status } = dariBaris(anak.key!, anak.val());
    CHANNEL_IDS.forEach((k) => {
      if (!status[k].on) return;
      runtimeSec[k] += 60;
      if (status[k].mode === "AUTO") divertedWh += CHANNEL_META[k].watt / 60;
    });
  });
  return { runtimeSec, divertedWh };
}
