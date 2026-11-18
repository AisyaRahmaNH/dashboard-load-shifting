/**
 * riwayat.ts — grafik dari riwayat Firebase `rumah/<id>/telemetri/<tanggal WIB>/<detik>` (SPEC.md 5.2, 7.4).
 * ESP32 menulis satu baris tiap ±60 detik. Grafik memakai rata-rata per slot waktu (bukan rumus),
 * dan slot tanpa data dibiarkan kosong supaya saat alat mati grafik terlihat bolong, bukan disambung.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { endAt, get, limitToLast, onValue, orderByKey, query, ref, startAt } from "firebase/database";
import { db } from "../lib/firebase";
import { useRumah } from "./sesi";
import { CHANNEL_IDS, CHANNEL_META, TEGANGAN_SENSOR_MIN_V, fmtDate, type ChannelId, type History, type HistorySample, type LogEvent, type Segments, type Settings } from "./dataService";
import { barisDess } from "./hariDess";
import { dariBaris, kejadianKeLog, tanggalWIB, type BarisRiwayat } from "./sumberAsli";
import { sekarang } from "./jam";
import { dataPalsu } from "./dataUji";
import { barisLokal, useVersiLokal } from "./rekamanLokal";

export const HARI = 86_400_000;
const MENIT = 60_000;

export interface Baris {
  ts: number;
  v: number;
  i: number;
  pv_w: number; // taksiran: daya aki + beban, atau terukur INA226 #2 bila pvUkur
  /** pv_w hasil ukur INA226 #2 (SPEC 7.29) */
  pvUkur?: boolean;
  load_w: number; // taksiran: rating kanal yang menyala
  on: Record<ChannelId, boolean>;
  auto: Record<ChannelId, boolean>;
  /** dari ESP32 palsu (bertanda atau sebelum AWAL_TANDA_PALSU), SPEC 7.14 */
  palsu: boolean;
  /** tegangan aki terbaca (≥ 5 V, VBS INA226 tersambung); false → V tidak digambar & daya aki tidak dihitung (SPEC 7.39) */
  vOk?: boolean;
  soc?: number;
  /** asal baris: riwayat Firebase dari ESP32, atau salinan per menit di browser ini (SPEC 7.39) */
  asal?: "firebase" | "browser";
  /** daya AC terukur PZEM-004T rata-rata menit itu (W); tidak ada = PZEM tidak terbaca (SPEC 7.74) */
  acW?: number;
  /** lama nyala tiap kanal dalam menit itu (porsi 0–1 dari firmware on1..on3, SPEC 7.92); tidak ada = firmware lama */
  porsiOn?: Record<ChannelId, number>;
  /** status aki dari firmware menit itu: limit = penuh dan SCC menahan (surplus), kuras = aki ikut dikuras beban (SPEC 7.94) */
  limit?: boolean;
  kuras?: boolean;
}

function keBaris(detik: string, b: BarisRiwayat): Baris {
  const { status, telemetri } = dariBaris(detik, b);
  return {
    ts: telemetri.ts,
    v: telemetri.v,
    i: telemetri.i,
    pv_w: telemetri.pv_w,
    pvUkur: !!telemetri.pv_ukur,
    load_w: telemetri.load_w,
    on: { ch1: status.ch1.on, ch2: status.ch2.on, ch3: status.ch3.on },
    auto: { ch1: status.ch1.mode === "AUTO", ch2: status.ch2.mode === "AUTO", ch3: status.ch3.mode === "AUTO" },
    palsu: dataPalsu(tanggalWIB(telemetri.ts), b.palsu),
    vOk: Number.isFinite(telemetri.v) && telemetri.v >= TEGANGAN_SENSOR_MIN_V,
    soc: telemetri.soc,
    asal: "firebase",
    acW: typeof b.ac_w === "number" && Number.isFinite(b.ac_w) ? b.ac_w : undefined,
    porsiOn: [b.on1, b.on2, b.on3].every((x) => typeof x === "number" && Number.isFinite(x))
      ? { ch1: Math.min(1, Math.max(0, b.on1!)), ch2: Math.min(1, Math.max(0, b.on2!)), ch3: Math.min(1, Math.max(0, b.on3!)) }
      : undefined,
    limit: typeof b.limit === "boolean" ? b.limit : undefined,
    kuras: typeof b.kuras === "boolean" ? b.kuras : undefined,
  };
}

