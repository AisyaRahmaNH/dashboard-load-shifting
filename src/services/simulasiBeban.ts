import { useSyncExternalStore } from "react";
import { CHANNEL_IDS, CHANNEL_META, allToAuto, allToManual, ambilState, dayaBeban, fmt, sendCommand, tandaiPerintah, type ChannelId } from "./dataService";
import { jamDesimalWIB, sekarang } from "./jam";

/**
 * Simulasi Beban Rumah (SPEC 7.25): demo proteksi beban lebih untuk dosen/expo.
 * PLTS rumah 4,95 kWp diskalakan ke purwarupa 50 Wp → 1 : 99 untuk daya & energi.
 * Beban total = beban relai nyata (PZEM-004T, atau rating bila PZEM belum terbaca) + profil beban harian rumah menurut jam
 * simulasi ÷ 99, ditambah beban tambahan purwarupa (rencana kipas angin 30 W).
 * Bila total > batas (daya rumah, bawaan 5,5 kW mis. sambungan 5.500 VA → 55,6 W) selama 2 detik, kanal prioritas terendah yang
 * menyala diputus (MANUAL OFF); dipulihkan otomatis bila total + rating kanal ≤ 90% batas selama 10 detik.
 * Mesin berjalan di browser admin selama simulasi aktif; firmware tidak diubah (perintah MANUAL biasa lewat MQTT).
 */
export const SKALA = 99;
// Batas bawaan 5,5 kW: CH1+CH2 (50 W) aman, ketiga kanal (60 W) lebih → demo langsung terlihat; 5 kW (50,5 W) terlalu mepet derau PZEM
// Konsumsi bawaan 21,6 kWh/hari = rata-rata beban rumah terukur data Dess (299 hari lengkap, Agu 2025–Agu 2026), SPEC 7.37
/**
 * SPEC 7.83: akiWh = LFP 48 V 5 × 100 Ah (C-251 A2); akiKeluarHarianKwh = rata-rata energi keluar aki rumah per hari dari
 * coulomb counting data Dess (Σ V·I saat membuang, 298 hari Sep 2025–Agu 2026, `data/beban-aki-bulanan.csv`).
 */
export const RUMAH = { panelWp: 4950, bebanHarianKwh: 21.6, batasW: 5500, akiWh: 24000, akiKeluarHarianKwh: 10.85 };
export const PURWARUPA = { panelWp: 50, akiWh: 12 * 27 };
/**
 * Ambang SoC (SPEC 7.83/7.84), sama untuk simulasi dan firmware alat sejak 17 Nov 2026: lepas bertahap mulai SoC < 98 %
 * (kanal prioritas 1 disisakan), semua kanal AUTO lepas di SoC < 90 %, proteksi semua kanal di SoC < 50 %.
 */
export const AMBANG_SOC = { lepasSimulasi: 90, lepasFirmware: 90, mulaiLepas: 98, proteksi: 50 };

/**
 * Profil beban harian. "Rumah Dess" (bawaan, SPEC 7.37) = rata-rata `load_w` per jam (W) beban rumah terukur inverter
 * Dess 48 V/5 kVA, 299 hari lengkap 1 Agu 2025–31 Agu 2026 (`data-dess/dess-bersih.csv`, di luar repo); titik jam h
 * = rata-rata h.00–h.59 ≈ pukul h.30. Kurva lain (MW) dibaca dari grafik kurva beban sistem 2014 kiriman Aisya (Hari Kerja 21 Okt, Tahun Baru,
 * HUT RI 17 Ags, Idul Fitri 28 Jul, Idul Adha 5 Okt; Natal dihapus atas permintaan Aisya 3 Nov 2026), satu titik tiap jam xx.30,
 * ketelitian ±200 MW.
 * "Rumah tangga Indonesia" (bawaan sejak 4 Nov 2026, SPEC 7.44) = kurva beban harian rata-rata rumah tangga kiriman Aisya
 * (Load in MW, 0–24 jam: naik pagi ±4,3 pukul 07, turun ±2 pukul 11, ±4 siang, puncak malam ±6 pukul 18, terendah ±1 dini
 * hari), dibaca per jam xx.30, ketelitian ±0,2 (×1000).
 * Hanya BENTUKNYA yang dipakai: dinormalkan ke rata-rata harian lalu dikali konsumsi rumah (kWh/hari) ÷ 24.
 */
