/**
 * rekamanLokal.ts — salinan per menit telemetri ESP32 ASLI di browser ini (SPEC 7.39).
 *
 * Grafik Beranda & Riwayat Data biasanya dari riwayat Firebase yang ditulis ESP32 tiap 60 s. Bila ESP32 belum/gagal
 * menulis Firebase (kunci di rahasia.h kosong, login gagal, Wi-Fi putus), grafik tetap terisi dari telemetri MQTT yang
 * diterima dashboard selama halaman terbuka. Disimpan di localStorage (maks 14 hari) supaya tidak hilang saat halaman
 * dimuat ulang. Data ESP32 palsu dan Mode DEMO TIDAK disimpan.
 */
import { useSyncExternalStore } from "react";
import type { ChannelId, Status, Telemetry } from "./dataService";

const MENIT = 60_000;
const SIMPAN_HARI = 14;
const KUNCI = "lsh-rekaman-menit-v1";
const MAKS_BARIS = SIMPAN_HARI * 1440;
/** Sama dengan TEGANGAN_SENSOR_MIN_V di dataService (tidak diimpor supaya tidak saling impor) */
const V_MIN = 5;

/** Satu baris per menit, bentuk sama dengan `Baris` di riwayat.ts */
export interface BarisMenit {
  ts: number;
  v: number;
  i: number;
  /** tegangan aki terbaca (VBS INA226 tersambung, ≥ 5 V); false → V tidak digambar */
  vOk: boolean;
  pv_w: number;
  pvUkur?: boolean;
  load_w: number;
  soc?: number;
  on: Record<ChannelId, boolean>;
  auto: Record<ChannelId, boolean>;
  palsu: false;
  asal: "browser";
  /** daya AC PZEM-004T rata-rata menit (W), SPEC 7.74 */
  acW?: number;
}

/** Bentuk ringkas di localStorage: [ts, v, i, vOk, pv_w, pvUkur, load_w, soc, relai(bit), auto(bit), ac_w?] (ac_w sejak 7.74) */
type Ringkas = [number, number, number, 0 | 1, number, 0 | 1, number, number | null, number, number, (number | null)?];
const KANAL: ChannelId[] = ["ch1", "ch2", "ch3"];
const keBit = (r: Record<ChannelId, boolean>) => KANAL.reduce((a, k, n) => a | (r[k] ? 1 << n : 0), 0);
const dariBit = (x: number) => Object.fromEntries(KANAL.map((k, n) => [k, !!(x & (1 << n))])) as Record<ChannelId, boolean>;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

function keRingkas(b: BarisMenit): Ringkas {
  return [b.ts, r3(b.v), r3(b.i), b.vOk ? 1 : 0, Math.round(b.pv_w * 10) / 10, b.pvUkur ? 1 : 0, Math.round(b.load_w * 10) / 10, b.soc ?? null, keBit(b.on), keBit(b.auto), b.acW === undefined ? null : Math.round(b.acW * 10) / 10];
}
function dariRingkas(x: Ringkas): BarisMenit {
  return { ts: x[0], v: x[1], i: x[2], vOk: x[3] === 1, pv_w: x[4], pvUkur: x[5] === 1 || undefined, load_w: x[6], soc: x[7] ?? undefined, on: dariBit(x[8]), auto: dariBit(x[9]), palsu: false, asal: "browser", acW: typeof x[10] === "number" ? x[10] : undefined };
}

function muat(): BarisMenit[] {
  try {
    const s = localStorage.getItem(KUNCI);
    const arr = s ? (JSON.parse(s) as Ringkas[]) : [];
    return Array.isArray(arr) ? arr.filter((x) => Array.isArray(x) && Number.isFinite(x[0])).map(dariRingkas) : [];
  } catch {
    return [];
  }
}

let daftar: BarisMenit[] = muat();
let versi = 0;
const pendengar = new Set<() => void>();

function simpan() {
  const batas = Date.now() - SIMPAN_HARI * 86_400_000;
  daftar = daftar.filter((b) => b.ts >= batas).slice(-MAKS_BARIS);
  try {
    localStorage.setItem(KUNCI, JSON.stringify(daftar.map(keRingkas)));
  } catch {
    /* penyimpanan penuh / mode privat: tetap jalan di memori */
  }
  versi++;
  pendengar.forEach((l) => l());
}

