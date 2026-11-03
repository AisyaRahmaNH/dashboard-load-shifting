import { useSyncExternalStore } from "react";
import { CHANNEL_IDS, CHANNEL_META, allToAuto, allToManual, ambilState, dayaBeban, fmt, sendCommand, tandaiPerintah, type ChannelId } from "./dataService";
import { jamDesimalWIB } from "./jam";

/**
 * Simulasi Beban Rumah (SPEC 7.25): demo proteksi beban lebih untuk dosen/expo.
 * PLTS rumah 4,95 kWp diskalakan ke purwarupa 50 Wp → 1 : 99 untuk daya & energi.
 * Beban total = beban relai nyata (PZEM-004T, atau rating bila PZEM belum terbaca) + profil beban harian rumah menurut jam
 * simulasi + beban tambahan (alat besar), keduanya ÷ 99.
 * Bila total > batas (daya rumah, bawaan 5,5 kW mis. sambungan 5.500 VA → 55,6 W) selama 2 detik, kanal prioritas terendah yang
 * menyala diputus (MANUAL OFF); dipulihkan otomatis bila total + rating kanal ≤ 90% batas selama 10 detik.
 * Mesin berjalan di browser admin selama simulasi aktif; firmware tidak diubah (perintah MANUAL biasa lewat MQTT).
 */
export const SKALA = 99;
// Batas bawaan 5,5 kW: CH1+CH2 (50 W) aman, ketiga kanal (60 W) lebih → demo langsung terlihat; 5 kW (50,5 W) terlalu mepet derau PZEM
export const RUMAH = { panelWp: 4950, bebanHarianKwh: 15, batasW: 5500 };
export const PURWARUPA = { panelWp: 50, akiWh: 12 * 27 };

/**
 * Profil beban harian (MW), dibaca dari grafik kurva beban sistem 2014 kiriman Aisya (Hari Kerja 21 Okt, Tahun Baru,
 * HUT RI 17 Ags, Idul Fitri 28 Jul, Idul Adha 5 Okt, Natal), satu titik tiap jam xx.30, ketelitian ±200 MW.
 * Hanya BENTUKNYA yang dipakai: dinormalkan ke rata-rata harian lalu dikali konsumsi rumah (kWh/hari) ÷ 24.
 */
export interface Profil {
  id: string;
  nama: string;
  warna: string;
  mw: number[];
}
export const PROFIL: Profil[] = [
  { id: "kerja", nama: "Hari kerja", warna: "#EF4444", mw: [19000, 18700, 18400, 18200, 18700, 19100, 18300, 19600, 21200, 21800, 22400, 22300, 21400, 22900, 22700, 22400, 22100, 22500, 23900, 23600, 23400, 22300, 21000, 19800] },
  { id: "tahunbaru", nama: "Tahun Baru", warna: "#B45309", mw: [14000, 13600, 13200, 12900, 13000, 13100, 12500, 12600, 12800, 12900, 12900, 12800, 12700, 12700, 12700, 12800, 13300, 14700, 16500, 16700, 16300, 15500, 14600, 13800] },
  { id: "hutri", nama: "HUT RI", warna: "#65A30D", mw: [16200, 15800, 15200, 15000, 15300, 15600, 14200, 13400, 13300, 13600, 13900, 14000, 14000, 14100, 14100, 14000, 14600, 16300, 18300, 18400, 18100, 17000, 15900, 15300] },
  { id: "idulfitri", nama: "Idul Fitri", warna: "#7C3AED", mw: [12400, 12000, 11700, 11800, 12500, 13000, 10300, 9700, 9400, 9500, 9700, 9900, 10300, 10400, 10400, 10600, 11200, 13000, 14200, 14100, 13800, 13000, 12100, 11800] },
  { id: "iduladha", nama: "Idul Adha", warna: "#0891B2", mw: [16000, 15700, 15300, 15000, 15200, 15000, 12100, 12300, 12700, 13300, 14000, 14300, 14400, 14600, 14700, 15000, 15700, 17800, 19300, 19200, 19000, 18200, 17000, 16000] },
  { id: "natal", nama: "Natal", warna: "#EA580C", mw: [17400, 17000, 16600, 16400, 16600, 16900, 15700, 16100, 16500, 16900, 17000, 16700, 16700, 17000, 16900, 17000, 17300, 18700, 19700, 19500, 19300, 18800, 17800, 16700] },
];
const rataMw = (p: Profil) => p.mw.reduce((a, x) => a + x, 0) / p.mw.length;
/** Nilai kurva (MW) pada menit ke-`menit` sejak 00.00, interpolasi linear antar-titik xx.30, melingkar 24 jam. */
function nilaiKurva(p: Profil, menit: number) {
  const x = ((((menit - 30) / 60) % 24) + 24) % 24;
  const a = Math.floor(x);
  const f = x - a;
  return p.mw[a] * (1 - f) + p.mw[(a + 1) % 24] * f;
}
/** Beban profil rumah (W rumah) pada jam itu untuk konsumsi `kwhHarian`. */
export const profilRumah = (p: Profil, kwhHarian: number, menit: number) => ((kwhHarian * 1000) / 24) * (nilaiKurva(p, menit) / rataMw(p));
export const cariProfil = (id: string) => PROFIL.find((p) => p.id === id) ?? PROFIL[0];
export const teksJam = (menit: number) => `${String(Math.floor(menit / 60) % 24).padStart(2, "0")}.${String(menit % 60).padStart(2, "0")}`;