export interface Profil {
  id: string;
  nama: string;
  warna: string;
  mw: number[];
}
export const PROFIL: Profil[] = [
  {
    id: "dess-agu26",
    nama: "Rumah Dess · Agustus 2026",
    warna: "#1561B8",
    // rata-rata AC Output Active Power (W) per 30 menit, 31 hari lengkap 1–31 Agu 2026 (ekspor Excel inverter, SPEC 7.50)
    mw: [1088, 1017, 946, 929, 864, 838, 835, 759, 782, 775, 753, 754, 838, 918, 956, 1031, 1175, 1343, 1299, 1166, 925, 867, 806, 803, 797, 707, 703, 784, 779, 718, 671, 745, 689, 640, 672, 728, 806, 872, 939, 991, 966, 1133, 1160, 1233, 1292, 1174, 1200, 1193],
  },
];
const rataMw = (p: Profil) => p.mw.reduce((a, x) => a + x, 0) / p.mw.length;
/** Nilai kurva (MW) pada menit ke-`menit` sejak 00.00, interpolasi linear antar-titik xx.30, melingkar 24 jam. */
function nilaiKurva(p: Profil, menit: number) {
  // n titik sehari, titik k di tengah slot ke-k (24 titik = xx.30, 48 titik = xx.15/xx.45)
  const n = p.mw.length;
  const slot = 1440 / n;
  const x = ((((menit - slot / 2) / slot) % n) + n) % n;
  const a = Math.floor(x);
  const f = x - a;
  return p.mw[a] * (1 - f) + p.mw[(a + 1) % n] * f;
}
/** Beban profil rumah (W rumah) pada jam itu untuk konsumsi `kwhHarian`. */
export const profilRumah = (p: Profil, kwhHarian: number, menit: number) => ((kwhHarian * 1000) / 24) * (nilaiKurva(p, menit) / rataMw(p));
export const cariProfil = (id: string) => PROFIL.find((p) => p.id === id) ?? PROFIL[0];
export const teksJam = (menit: number) => `${String(Math.floor(menit / 60) % 24).padStart(2, "0")}.${String(menit % 60).padStart(2, "0")}`;

export interface Alat {
  id: string;
  nama: string;
  wattRumah: number;
  ket?: string;
}
/**
 * Beban tambahan (SPEC 7.60): satu panel dulu. Rencana tim: kipas angin 30 W dipasang di purwarupa sebagai beban rumah
 * (belum pasti), jadi 30 W purwarupa = 30 × 99 ≈ 3,0 kW rumah. Daftar alat besar (rice cooker, AC, setrika, …) dihapus.
 */
export const ALAT: Alat[] = [{ id: "tambahan", nama: "Beban tambahan", wattRumah: 30 * SKALA, ket: "rencana: kipas angin 30 W" }];

const LEBIH_MS = 2000;
const AMAN_MS = 10_000;
const JEDA_MS = 4000;
const AMBANG_PULIH = 0.9;

export interface KejadianSim {
  ts: number;
  teks: string;
  nada: "danger" | "ok" | "info";
}
export interface KeadaanSim {
  aktif: boolean;
  alat: Record<string, boolean>;
  /** profil beban harian yang dipakai (PROFIL.id) */
  profil: string;
  /** konsumsi rumah per hari (kWh), pengali profil */
  kwhHarian: number;
  /** beban lain (W rumah), bebas diisi */
  lain: number;
  /** batas daya rumah (W), mis. daya tersambung PLN atau kapasitas inverter */
  batasRumah: number;
  /** kanal yang diputus proteksi beban lebih, urut waktu */
  diputus: ChannelId[];
  /** kecepatan jam profil (SPEC 7.44): 1 = sama dengan jam asli */
  percepat: Kecepatan;
  /** jam profil disimulasikan: menit profil pada waktu asli `real`; null = jam asli WIB */
  jam: { menit: number; real: number } | null;
  /**
   * Beban rumah TERUKUR satu hari Dess (W rumah, 288 × 5 menit) dari grafik "Produksi PV, Beban & Baterai" (SPEC 7.50).
   * Bila ada, meter memakai ini sebagai beban rumah pada jam profil (menggantikan kurva profil tiruan); null = kurva profil.
   */
  kurvaHari: { tanggal: string; w: (number | null)[] } | null;
  kejadian: KejadianSim[];
}

let k: KeadaanSim = {
  aktif: false,
  profil: "dess-agu26",
  kwhHarian: RUMAH.bebanHarianKwh,
  percepat: 1,
  jam: null,
  kurvaHari: null,
  alat: {},
  lain: 0,
  batasRumah: RUMAH.batasW,
  diputus: [],
  kejadian: [],
};
const pendengar = new Set<() => void>();
function ubah(p: Partial<KeadaanSim>) {
  k = { ...k, ...p };
  pendengar.forEach((l) => l());
}
function catat(teks: string, nada: KejadianSim["nada"]) {
  ubah({ kejadian: [{ ts: Date.now(), teks, nada }, ...k.kejadian].slice(0, 30) });
}