/* --------------------------- mengumpulkan menit berjalan --------------------------- */
interface Kumpul {
  menit: number;
  n: number;
  sv: number;
  nv: number;
  si: number;
  sac: number;
  nac: number;
  t: Telemetry;
  s: Status;
}
let kini: Kumpul | null = null;

function tutupMenit(k: Kumpul): BarisMenit {
  const { t, s } = k;
  return {
    ts: k.menit * MENIT + 30_000, // titik tengah menit
    v: k.nv ? k.sv / k.nv : t.v,
    i: k.si / k.n,
    vOk: k.nv > 0,
    pv_w: t.pv_w,
    pvUkur: t.pv_ukur || undefined,
    load_w: t.load_w,
    soc: t.soc !== undefined && Number.isFinite(t.soc) ? Math.round(t.soc * 10) / 10 : undefined,
    on: { ch1: s.ch1.on, ch2: s.ch2.on, ch3: s.ch3.on },
    auto: { ch1: s.ch1.mode === "AUTO", ch2: s.ch2.mode === "AUTO", ch3: s.ch3.mode === "AUTO" },
    palsu: false,
    asal: "browser",
    acW: k.nac ? k.sac / k.nac : undefined,
  };
}

/** Dipanggil dataService tiap telemetri ESP32 asli (bukan palsu, bukan DEMO). */
export function catatTelemetriLokal(t: Telemetry, s: Status) {
  if (t.palsu || !Number.isFinite(t.ts) || !Number.isFinite(t.v) || !Number.isFinite(t.i)) return;
  if (Math.abs(t.ts - Date.now()) > 10 * MENIT) return; // jam alat ngawur (NTP belum sinkron): jangan disimpan
  const menit = Math.floor(t.ts / MENIT);
  if (kini && menit < kini.menit) return; // pesan lama datang terlambat
  if (kini && menit > kini.menit) {
    const b = tutupMenit(kini);
    if (!daftar.length || daftar[daftar.length - 1].ts < b.ts) daftar.push(b);
    kini = null;
    simpan();
  }
  const ok = t.v_ok !== false && t.v >= V_MIN;
  if (!kini) kini = { menit, n: 0, sv: 0, nv: 0, si: 0, sac: 0, nac: 0, t, s };
  kini.n++;
  if (t.ac_w !== undefined && Number.isFinite(t.ac_w)) {
    kini.sac += t.ac_w;
    kini.nac++;
  }
  kini.si += t.i;
  if (ok) {
    kini.sv += t.v;
    kini.nv++;
  }
  kini.t = t;
  kini.s = s;
}

/** Baris per menit dalam [awal, akhir), termasuk menit yang sedang berjalan. */
export function barisLokal(awal: number, akhir: number): BarisMenit[] {
  const hasil = daftar.filter((b) => b.ts >= awal && b.ts < akhir);
  if (kini && kini.n) {
    const b = tutupMenit(kini);
    if (b.ts >= awal && b.ts < akhir) hasil.push(b);
  }
  return hasil;
}

/** Berubah tiap ada menit baru tersimpan (± sekali per menit selama ESP32 online). */
export function useVersiLokal() {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => pendengar.delete(l);
    },
    () => versi,
  );
}

/** Hapus salinan browser dalam [awal, akhir) (SPEC 7.45, fitur hapus data admin). Mengembalikan jumlah menit terhapus. */
export function hapusRentangLokal(awal: number, akhir: number) {
  const sebelum = daftar.length;
  daftar = daftar.filter((b) => b.ts < awal || b.ts >= akhir);
  if (kini && kini.menit * MENIT + 30_000 >= awal && kini.menit * MENIT + 30_000 < akhir) kini = null;
  const n = sebelum - daftar.length;
  simpan();
  return n;
}

/** Hapus salinan lokal (Pengaturan). */
export function hapusRekamanLokal() {
  daftar = [];
  kini = null;
  simpan();
}
export const jumlahRekamanLokal = () => daftar.length;
