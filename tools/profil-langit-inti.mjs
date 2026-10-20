// Inti profil langit (SPEC.md 5.3, 7.7, 7.8). Murni, tanpa akses file: dipakai ESP32 palsu (Node, lewat
// tools/profil-langit.mjs) DAN dashboard (browser, src/services/hariDess.ts). Satu rumus untuk keduanya.
//   Daya panel = kapasitas panel × potensi langit cerah bulan itu (W/kWp) × indeks langit (awan) hari itu.
// Data: data/profil-langit-bulanan.csv + data/indeks-langit-15menit.csv (hasil data/profil_langit.py dari data
// Dess Monitor rumah studi kasus 1 Agu 2025 – 31 Agu 2026).

const SLOT = 15; // menit
const N_SLOT = (24 * 60) / SLOT;
const LAT = -7.8;
const LON = 110.37; // kota Yogyakarta
const WIB = 7 * 3600_000;

function bacaCsv(teks) {
  const [kepala, ...baris] = teks.trim().split(/\r?\n/);
  const kolom = kepala.split(",");
  return baris.map((b) => Object.fromEntries(b.split(",").map((v, i) => [kolom[i], v])));
}
const slotDari = (jam) => {
  const [h, m] = jam.split(":").map(Number);
  return (h * 60 + m) / SLOT;
};

/** Bagian waktu WIB dari ms Unix: tanggal "YYYY-MM-DD", nomor bulan, menit sejak 00.00, hari dalam tahun. */
export function bagianSim(ts) {
  const d = new Date(ts + WIB);
  const tanggal = d.toISOString().slice(0, 10);
  const awalTahun = Date.UTC(d.getUTCFullYear(), 0, 1);
  return {
    tanggal,
    bulan: d.getUTCMonth() + 1,
    menit: d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60,
    hariKe: Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - awalTahun) / 86400_000) + 1,
  };
}

/** Elevasi matahari (derajat), rumus NOAA, sama dengan data/profil_langit.py. */
export function elevasiMatahari(ts) {
  const { hariKe, menit } = bagianSim(ts);
  const jam = menit / 60;
  const g = ((2 * Math.PI) / 365) * (hariKe - 1 + (jam - 12) / 24);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dekl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const sudutJam = ((menit + eqtime + 4 * LON - 60 * 7) / 4 - 180) * (Math.PI / 180);
  const lat = LAT * (Math.PI / 180);
  const cosZen = Math.sin(lat) * Math.sin(dekl) + Math.cos(lat) * Math.cos(dekl) * Math.cos(sudutJam);
  return 90 - (Math.acos(Math.max(-1, Math.min(1, cosZen))) * 180) / Math.PI;
}

/** Interpolasi linier antar titik tengah slot (menit 7,5; 22,5; …) supaya kurva halus, bukan bertangga. */
function antarSlot(arr, menit) {
  const x = (menit - SLOT / 2) / SLOT;
  const i = Math.floor(x);
  const a = arr[Math.max(0, Math.min(N_SLOT - 1, i))];
  const b = arr[Math.max(0, Math.min(N_SLOT - 1, i + 1))];
  return a + (b - a) * (x - i);
}

/** Isi slot kosong (NaN) dengan interpolasi linier; ujung diperpanjang. Mengembalikan jumlah slot asli. */
function isiCelah(arr, siang) {
  const ada = [];
  siang.forEach((s) => Number.isFinite(arr[s]) && ada.push(s));
  if (!ada.length) return 0;
  for (const s of siang) {
    if (Number.isFinite(arr[s])) continue;
    const kiri = ada.filter((x) => x < s).pop();
    const kanan = ada.find((x) => x > s);
    arr[s] = kiri === undefined ? arr[kanan] : kanan === undefined ? arr[kiri] : arr[kiri] + ((arr[kanan] - arr[kiri]) * (s - kiri)) / (kanan - kiri);
  }
  return ada.length;
}