export interface Alat {
  id: string;
  nama: string;
  wattRumah: number;
}
/** Beban tambahan: alat rumah tangga besar (daya tipikal, asumsi; hanya angka). Kulkas/TV dsb. sudah termasuk profil harian. */
export const ALAT: Alat[] = [
  { id: "rice", nama: "Rice cooker", wattRumah: 400 },
  { id: "cuci", nama: "Mesin cuci", wattRumah: 500 },
  { id: "ac", nama: "AC 1 PK", wattRumah: 800 },
  { id: "setrika", nama: "Setrika", wattRumah: 1000 },
  { id: "microwave", nama: "Microwave", wattRumah: 1200 },
  { id: "pemanas", nama: "Pemanas air listrik", wattRumah: 2500 },
];
export const SKENARIO: { nama: string; alat: string[] }[] = [
  { nama: "Masak", alat: ["rice", "microwave"] },
  { nama: "AC + setrika", alat: ["ac", "setrika"] },
  { nama: "Beban besar", alat: ["ac", "setrika", "microwave", "pemanas"] },
];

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
  /** jam simulasi, menit sejak 00.00 (kelipatan 30) */
  menit: number;
  /** jam simulasi berjalan sendiri (30 menit tiap 2 detik) */
  putar: boolean;
  /** beban lain (W rumah), bebas diisi */
  lain: number;
  /** batas daya rumah (W), mis. daya tersambung PLN atau kapasitas inverter */
  batasRumah: number;
  /** kanal yang diputus proteksi beban lebih, urut waktu */
  diputus: ChannelId[];
  kejadian: KejadianSim[];
}

let k: KeadaanSim = {
  aktif: false,
  profil: "kerja",
  kwhHarian: RUMAH.bebanHarianKwh,
  menit: Math.floor(jamDesimalWIB(Date.now()) * 2) * 30,
  putar: false,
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
  const profilRumahW = profilRumah(cariProfil(sim.profil), sim.kwhHarian, sim.menit);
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
    const alasan = `Proteksi beban lebih pukul ${teksJam(k.menit)}: ${fmt(total)} W > batas ${fmt(batas)} W`;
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
export function pakaiSkenario(alat: string[]) {
  ubah({ alat: Object.fromEntries(alat.map((x) => [x, true])), lain: 0 });
}
export function aturLain(wRumah: number) {
  ubah({ lain: Math.max(0, Math.min(10_000, wRumah || 0)) });
}
export function aturBatas(wRumah: number) {
  ubah({ batasRumah: wRumah });
}
/* ------------------------------- jam simulasi ------------------------------- */
const LANGKAH_MENIT = 30;
const LANGKAH_MS = 2000;
let timerJam: ReturnType<typeof setInterval> | null = null;
/** Putar jam simulasi: 30 menit tiap 2 detik (sehari ±1,6 menit), melingkar setelah 23.30. */
export function aturPutar(on: boolean) {
  if (timerJam) clearInterval(timerJam);
  timerJam = on ? setInterval(() => ubah({ menit: (k.menit + LANGKAH_MENIT) % 1440 }), LANGKAH_MS) : null;
  ubah({ putar: on });
}
export function aturJam(menit: number) {
  ubah({ menit: ((Math.round(menit / LANGKAH_MENIT) * LANGKAH_MENIT) % 1440 + 1440) % 1440 });
}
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
