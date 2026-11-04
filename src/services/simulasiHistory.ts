/**
 * Simulasi Beban mode History (SPEC 7.34): "seandainya" pada hari yang SUDAH lewat (bukan prediksi).
 * Rekaman alat hari itu (relai yang menyala & tegangan aki, riwayat Firebase ±60 s) ditambah profil beban rumah dan
 * beban tambahan pilihan pengguna (jam mulai–selesai), semua ÷ 99. Aturan proteksi beban lebih sama dengan mode Sekarang:
 * total > batas → kanal prioritas terendah yang menyala diputus; dipulihkan bila total + rating ≤ 90% batas.
 * Tidak ada perintah ke relai: hasilnya hanya tampilan.
 */
import { CHANNEL_IDS, CHANNEL_META, batteryPct, fmt, type ChannelId } from "./dataService";
import type { Baris } from "./riwayat";
import { ALAT, PURWARUPA, cariProfil, kePurwarupa, profilRumah, teksJam } from "./simulasiBeban";

export const SLOT_MENIT = 5;
const EFISIENSI_INVERTER = 0.9;
const AMBANG_PULIH = 0.9;

/** Beban tambahan seandainya dinyalakan pada jam tertentu (menit sejak 00.00). `wattRumah` untuk "beban lain". */
export interface BebanTambahan {
  id: number;
  alat: string;
  wattRumah: number;
  mulai: number;
  selesai: number;
}
export const namaBeban = (b: BebanTambahan) => ALAT.find((a) => a.id === b.alat)?.nama ?? "Beban lain";

export interface TitikWhatIf {
  menit: number;
  ada: boolean;
  relaiAsli: number | null;
  relai: number | null;
  profil: number | null;
  tambahan: number | null;
  total: number | null;
  socAsli: number | null;
  socWhatIf: number | null;
}
export interface KejadianWhatIf {
  menit: number;
  teks: string;
  nada: "danger" | "ok";
}
export interface HasilWhatIf {
  titik: TitikWhatIf[];
  kejadian: KejadianWhatIf[];
  menitLebih: number;
  jumlahPutus: number;
  energiTambahWh: number;
  socMinAsli: number | null;
  socMinWhatIf: number | null;
  adaData: boolean;
}

/** Status & tegangan rekaman per slot 5 menit: status relai terakhir di slot, tegangan rata-rata. */
function slotRekaman(baris: Baris[], awal: number) {
  const n = 1440 / SLOT_MENIT;
  const isi: ({ on: Record<ChannelId, boolean>; v: number } | null)[] = Array(n).fill(null);
  const jml = Array(n).fill(0);
  const sumV = Array(n).fill(0);
  for (const b of [...baris].sort((x, y) => x.ts - y.ts)) {
    const k = Math.floor((b.ts - awal) / (SLOT_MENIT * 60_000));
    if (k < 0 || k >= n) continue;
    jml[k]++;
    sumV[k] += b.v;
    isi[k] = { on: b.on, v: sumV[k] / jml[k] };
  }
  return isi;
}