/** Bangun profil dari isi teks kedua CSV. */
export function buatProfilLangit(teksBulanan, teksIndeks) {
  // 1) Potensi langit cerah per bulan data ("YYYY-MM") → array 96 slot (W/kWp)
  const perBulanData = new Map();
  for (const r of bacaCsv(teksBulanan)) {
    if (!perBulanData.has(r.bulan)) perBulanData.set(r.bulan, new Float64Array(N_SLOT));
    perBulanData.get(r.bulan)[slotDari(r.jam)] = Number(r.potensi_w_per_kwp);
  }
  // 2) Per nomor bulan 1–12: pakai profil yang lengkap (≥ 40 slot siang). Agu–Sep 2025 tidak lengkap; bulan
  //    tanpa profil lengkap = rata-rata bulan sebelum & sesudahnya (posisi matahari di antara keduanya).
  const lengkap = new Map();
  for (const [b, arr] of perBulanData) if (arr.filter((x) => x > 0).length >= 40) lengkap.set(Number(b.slice(5)), { arr, sumber: b });
  const potensi = new Map();
  for (let n = 1; n <= 12; n++) {
    if (lengkap.has(n)) {
      potensi.set(n, lengkap.get(n));
      continue;
    }
    const cari = (arah) => {
      for (let j = 1; j < 12; j++) {
        const m = ((n - 1 + arah * j + 12) % 12) + 1;
        if (lengkap.has(m)) return lengkap.get(m);
      }
    };
    const a = cari(-1);
    const b = cari(1);
    potensi.set(n, { arr: a.arr.map((x, i) => (x + b.arr[i]) / 2), sumber: `rata-rata ${a.sumber} & ${b.sumber}` });
  }

  // 3) Indeks langit per tanggal → array 96 slot; celah diisi; hari dengan < 60 % slot siang berisi dibuang
  const kMentah = new Map();
  for (const r of bacaCsv(teksIndeks)) {
    if (!kMentah.has(r.tanggal)) kMentah.set(r.tanggal, new Float64Array(N_SLOT).fill(NaN));
    if (r.k !== "") kMentah.get(r.tanggal)[slotDari(r.jam)] = Number(r.k);
  }
  const indeks = new Map();
  const hariPerBulan = new Map();
  for (const [t, arr] of kMentah) {
    const n = Number(t.slice(5, 7));
    const siang = [...potensi.get(n).arr.keys()].filter((s) => potensi.get(n).arr[s] > 0);
    if (isiCelah(arr, siang) < 0.6 * siang.length) continue;
    indeks.set(t, arr);
    if (!hariPerBulan.has(n)) hariPerBulan.set(n, []);
    hariPerBulan.get(n).push(t);
  }
  for (const daftar of hariPerBulan.values()) daftar.sort();
  return { potensi, indeks, hariPerBulan };
}

/**
 * Tanggal data untuk tanggal simulasi: tanggal yang sama bila ada; bila tidak, hari terdekat di bulan yang sama;
 * bila bulan itu tak punya data (Sep 2025), bulan terdekat (Agu/Okt).
 */
export function tanggalData(profil, tanggalSim) {
  if (profil.indeks.has(tanggalSim)) return tanggalSim;
  const n = Number(tanggalSim.slice(5, 7));
  const hari = Number(tanggalSim.slice(8, 10));
  for (const j of [0, -1, 1, -2, 2, -3, 3]) {
    const daftar = profil.hariPerBulan.get(((n - 1 + j + 12) % 12) + 1);
    if (!daftar?.length) continue;
    return daftar.reduce((terbaik, t) => (Math.abs(Number(t.slice(8, 10)) - hari) < Math.abs(Number(terbaik.slice(8, 10)) - hari) ? t : terbaik), daftar[0]);
  }
  return null;
}