/**
 * Gabungkan riwayat Firebase dengan salinan per menit di browser (SPEC 7.39). Menit yang sudah punya baris Firebase
 * (± 1 menit) memakai Firebase; menit lain (Firebase belum ditulis ESP32 / Wi-Fi putus sebentar) diisi salinan browser.
 * Baris Firebase dengan waktu rusak (bukan angka / di masa depan) dibuang supaya tidak menutupi data lain.
 */
export function gabungLokal(fb: Baris[], lokal: Baris[]): Baris[] {
  const batas = sekarang() + 5 * MENIT;
  const bersih = fb.filter((b) => Number.isFinite(b.ts) && b.ts <= batas);
  if (!lokal.length) return bersih;
  const ada = new Set(bersih.map((b) => Math.floor(b.ts / MENIT)));
  const tambah = lokal.filter((b) => {
    const m = Math.floor(b.ts / MENIT);
    return !ada.has(m) && !ada.has(m - 1) && !ada.has(m + 1);
  });
  return tambah.length ? [...bersih, ...tambah].sort((a, b) => a.ts - b.ts) : bersih;
}
const lokalHari = (awal: number, hari = 1): Baris[] => barisLokal(awal, awal + hari * HARI);

/* --------------------------- memuat dari Firebase --------------------------- */
// Hari yang sudah lewat tidak berubah lagi, jadi cukup diunduh sekali (hemat kuota Firebase).
const simpanan = new Map<string, Baris[]>();

/* Setelah admin menghapus data (SPEC 7.45): lupakan simpanan tanggal itu dan minta grafik memuat ulang */
let versiData = 0;
const pendengarData = new Set<() => void>();
export function segarkanRiwayat(rumahId: string, tanggal: string) {
  simpanan.delete(`${rumahId}/${tanggal}`);
  versiData++;
  pendengarData.forEach((l) => l());
}
function useVersiData() {
  return useSyncExternalStore(
    (l) => {
      pendengarData.add(l);
      return () => void pendengarData.delete(l);
    },
    () => versiData,
  );
}

async function muatHari(rumahId: string, tanggal: string): Promise<Baris[]> {
  const kunci = `${rumahId}/${tanggal}`;
  const ada = simpanan.get(kunci);
  if (ada) return ada;
  const snap = await get(ref(db!, `rumah/${rumahId}/telemetri/${tanggal}`));
  const baris: Baris[] = [];
  snap.forEach((anak) => {
    baris.push(keBaris(anak.key!, anak.val()));
  });
  if (tanggal < tanggalWIB(sekarang())) simpanan.set(kunci, baris);
  return baris;
}

/** Tanggal WIB untuk `hari` hari mulai `awal` (pukul 00.00 WIB). */
const daftarTanggal = (awal: number, hari: number) => Array.from({ length: hari }, (_, k) => tanggalWIB(awal + k * HARI + 12 * 3600_000));

/** Sumber data satu hari: riwayat alat (Firebase) atau simulasi purwarupa dari cuaca asli Dess (SPEC 7.8). */
export type SumberHari = "alat" | "dess";
/** Kapan hari tanpa riwayat alat boleh diisi simulasi Dess; `batasTs` memotong jam yang belum terjadi. */
export interface IsiDess {
  aktif: boolean;
  /** "Tampilkan data uji & simulasi" (Pengaturan): false = hanya data alat asli, hari kosong tidak diisi Dess */
  uji: boolean;
  settings: Settings;
  priority: ChannelId[];
  batasTs: number | null;
}
const kunciIsi = (isi: IsiDess) => JSON.stringify([isi.aktif, isi.uji, isi.settings, isi.priority, isi.batasTs === null ? null : Math.floor(isi.batasTs / MENIT)]);