export const keRumah = (wPurwarupa: number) => wPurwarupa * SKALA;
export const kePurwarupa = (wRumah: number) => wRumah / SKALA;
/** "5,0 kW" / "800 W" */
export const teksRumah = (w: number) => (Math.abs(w) >= 1000 ? `${fmt(w / 1000, 1)} kW` : `${Math.round(w)} W`);

/** Hitungan beban saat ini (W purwarupa). */
export function hitung(sim = k, sys = ambilState()) {
  const relai = dayaBeban(sys.telemetry, sys.status);
  const w = sim.kurvaHari?.w;
  const dariHari = w ? w[Math.min(w.length - 1, Math.floor(menitSekarang() / (1440 / w.length)))] : undefined;
  const profilRumahW = dariHari ?? profilRumah(cariProfil(sim.profil), sim.kwhHarian, menitSekarang());
  const tambahanRumah = ALAT.reduce((a, x) => a + (sim.alat[x.id] ? x.wattRumah : 0), 0) + sim.lain;
  const profil = kePurwarupa(profilRumahW);
  const tambahan = kePurwarupa(tambahanRumah);
  const batas = kePurwarupa(sim.batasRumah);
  return { relai, profil, profilRumahW, tambahan, tambahanRumah, total: relai.total + profil + tambahan, batas };
}

/* ------------------------------- mesin proteksi ------------------------------- */
let timer: ReturnType<typeof setInterval> | null = null;
let lebihSejak: number | null = null;
let amanSejak: number | null = null;
let jedaSampai = 0;
let sudahPeringatan = false;

function perintah(ch: ChannelId, on: boolean, alasan: string) {
  tandaiPerintah(ch, alasan);
  sendCommand({ channel: ch, mode: "MANUAL", on });
  jedaSampai = Date.now() + JEDA_MS;
  lebihSejak = amanSejak = null;
}

function langkah() {
  const sys = ambilState();
  if (!k.aktif || !sys.online) return;
  const now = Date.now();
  const { total, batas } = hitung();
  const urut = sys.priority.length ? sys.priority : CHANNEL_IDS;

  if (total > batas) {
    amanSejak = null;
    lebihSejak ??= now;
    if (now - lebihSejak < LEBIH_MS || now < jedaSampai) return;
    const korban = [...urut].reverse().find((ch) => sys.status[ch].on);
    if (!korban) {
      if (!sudahPeringatan) catat(`Beban lebih ${fmt(total)} W > ${fmt(batas)} W, tetapi tidak ada kanal yang bisa diputus (di rumah asli inverter akan trip).`, "danger");
      sudahPeringatan = true;
      return;
    }
    const alasan = `Proteksi beban lebih pukul ${teksJam(menitSekarang())}: ${fmt(total)} W > batas ${fmt(batas)} W`;
    perintah(korban, false, alasan);
    ubah({ diputus: [...k.diputus.filter((c) => c !== korban), korban] });
    catat(`${CHANNEL_META[korban].code} ${CHANNEL_META[korban].name} diputus. ${alasan} (setara ${teksRumah(keRumah(total))} > ${teksRumah(k.batasRumah)} di rumah).`, "danger");
    return;
  }

  lebihSejak = null;
  sudahPeringatan = false;
  // Pulihkan kanal yang diputus, prioritas tertinggi yang masih muat dengan sisa ruang 10% di bawah batas
  const calon = urut.find((ch) => k.diputus.includes(ch) && total + CHANNEL_META[ch].watt <= batas * AMBANG_PULIH);
  if (!calon || now < jedaSampai) {
    amanSejak = null;
    return;
  }
  amanSejak ??= now;
  if (now - amanSejak < AMAN_MS) return;
  perintah(calon, true, "Beban turun, kanal dipulihkan simulasi");
  ubah({ diputus: k.diputus.filter((c) => c !== calon) });
  catat(`${CHANNEL_META[calon].code} ${CHANNEL_META[calon].name} dinyalakan kembali: beban turun, masih di bawah ${Math.round(AMBANG_PULIH * 100)}% batas.`, "ok");
}