export function hitungWhatIf(
  baris: Baris[],
  awal: number,
  o: { profil: string; kwhHarian: number; batasRumah: number; priority: ChannelId[]; tambahan: BebanTambahan[] },
): HasilWhatIf {
  const rekaman = slotRekaman(baris, awal);
  const batas = kePurwarupa(o.batasRumah);
  const urut = o.priority.length ? o.priority : CHANNEL_IDS;
  const p = cariProfil(o.profil);
  const putus = new Set<ChannelId>();
  const kejadian: KejadianWhatIf[] = [];
  let lebihTercatat = false;
  let menitLebih = 0;
  let jumlahPutus = 0;
  let ekstraWh = 0;
  let energiTambahWh = 0;
  let socMinAsli: number | null = null;
  let socMinWhatIf: number | null = null;

  const titik = rekaman.map((r, k): TitikWhatIf => {
    const menit = k * SLOT_MENIT;
    if (!r) return { menit, ada: false, relaiAsli: null, relai: null, profil: null, tambahan: null, total: null, socAsli: null, socWhatIf: null };
    const tengah = menit + SLOT_MENIT / 2;
    const profil = kePurwarupa(profilRumah(p, o.kwhHarian, tengah));
    const tambahan = kePurwarupa(
      o.tambahan.filter((b) => tengah >= b.mulai && tengah < b.selesai).reduce((a, b) => a + (ALAT.find((x) => x.id === b.alat)?.wattRumah ?? b.wattRumah), 0),
    );
    const relaiAsli = CHANNEL_IDS.reduce((a, c) => a + (r.on[c] ? CHANNEL_META[c].watt : 0), 0);
    // kanal yang direkam mati tidak perlu "dipulihkan"
    for (const c of [...putus]) if (!r.on[c]) putus.delete(c);
    const nyala = () => urut.filter((c) => r.on[c] && !putus.has(c));
    const relaiNow = () => nyala().reduce((a, c) => a + CHANNEL_META[c].watt, 0);
    let total = relaiNow() + profil + tambahan;

    // Proteksi beban lebih: lepas prioritas terendah sampai di bawah batas
    while (total > batas) {
      const korban = [...nyala()].pop();
      if (!korban) break;
      putus.add(korban);
      jumlahPutus++;
      kejadian.push({ menit, nada: "danger", teks: `${CHANNEL_META[korban].code} ${CHANNEL_META[korban].name} diputus: ${fmt(total)} W > batas ${fmt(batas)} W` });
      total = relaiNow() + profil + tambahan;
    }
    if (total > batas) {
      menitLebih += SLOT_MENIT;
      if (!lebihTercatat) kejadian.push({ menit, nada: "danger", teks: `Beban lebih ${fmt(total)} W tanpa kanal yang bisa diputus (di rumah asli inverter/MCB akan trip)` });
      lebihTercatat = true;
    } else lebihTercatat = false;
    // Pulihkan kanal prioritas tertinggi yang masih muat
    for (const c of urut) {
      if (!putus.has(c) || total + CHANNEL_META[c].watt > batas * AMBANG_PULIH) continue;
      putus.delete(c);
      total += CHANNEL_META[c].watt;
      kejadian.push({ menit, nada: "ok", teks: `${CHANNEL_META[c].code} ${CHANNEL_META[c].name} dipulihkan: beban turun` });
    }

    // Aki: beban di luar rekaman dianggap seluruhnya diambil dari aki lewat inverter (perkiraan terburuk)
    const jamSlot = SLOT_MENIT / 60;
    ekstraWh += ((total - relaiAsli) / EFISIENSI_INVERTER) * jamSlot;
    energiTambahWh += (profil + tambahan) * jamSlot;
    const socAsli = r.v >= 5 ? batteryPct(r.v) : null;
    const socWhatIf = socAsli === null ? null : Math.max(0, Math.min(100, socAsli - (ekstraWh / PURWARUPA.akiWh) * 100));
    if (socAsli !== null) socMinAsli = socMinAsli === null ? socAsli : Math.min(socMinAsli, socAsli);
    if (socWhatIf !== null) socMinWhatIf = socMinWhatIf === null ? socWhatIf : Math.min(socMinWhatIf, socWhatIf);
    return { menit, ada: true, relaiAsli, relai: relaiNow(), profil, tambahan, total, socAsli, socWhatIf };
  });

  return {
    titik,
    kejadian,
    menitLebih,
    jumlahPutus,
    energiTambahWh,
    socMinAsli,
    socMinWhatIf: socMinWhatIf === null ? null : Math.round(socMinWhatIf),
    adaData: titik.some((t) => t.ada),
  };
}

/** Contoh cepat beban tambahan (menit sejak 00.00). */
export const CONTOH_TAMBAHAN: Omit<BebanTambahan, "id">[] = [
  { alat: "ac", wattRumah: 0, mulai: 13 * 60, selesai: 15 * 60 },
  { alat: "setrika", wattRumah: 0, mulai: 18 * 60, selesai: 19 * 60 },
  { alat: "rice", wattRumah: 0, mulai: 17 * 60, selesai: 17 * 60 + 45 },
];
export const teksRentang = (b: BebanTambahan) => `${teksJam(b.mulai)}–${teksJam(b.selesai)}`;