/** Daya panel (W) pada jam simulasi `ts` untuk panel `wp` Wp, beserta komponennya untuk dicatat. */
export function dayaPanel(profil, ts, wp) {
  const { tanggal, bulan, menit } = bagianSim(ts);
  const pot = Math.max(0, antarSlot(profil.potensi.get(bulan).arr, menit)); // W/kWp
  const td = tanggalData(profil, tanggal);
  const arrK = td ? profil.indeks.get(td) : null;
  const kMentah = arrK ? antarSlot(arrK, menit) : 1;
  const k = Number.isFinite(kMentah) ? Math.max(0, kMentah) : 1;
  return { pv: (wp / 1000) * pot * k, potensi: pot, k, elevasi: elevasiMatahari(ts), tanggalData: td };
}

const KANAL = ["ch1", "ch2", "ch3"];
const WATT = { ch1: 25, ch2: 25, ch3: 10 };
const KAPASITAS_WH = 324;

/**
 * Simulasi purwarupa satu hari penuh (00.00–24.00 WIB) dengan cuaca asli tanggal itu: fisika aki kasar yang sama
 * dengan ESP32 palsu + CSTC aturan "lama" (SPEC 4), tanpa angka acak. Dipakai grafik dashboard untuk hari tanpa
 * riwayat alat. `socTanpa` = aki tanpa beban fleksibel (untuk "energi terbuang sebelum").
 */
export function simulasikanHari(profil, tanggal, o = {}) {
  const wp = o.wp ?? 50;
  const langkah = o.langkahS ?? 60;
  const floatV = o.floatV ?? 13.6;
  const kurasA = o.kurasA ?? 0.5;
  const protV = o.protV ?? 11.9;
  const tungguS = o.tungguS ?? 600;
  const mulai = o.jamMulai ?? 9;
  const selesai = o.jamSelesai ?? 15.5;
  const prioritas = o.prioritas ?? KANAL;
  const dtJam = langkah / 3600;
  let soc = o.socAwal ?? 0.8;
  let socTanpa = soc;
  let proteksi = false;
  let berikut = 0;
  const on = { ch1: false, ch2: false, ch3: false };
  const awal = Date.parse(`${tanggal}T00:00:00+07:00`);
  const hasil = [];
  for (let t = 0; t < 86400; t += langkah) {
    const ts = awal + t * 1000;
    const d = dayaPanel(profil, ts, wp);
    socTanpa = Math.min(1, socTanpa + (d.pv * dtJam) / KAPASITAS_WH);
    const nyala = KANAL.filter((k) => on[k]);
    const rating = nyala.reduce((a, k) => a + WATT[k], 0);
    const surplus = d.pv - (rating / 0.9 + (nyala.length ? 4 : 0));
    const ocv = 11.95 + 0.85 * soc;
    let v;
    let i;
    if (soc >= 0.999 && surplus >= 0) {
      i = 0;
      v = floatV;
    } else {
      i = surplus / ocv;
      v = i > 0 ? Math.min(floatV, ocv + 0.55 + 0.1 * i) : ocv + 0.08 * i;
      soc = Math.min(1, Math.max(0, soc + (i * v * dtJam) / KAPASITAS_WH));
    }
    const limit = v >= floatV - 0.1 && Math.abs(i) < 0.15;
    const kuras = i < -kurasA;
    hasil.push({ ts, v, i, p: v * i, pv: d.pv, beban: rating, soc, socTanpa, limit, kuras, proteksi, on: { ...on }, k: d.k, tanggalData: d.tanggalData });

    // CSTC aturan "lama" (SPEC 4), sama dengan ESP32 palsu
    if (!proteksi && v <= protV) {
      proteksi = true;
      KANAL.forEach((k) => (on[k] = false));
    } else if (proteksi && v >= protV + 0.3) proteksi = false;
    if (proteksi || t < berikut) continue;
    const jam = t / 3600;
    let k = null;
    if (kuras) {
      k = [...prioritas].reverse().find((x) => on[x]) ?? null;
      if (k) on[k] = false;
    } else if (jam >= mulai && jam < selesai && (limit || (prioritas.some((x) => on[x]) && i >= 0))) {
      k = prioritas.find((x) => !on[x]) ?? null;
      if (k) on[k] = true;
    }
    if (k) berikut = t + tungguS;
  }
  return hasil;
}
