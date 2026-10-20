// Tipe untuk tools/profil-langit-inti.mjs (dipakai dashboard TypeScript).
export interface ProfilLangit {
  potensi: Map<number, { arr: Float64Array; sumber: string }>;
  indeks: Map<string, Float64Array>;
  hariPerBulan: Map<number, string[]>;
}
export interface DayaPanel {
  pv: number;
  potensi: number;
  k: number;
  elevasi: number;
  tanggalData: string | null;
}
export interface OpsiSimulasi {
  wp?: number;
  langkahS?: number;
  floatV?: number;
  kurasA?: number;
  protV?: number;
  tungguS?: number;
  jamMulai?: number;
  jamSelesai?: number;
  prioritas?: ("ch1" | "ch2" | "ch3")[];
  socAwal?: number;
}
export interface LangkahSimulasi {
  ts: number;
  v: number;
  i: number;
  p: number;
  pv: number;
  beban: number;
  soc: number;
  socTanpa: number;
  limit: boolean;
  kuras: boolean;
  proteksi: boolean;
  on: { ch1: boolean; ch2: boolean; ch3: boolean };
  k: number;
  tanggalData: string | null;
  /** W: surplus yang terbuang (SCC membatasi) dengan CSTC / tanpa beban fleksibel */
  terbuang: number;
  terbuangTanpa: number;
}
export type Kanal = "ch1" | "ch2" | "ch3";
export interface KeadaanCstc {
  proteksi: boolean;
  protSejak: number | null;
  limitSejak: number | null;
  kurasSejak: number | null;
  dataTerakhir: number | null;
  kunciSampai: Record<Kanal, number>;
}
export interface ParameterCstc {
  floatV: number;
  kurasA: number;
  protV: number;
  waitSec: number;
  jamMulai: number;
  jamSelesai: number;
  prioritas: Kanal[];
  kunciS?: number;
  protS?: number;
  failS?: number;
}
export function buatKeadaanCstc(): KeadaanCstc;
export function langkahCstcV2(
  st: KeadaanCstc,
  kanal: Record<Kanal, { mode: "AUTO" | "MANUAL"; on: boolean; want?: boolean }>,
  x: { t: number; jam: number; v: number; i: number; adaData?: boolean },
  P: ParameterCstc,
): [string, string][];
export function simulasikanDeret(
  pvPada: (ts: number) => { pv: number; k?: number; tanggalData?: string | null },
  awalTs: number,
  durasiS: number,
  o?: OpsiSimulasi,
): LangkahSimulasi[];
export function buatProfilLangit(teksBulanan: string, teksIndeks: string): ProfilLangit;
export function bagianSim(ts: number): { tanggal: string; bulan: number; menit: number; hariKe: number };
export function elevasiMatahari(ts: number): number;
export function tanggalData(profil: ProfilLangit, tanggalSim: string): string | null;
export function dayaPanel(profil: ProfilLangit, ts: number, wp: number): DayaPanel;
export function simulasikanHari(profil: ProfilLangit, tanggal: string, o?: OpsiSimulasi): LangkahSimulasi[];