/* --------------------------------- API publik --------------------------------- */
/** Mulai: semua kanal MANUAL (CSTC berhenti mengubah relai), mesin proteksi berjalan tiap detik. */
export function mulaiSimulasi() {
  if (k.aktif) return;
  allToManual();
  ubah({ aktif: true, diputus: [], kejadian: [] });
  catat("Simulasi dimulai. Semua kanal MANUAL; CSTC dijeda selama simulasi.", "info");
  lebihSejak = amanSejak = null;
  jedaSampai = Date.now() + JEDA_MS;
  timer = setInterval(langkah, 1000);
}
/** Selesai: semua kanal kembali AUTO (CSTC). */
export function hentikanSimulasi() {
  if (!k.aktif) return;
  if (timer) clearInterval(timer);
  timer = null;
  allToAuto();
  ubah({ aktif: false, diputus: [] });
  catat("Simulasi selesai. Semua kanal kembali AUTO.", "info");
}
export function aturAlat(id: string, on: boolean) {
  ubah({ alat: { ...k.alat, [id]: on } });
}
export function aturBatas(wRumah: number) {
  ubah({ batasRumah: wRumah });
}
/**
 * Jam profil mode Sekarang (SPEC 7.36, 7.44). Bawaan = jam asli WIB. Bisa dipercepat 2×/4×/8×/16× untuk demo: yang
 * dipercepat HANYA jam profil beban rumah (kurva tiruan), mulai dari jam saat tombol ditekan; data alat (aki, panel,
 * relai, PZEM) tetap data sekarang, bukan ramalan. Riwayat hari yang sudah lewat ada di Beranda mode History.
 */
export const KECEPATAN = [1, 2, 4, 8, 16, 32, 64, 100] as const;
export type Kecepatan = (typeof KECEPATAN)[number];
const HARI_MENIT = 1440;
function menitTepat(sim = k) {
  if (!sim.jam) return jamDesimalWIB(sekarang()) * 60;
  const m = sim.jam.menit + ((sekarang() - sim.jam.real) / 60_000) * sim.percepat;
  return ((m % HARI_MENIT) + HARI_MENIT) % HARI_MENIT;
}
/**
 * Jam demo cara kerja alat (SPEC 7.55): saat demo grafik Dess diputar, jam simulasi = jam demo (00.00–23.55, tidak
 * mengikuti jam asli), supaya meter beban & proteksi beban lebih memakai jam yang sama dengan grafik.
 */
let jamDemo: number | null = null;
export function aturJamDemo(menit: number | null) {
  jamDemo = menit;
}
export const menitSekarang = () => (jamDemo !== null ? jamDemo : Math.floor(menitTepat()));
/** Ganti kecepatan; jam profil lanjut dari menit saat ini (tidak meloncat). */
export function aturKecepatan(x: Kecepatan) {
  if (x === k.percepat) return;
  if (x === 1 && !k.jam) return ubah({ percepat: 1 });
  ubah({ percepat: x, jam: { menit: menitTepat(), real: sekarang() } });
  catat(`Jam profil ${x === 1 ? "berjalan normal (1×)" : `dipercepat ${x}×`} mulai pukul ${teksJam(menitSekarang())}.`, "info");
}
/** Kembali ke jam asli WIB, kecepatan 1×. */
export function keJamAsli() {
  if (!k.jam && k.percepat === 1) return;
  ubah({ percepat: 1, jam: null });
  catat(`Jam profil kembali ke jam asli (${teksJam(menitSekarang())}).`, "info");
}
/** Pakai beban rumah terukur hari Dess (W rumah per 10 menit) sebagai beban rumah simulasi (SPEC 7.50). */
export function aturKurvaHari(tanggal: string, w: (number | null)[]) {
  if (k.kurvaHari?.tanggal === tanggal) return;
  ubah({ kurvaHari: { tanggal, w } });
}
/** Energi beban rumah satu hari dari kurva 10 menit (kWh rumah). */
export const kwhKurva = (w: (number | null)[]) => (w.reduce<number>((a, x) => a + (x ?? 0), 0) * (24 / w.length)) / 1000;
export function aturProfil(id: string) {
  ubah({ profil: id });
}
export function aturKwhHarian(kwh: number) {
  ubah({ kwhHarian: kwh });
}

/** Relai dari menu simulasi (MANUAL ON/OFF). Menyalakan kanal yang tadi diputus = pengguna mengambil alih. */
export function aturRelai(ch: ChannelId, on: boolean) {
  perintah(ch, on, "dari menu Simulasi Beban");
  if (on) ubah({ diputus: k.diputus.filter((c) => c !== ch) });
  catat(`${CHANNEL_META[ch].code} ${CHANNEL_META[ch].name} ${on ? "dinyalakan" : "dimatikan"} oleh pengguna.`, "info");
}

export function useSimulasiBeban(): KeadaanSim {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => void pendengar.delete(l);
    },
    () => k,
  );
}