async function lengkapiDess(tanggal: string, alat: Baris[], isi: IsiDess): Promise<{ baris: Baris[]; sumber: SumberHari | null; tanggalData: string | null }> {
  const asli = isi.uji ? alat : alat.filter((b) => !b.palsu);
  if (asli.length) return { baris: asli, sumber: "alat", tanggalData: null };
  if (!isi.aktif || !isi.uji) return { baris: [], sumber: null, tanggalData: null };
  const r = await barisDess(tanggal, isi.settings, isi.priority);
  const batas = isi.batasTs;
  return { baris: batas === null ? r.baris : r.baris.filter((b) => b.ts <= batas), sumber: "dess", tanggalData: r.tanggalData };
}

/**
 * Riwayat satu tanggal untuk grafik Beranda: Firebase (ikut bertambah tiap ESP32 menulis baris baru); bila
 * kosong dan `isi.aktif`, simulasi Dess tanggal itu.
 */
export function useHariGrafik(aktif: boolean, tanggal: string, isi: IsiDess) {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [alat, setAlat] = useState<Baris[] | null>(null);
  const [hasil, setHasil] = useState<Awaited<ReturnType<typeof lengkapiDess>> | null>(null);

  useEffect(() => {
    if (!aktif || !db || !rumahId) return;
    setAlat(null);
    return onValue(
      ref(db, `rumah/${rumahId}/telemetri/${tanggal}`),
      (snap) => {
        const b: Baris[] = [];
        snap.forEach((anak) => {
          b.push(keBaris(anak.key!, anak.val()));
        });
        setAlat(b);
      },
      (e) => {
        // Gagal baca Firebase (aturan/koneksi): grafik tetap memakai salinan browser
        console.warn("Gagal membaca riwayat:", e.message);
        setAlat([]);
      },
    );
  }, [aktif, rumahId, tanggal]);

  const kunci = kunciIsi(isi);
  const versi = useVersiLokal();
  const awalHari = Date.parse(`${tanggal}T00:00:00+07:00`);
  useEffect(() => {
    if (alat === null) return setHasil(null);
    let batal = false;
    lengkapiDess(tanggal, gabungLokal(alat, lokalHari(awalHari)), isi)
      .then((r) => !batal && setHasil(r))
      .catch((e) => console.warn("Gagal menyiapkan simulasi Dess:", e));
    return () => {
      batal = true;
    };
    // isi diwakili `kunci` supaya objek baru tiap render tidak memicu hitung ulang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alat, tanggal, kunci, versi]);

  return { awal: awalHari, baris: hasil?.baris ?? null, sumber: hasil?.sumber ?? null, tanggalData: hasil?.tanggalData ?? null };
}

/* ------------------------------ kejadian per rentang ------------------------------ */
const PUSH = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
/** 8 huruf pertama push-id Firebase adalah waktu pembuatannya, jadi rentang waktu bisa dipotong lewat kunci (tanpa indeks). */
export function awalanPushId(ts: number) {
  let s = "";
  for (let k = 0; k < 8; k++) {
    s = PUSH[ts % 64] + s;
    ts = Math.floor(ts / 64);
  }
  return s;
}

/**
 * Riwayat untuk halaman Riwayat Data: baris telemetri `muatHari` hari terakhir sampai akhir rentang
 * (minimal 7 hari untuk grafik batang), dan kejadian dalam rentang. Hari ini dimuat ulang tiap 60 detik.
 */
export function useRiwayat(aktif: boolean, awal: number, hari: number, isi: IsiDess) {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [baris, setBaris] = useState<Baris[] | null>(null);
  const [sumberHari, setSumberHari] = useState<Record<string, SumberHari | null>>({});
  const kunci = kunciIsi(isi);
  const [putaran, setPutaran] = useState(0);
  const akhir = awal + hari * HARI;
  const hariMuat = Math.max(hari, 7);
  const uji = isi.uji;

  useEffect(() => {
    const id = setInterval(() => setPutaran((x) => x + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // 1) Riwayat Firebase mentah per tanggal (hari ini dimuat ulang tiap 60 s)
  const [fb, setFb] = useState<{ tanggal: string[]; baris: Baris[][] } | null>(null);
  const versiData = useVersiData();
  useEffect(() => {
    if (!aktif || !db || !rumahId) return;
    let batal = false;
    const tanggal = daftarTanggal(akhir - hariMuat * HARI, hariMuat);
    Promise.all(
      tanggal.map((t) =>
        muatHari(rumahId, t).catch((e) => {
          // Gagal baca Firebase: tanggal ini tetap bisa memakai salinan browser
          console.warn("Gagal membaca riwayat:", e.message);
          return [] as Baris[];
        }),
      ),
    ).then((baris) => !batal && setFb({ tanggal, baris }));
    return () => {
      batal = true;
    };
  }, [aktif, rumahId, akhir, hariMuat, putaran, versiData]);

  // 2) Gabung salinan browser (SPEC 7.39), lalu isi hari kosong dengan simulasi Dess bila diizinkan
  const versi = useVersiLokal();
  useEffect(() => {
    if (!fb) return;
    let batal = false;
    Promise.all(fb.tanggal.map((t, k) => lengkapiDess(t, gabungLokal(fb.baris[k], lokalHari(Date.parse(`${t}T00:00:00+07:00`))), isi)))
      .then((semua) => {
        if (batal) return;
        setBaris(semua.flatMap((r) => r.baris));
        setSumberHari(Object.fromEntries(fb.tanggal.map((t, k) => [t, semua[k].sumber])));
      })
      .catch((e) => console.warn("Gagal menyiapkan riwayat:", e.message));
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fb, versi, kunci]);

  const log = useKejadian(aktif, awal, akhir, uji);
  return { baris, log, sumberHari };
}

/** Log kejadian Firebase (AUTO ON/OFF dari ESP32, perintah pengguna) dalam [awal, akhir). */
export function useKejadian(aktif: boolean, awal: number, akhir: number, uji: boolean) {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [log, setLog] = useState<LogEvent[] | null>(null);
  useEffect(() => {
    if (!aktif || !db || !rumahId) return;
    setLog(null);
    const q = query(ref(db, `rumah/${rumahId}/kejadian`), orderByKey(), startAt(awalanPushId(awal - MENIT)), endAt(awalanPushId(akhir) + "~"), limitToLast(2000));
    return onValue(
      q,
      (snap) => {
        const hasil: LogEvent[] = [];
        snap.forEach((anak) => {
          const l = kejadianKeLog(anak.val());
          if (l && l.ts >= awal && l.ts < akhir && (uji || !l.palsu)) hasil.push(l);
        });
        setLog(hasil.sort((a, b) => b.ts - a.ts));
      },
      (e) => {
        console.warn("Gagal membaca kejadian:", e.message);
        setLog([]);
      },
    );
  }, [aktif, rumahId, awal, akhir, uji]);
  return log;
}

/* ------------------------------ unduh CSV ------------------------------ */
const fmtWaktuWIB = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const angka = (x: number | undefined, d: number) => (x === undefined || !Number.isFinite(x) ? "" : x.toFixed(d));

/**
 * CSV riwayat per menit (Firebase + salinan browser), SPEC 7.39. Hanya data alat; hari yang diisi simulasi Dess tidak
 * ikut. Pemisah koma, desimal titik. `beban_w` = PZEM-004T bila firmware mengirim, selain itu taksiran rating kanal.
 */
export function csvBaris(baris: Baris[]): string {
  // SPEC 7.94: + limit, kuras (status aki dari firmware, untuk uji before-after). SPEC 7.92: + ac_w_rata (rata-rata daya AC PZEM 1 menit) dan chN_detik_nyala (lama nyala kanal dalam menit itu, dari on1..on3)
  const kepala = ["waktu_wib", "ts_ms", "aki_v", "aki_a", "aki_w", "tegangan_terbaca", "soc_pct", "sumber_w_terukur", "beban_w", "ac_w_rata", "ch1", "ch1_mode", "ch1_detik_nyala", "ch2", "ch2_mode", "ch2_detik_nyala", "ch3", "ch3_mode", "ch3_detik_nyala", "limit", "kuras", "asal", "data_uji"];
  const isi = [...baris]
    .sort((a, b) => a.ts - b.ts)
    .map((b) => {
      const ok = b.vOk !== false;
      return [
        fmtWaktuWIB.format(b.ts), b.ts, ok ? angka(b.v, 2) : "", angka(b.i, 3), ok ? angka(b.v * b.i, 2) : "", ok ? 1 : 0, angka(b.soc, 1),
        b.pvUkur ? angka(b.pv_w, 1) : "", angka(b.load_w, 1), angka(b.acW, 1),
        ...CHANNEL_IDS.flatMap((k) => [b.on[k] ? 1 : 0, b.auto[k] ? "AUTO" : "MANUAL", b.porsiOn ? Math.round(b.porsiOn[k] * 60) : ""]),
        b.limit === undefined ? "" : b.limit ? 1 : 0, b.kuras === undefined ? "" : b.kuras ? 1 : 0,
        b.asal ?? "firebase", b.palsu ? 1 : 0,
      ].join(",");
    });
  return [kepala.join(","), ...isi].join("\n");
}

/** CSV log kejadian, waktu WIB. */
export function csvLog(logs: LogEvent[]): string {
  const kutip = (x: string) => (/[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);
  return ["waktu_wib,kanal,kejadian,sumber", ...[...logs].sort((a, b) => a.ts - b.ts).map((l) => [fmtWaktuWIB.format(l.ts), l.channel, kutip(l.event), l.source].join(","))].join("\n");
}

/* ------------------------------ olah data ------------------------------ */
/** Rata-rata per slot. Slot tanpa baris → null (grafik bolong). */
function rataSlot<K extends string>(baris: Baris[], awal: number, slotMs: number, jumlah: number, ambil: (b: Baris) => Record<K, number>) {
  const jml = new Array<number>(jumlah).fill(0);
  const total: Record<string, number>[] = Array.from({ length: jumlah }, () => ({}));
  for (const b of baris) {
    const k = Math.floor((b.ts - awal) / slotMs);
    if (k < 0 || k >= jumlah) continue;
    jml[k]++;
    for (const [n, x] of Object.entries(ambil(b)) as [string, number][]) total[k][n] = (total[k][n] ?? 0) + x;
  }
  return total.map((t, k) => (jml[k] ? (Object.fromEntries(Object.entries(t).map(([n, x]) => [n, x / jml[k]])) as Record<K, number>) : null));
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

export interface TitikHarian {
  hour: number;
  /** daya aki terukur INA226 (v × i): + mengisi, − menyuplai (SPEC 7.28, menggantikan taksiran panel) */
  aki: number | null;
  konsumsi: number | null;
  /** daya sumber terukur INA226 #2 (SPEC 7.29); null bila slot tanpa baris terukur */
  sumberW: number | null;
}
/** Kurva 24 jam untuk Beranda: rata-rata per `menitSlot` menit, x = jam desimal WIB (titik tengah slot). */
export function kurvaHarian(baris: Baris[], awal: number, menitSlot = 15): TitikHarian[] {
  const jumlah = (24 * 60) / menitSlot;
  // Sumber dirata-rata terpisah: hanya baris yang benar-benar diukur INA226 #2
  const sumber = rataSlot(baris.filter((b) => b.pvUkur), awal, menitSlot * MENIT, jumlah, (b) => ({ w: b.pv_w }));
  // SPEC 7.39: daya aki (v × i) hanya dari baris yang tegangannya terbaca (VBS 0 V → bukan 0 W)
  const aki = rataSlot(baris.filter((b) => b.vOk !== false), awal, menitSlot * MENIT, jumlah, (b) => ({ w: b.v * b.i }));
  return rataSlot(baris, awal, menitSlot * MENIT, jumlah, (b) => ({ load: b.load_w })).map((s, k) => ({
    hour: ((k + 0.5) * menitSlot) / 60,
    aki: aki[k] ? r1(aki[k]!.w) : null,
    konsumsi: s ? r1(s.load) : null,
    sumberW: sumber[k] ? r1(sumber[k]!.w) : null,
  }));
}

/**
 * Rata-rata V & I untuk rentang [mulai, akhir) sekitar `titik` titik, dipakai saat grafik Riwayat diperbesar.
 * Slot minimal 2 menit: baris ESP32 tiap ±60 s tidak selalu tepat, slot 1 menit bisa kosong dan grafik putus-putus.
 */
export function sampelVI(baris: Baris[], mulai: number, akhir: number, keX: (ts: number) => number, titik = 300): HistorySample[] {
  const slotMs = Math.max(2 * MENIT, Math.ceil((akhir - mulai) / titik / MENIT) * MENIT);
  return slotVI(baris, mulai, slotMs, Math.ceil((akhir - mulai) / slotMs), keX);
}

/** V dari baris bertegangan terbaca saja, I dari semua baris (SPEC 7.39): VBS 0 V tidak digambar sebagai 0 V. */
function slotVI(baris: Baris[], mulai: number, slotMs: number, jumlah: number, keX: (ts: number) => number): HistorySample[] {
  const v = rataSlot(baris.filter((b) => b.vOk !== false), mulai, slotMs, jumlah, (b) => ({ v: b.v }));
  return rataSlot(baris, mulai, slotMs, jumlah, (b) => ({ i: b.i })).map((s, k) => ({
    t: keX(mulai + (k + 0.5) * slotMs),
    v: v[k] ? r2(v[k]!.v) : null,
    i: s ? r2(s.i) : null,
  }));
}

/** Energi (Wh) yang dialihkan CSTC per kanal: rating kanal × menit menyala dalam mode AUTO. */
/**
 * Energi dialihkan 1 menit dari PZEM-004T (SPEC 7.74). PZEM hanya mengukur TOTAL ketiga beban, jadi menit dihitung bila ada
 * relai menyala dan SEMUA relai yang menyala dalam mode AUTO (dinyalakan firmware). Menit campuran MANUAL tidak dihitung.
 * Hasil: Wh, 0 bila tidak dihitung, NaN bila menit itu dihitung tetapi PZEM tidak terbaca.
 */
function whPzem(b: Baris) {
  const nyala = CHANNEL_IDS.filter((k) => b.on[k]);
  if (!nyala.length || nyala.some((k) => !b.auto[k])) return 0;
  return b.acW !== undefined ? b.acW / 60 : NaN;
}

/** Ringkasan satu kanal dalam satu hari (SPEC 7.45). */
export interface RingkasKanal {
  /** berapa kali menyala: perubahan mati → menyala (baris pertama hari itu yang menyala dihitung 1) */
  nyala: number;
  /** lama menyala (menit, semua mode), dari baris riwayat per menit */
  menit: number;
  /**
   * lama menyala dalam DETIK (SPEC 7.75): tiap rentang menyala di riwayat per menit dipertajam dengan jam kejadian ON/OFF
   * kanal itu di Log Kejadian (tercatat sampai detik); rentang tanpa kejadian yang cocok tetap dihitung 60 s per menit
   */
  detik: number;
}
export interface RingkasHari {
  awal: number;
  label: string;
  kanal: Record<ChannelId, RingkasKanal>;
  /** energi dialihkan (Wh, 0,1) dari daya terukur PZEM-004T selama relai AUTO menyala (SPEC 7.74) */
  totalWh: number;
  /** menit relai AUTO menyala tanpa data PZEM (tidak ikut totalWh) */
  menitTanpaPzem: number;
  /** jumlah baris (menit) data alat hari itu; 0 = tidak ada data */
  nBaris: number;
}
const r1e = (x: number) => Math.round(x * 10) / 10;
const EV_NYALA = new Set<LogEvent["event"]>(["AUTO ON", "MANUAL ON"]);
const EV_MATI = new Set<LogEvent["event"]>(["AUTO OFF", "MANUAL OFF"]);
const JEDA_SEGMEN = 3 * MENIT;

/**
 * Lama menyala satu kanal (detik, SPEC 7.75). Rentang menyala diambil dari baris per menit (jeda > 3 menit = rentang baru),
 * lalu awal & akhirnya diganti jam kejadian ON / OFF terdekat (±3 menit) bila ada. Rentang yang masih menyala sampai baris
 * terakhir dan baris itu baru (< 3 menit) dihitung sampai sekarang.
 */
function detikMenyala(baris: Baris[], k: ChannelId, log: LogEvent[] | undefined, kini: number) {
  const kode = CHANNEL_META[k].code;
  const ev = (log ?? []).filter((l) => l.channel === kode).sort((a, b) => a.ts - b.ts);
  // n = menit menyala. Firmware 14 Nov 2026 mengirim lama nyala per menit (on1..on3), jadi menit yang hanya sebagian
  // menyala dihitung sebagian (SPEC 7.92). Baris firmware lama tanpa on1..on3 tetap dihitung 1 menit penuh.
  const porsi = (b: Baris) => b.porsiOn?.[k] ?? 1;
  const segmen: { a: Baris; z: Baris; n: number }[] = [];
  let cur: { a: Baris; z: Baris; n: number } | null = null;
  for (const b of baris) {
    if (b.on[k] || (b.porsiOn?.[k] ?? 0) > 0) {
      if (cur && b.ts - cur.z.ts <= JEDA_SEGMEN) {
        cur.z = b;
        cur.n += porsi(b);
      } else {
        if (cur) segmen.push(cur);
        cur = { a: b, z: b, n: porsi(b) };
      }
    } else if (cur) {
      segmen.push(cur);
      cur = null;
    }
  }
  if (cur) segmen.push(cur);
  const terakhir = baris[baris.length - 1];
  let total = 0;
  for (const s of segmen) {
    const on = ev.find((l) => EV_NYALA.has(l.event) && l.ts >= s.a.ts - JEDA_SEGMEN && l.ts <= s.a.ts + MENIT);
    const mulai = on?.ts;
    const off = ev.find((l) => EV_MATI.has(l.event) && l.ts > (mulai ?? s.a.ts - JEDA_SEGMEN) && l.ts >= s.z.ts - MENIT && l.ts <= s.z.ts + JEDA_SEGMEN);
    const masihNyala = s.z === terakhir && kini - s.z.ts < JEDA_SEGMEN;
    if (mulai !== undefined && off) total += (off.ts - mulai) / 1000;
    else if (mulai !== undefined && masihNyala) total += Math.max(0, kini - mulai) / 1000;
    else total += s.n * 60;
  }
  return Math.round(total);
}

/**
 * Satu-satunya rumus energi dialihkan & jumlah nyala (SPEC 7.45), dipakai grafik Riwayat Data DAN kartu Ringkasan di
 * Beranda supaya angkanya selalu sama. Satu baris riwayat = 1 menit. `log` (opsional) = Log Kejadian untuk lama menyala
 * sampai detik (SPEC 7.75).
 */
export function ringkasEnergi(semua: Baris[], awal: number, akhir = awal + HARI, log?: LogEvent[]): Omit<RingkasHari, "label" | "awal"> {
  const baris = semua.filter((b) => Number.isFinite(b.ts) && b.ts >= awal && b.ts < akhir).sort((a, b) => a.ts - b.ts);
  const kanal = Object.fromEntries(
    CHANNEL_IDS.map((k) => {
      let nyala = 0;
      let menit = 0;
      let sebelum: Baris | undefined;
      for (const b of baris) {
        if (b.on[k]) {
          menit++;
          if (!sebelum?.on[k]) nyala++;
        }
        sebelum = b;
      }
      return [k, { nyala, menit, detik: detikMenyala(baris, k, log, Math.min(sekarang(), akhir)) }];
    }),
  ) as Record<ChannelId, RingkasKanal>;
  let wh = 0;
  let menitTanpaPzem = 0;
  for (const b of baris) {
    const x = whPzem(b);
    if (Number.isNaN(x)) menitTanpaPzem++;
    else wh += x;
  }
  return { kanal, totalWh: r1e(wh), menitTanpaPzem, nBaris: baris.length };
}

/** Bentuk `History` yang sama dengan data tiruan, supaya halaman Riwayat Data tidak perlu dua versi. */
export function susunRiwayat(semua: Baris[], awal: number, hari: number, logs: LogEvent[]): History & { rincian: RingkasHari[] } {
  const akhir = awal + hari * HARI;
  const single = hari === 1;
  const satuan = single ? 3600_000 : HARI; // x dalam jam (1 hari) atau hari (beberapa hari)
  const keX = (ts: number) => (ts - awal) / satuan;
  const baris = semua.filter((b) => Number.isFinite(b.ts) && b.ts >= awal && b.ts < akhir).sort((a, b) => a.ts - b.ts);

  // V & I: 5 menit (1 hari), 30 menit (≤ 7 hari), 2 jam (lebih panjang)
  const slotMs = (single ? 5 : hari <= 7 ? 30 : 120) * MENIT;
  const samples = slotVI(baris, awal, slotMs, Math.ceil((hari * HARI) / slotMs), keX);

  // Timeline kanal: potong segmen bila relai OFF atau ada jeda > 3 menit (alat mati)
  const segments: Segments = { ch1: [], ch2: [], ch3: [] };
  for (const k of CHANNEL_IDS) {
    let mulai: number | null = null;
    let sebelum = 0;
    for (const b of baris) {
      if (mulai !== null && (!b.on[k] || b.ts - sebelum > 3 * MENIT)) {
        segments[k].push([keX(mulai), keX(sebelum + MENIT)]);
        mulai = null;
      }
      if (b.on[k] && mulai === null) mulai = b.ts;
      sebelum = b.ts;
    }
    if (mulai !== null) segments[k].push([keX(mulai), keX(sebelum + MENIT)]);
  }

  // Batang energi per hari: minimal 7 hari terakhir sampai akhir rentang
  const hariBatang = Math.max(hari, 7);
  const awalBatang = akhir - hariBatang * HARI;
  const rincian: RingkasHari[] = Array.from({ length: hariBatang }, (_, d) => {
    const a = awalBatang + d * HARI;
    return { awal: a, label: hariBatang > 14 ? fmtDate(a + 12 * 3600_000).split(" ")[0] : fmtDate(a + 12 * 3600_000), ...ringkasEnergi(semua, a, a + HARI, logs) };
  });
  const bars = rincian.map((r) => ({ label: r.label, wh: r.totalWh }));

  return { days: hari, startTs: awal, domain: single ? [0, 24] : [0, hari], samples, segments, bars, logs, rincian };
}
