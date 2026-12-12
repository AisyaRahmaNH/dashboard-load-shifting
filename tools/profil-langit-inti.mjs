// Inti profil langit (SPEC.md 5.3, 7.7, 7.8). Murni, tanpa akses file: dipakai ESP32 palsu (Node, lewat
// tools/profil-langit.mjs) DAN dashboard (browser, src/services/hariDess.ts). Satu rumus untuk keduanya.
//   Daya panel = kapasitas panel × potensi langit cerah bulan itu (W/kWp) × indeks langit (awan) hari itu.
// Data: data/profil-langit-bulanan.csv + data/indeks-langit-15menit.csv (hasil olah data Dess Monitor rumah studi
// kasus Juli 2026). Hanya Juli 2026 yang tersedia, jadi tanggal di bulan lain memakai hari Juli terdekat.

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

/** Elevasi matahari (derajat), rumus NOAA. */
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
  // 2) Per nomor bulan 1–12: pakai profil yang lengkap (≥ 40 slot siang); bulan tanpa profil = rata-rata bulan
  //    sebelum & sesudahnya yang ada datanya (dengan data Juli saja, semua bulan memakai profil Juli).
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
 * bila bulan itu tak punya data, bulan terdekat yang punya data (Juli 2026).
 */
export function tanggalData(profil, tanggalSim) {
  if (profil.indeks.has(tanggalSim)) return tanggalSim;
  const n = Number(tanggalSim.slice(5, 7));
  const hari = Number(tanggalSim.slice(8, 10));
  for (const j of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6]) {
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

/** Keadaan CSTC v2 yang dibawa dari satu langkah ke langkah berikutnya. */
export function buatKeadaanCstc() {
  return { proteksi: false, protSejak: null, limitSejak: null, kurasSejak: null, dataTerakhir: null, kunciSampai: { ch1: 0, ch2: 0, ch3: 0 } };
}

/**
 * Satu evaluasi CSTC v2 (SPEC.md bagian 4; docs/integrasi-sistem.pdf panel G). Satu algoritma untuk ESP32 palsu,
 * simulasi dashboard, dan acuan firmware.
 *   st     keadaan dari buatKeadaanCstc() (diubah di sini)
 *   kanal  { ch1: {mode:"AUTO"|"MANUAL", on, want}, ... } (diubah di sini)
 *   x      { t: detik monoton, jam: jam desimal WIB, v, i, adaData: false bila INA226 tidak terbaca }
 *   P      { floatV, kurasA, protV, waitSec, jamMulai, jamSelesai, prioritas, kunciS=600, protS=10, failS=10 }
 * Mengembalikan kejadian [[kanal, jenis], …] untuk dicatat.
 */
export function langkahCstcV2(st, kanal, x, P) {
  const kej = [];
  const auto = P.prioritas.filter((k) => kanal[k].mode === "AUTO");
  const lepasAuto = () => auto.forEach((k) => kanal[k].on && ((kanal[k].on = false), kej.push([k, "AUTO OFF"])));

  // 0 · Fail-safe: tidak ada data INA226 > 10 s → kanal AUTO OFF
  if (x.adaData !== false) st.dataTerakhir = x.t;
  if (st.dataTerakhir === null || x.t - st.dataTerakhir > (P.failS ?? 10)) {
    lepasAuto();
    return kej;
  }
  // 1 · Proteksi: V ≤ protV selama 10 s → SEMUA OFF (termasuk MANUAL); lepas di ≥ protV + 0,5 V
  if (!st.proteksi) {
    if (x.v <= P.protV) {
      st.protSejak ??= x.t;
      if (x.t - st.protSejak >= (P.protS ?? 10)) {
        st.proteksi = true;
        kej.push(["semua", "Proteksi aktif"]);
      }
    } else st.protSejak = null;
  } else if (x.v >= P.protV + 0.5) {
    st.proteksi = false;
    st.protSejak = null;
    kej.push(["semua", "Proteksi selesai"]);
  }
  if (st.proteksi) {
    KANAL.forEach((k) => (kanal[k].on = false));
    return kej;
  }
  KANAL.forEach((k) => kanal[k].mode === "MANUAL" && (kanal[k].on = !!kanal[k].want));

  // 2 · Di luar jendela → kanal AUTO OFF (cadangan malam)
  if (x.jam < P.jamMulai || x.jam >= P.jamSelesai) {
    lepasAuto();
    st.limitSejak = st.kurasSejak = null;
    return kej;
  }
  // 3 · SCC membatasi bertahan waitSec → +1 kanal; 4 · kuras bertahan waitSec → −1 kanal, kunci 10 menit
  const limit = x.v >= P.floatV - 0.1 && Math.abs(x.i) <= 0.15;
  const kuras = x.i < -P.kurasA;
  st.limitSejak = limit ? (st.limitSejak ?? x.t) : null;
  st.kurasSejak = kuras ? (st.kurasSejak ?? x.t) : null;
  if (limit && x.t - st.limitSejak >= P.waitSec) {
    const k = auto.find((c) => !kanal[c].on && x.t >= st.kunciSampai[c]);
    if (k) {
      kanal[k].on = true;
      kej.push([k, "AUTO ON"]);
    }
    st.limitSejak = x.t; // kanal berikutnya hanya bila SCC masih membatasi selama waitSec lagi
  } else if (kuras && x.t - st.kurasSejak >= P.waitSec) {
    const k = [...auto].reverse().find((c) => kanal[c].on);
    if (k) {
      kanal[k].on = false;
      st.kunciSampai[k] = x.t + (P.kunciS ?? 600);
      kej.push([k, "AUTO OFF"]);
    }
    st.kurasSejak = x.t;
  }
  return kej; // 5 · Tahan
}

/**
 * Simulasi purwarupa untuk deret daya panel apa pun: fisika aki kasar yang sama dengan ESP32 palsu + CSTC v2,
 * tanpa angka acak. `pvPada(ts)` → { pv, k?, tanggalData? }. Juga menghitung aki TANPA beban fleksibel (`socTanpa`)
 * dan energi terbuang (W) dengan CSTC (`terbuang`) dan tanpa CSTC (`terbuangTanpa`).
 */
export function simulasikanDeret(pvPada, awalTs, durasiS, o = {}) {
  const langkah = o.langkahS ?? 60;
  const P = {
    floatV: o.floatV ?? 13.6,
    kurasA: o.kurasA ?? 0.5,
    protV: o.protV ?? 11.9,
    waitSec: o.tungguS ?? 60,
    jamMulai: o.jamMulai ?? 7.5,
    jamSelesai: o.jamSelesai ?? 15.75,
    prioritas: o.prioritas ?? KANAL,
    kunciS: 600,
    protS: 10,
  };
  const dtJam = langkah / 3600;
  let soc = o.socAwal ?? 0.8;
  let socTanpa = soc;
  const st = buatKeadaanCstc();
  const kanal = Object.fromEntries(KANAL.map((k) => [k, { mode: "AUTO", on: false, want: false }]));
  const hasil = [];
  for (let t = 0; t < durasiS; t += langkah) {
    const ts = awalTs + t * 1000;
    const d = pvPada(ts);
    const terbuangTanpa = socTanpa >= 0.999 ? d.pv : 0;
    socTanpa = Math.min(1, socTanpa + (d.pv * dtJam) / KAPASITAS_WH);
    const nyala = KANAL.filter((k) => kanal[k].on);
    const rating = nyala.reduce((a, k) => a + WATT[k], 0);
    const surplus = d.pv - (rating / 0.9 + (nyala.length ? 4 : 0));
    const ocv = 11.95 + 0.85 * soc;
    let v;
    let i;
    let terbuang = 0;
    if (soc >= 0.999 && surplus >= 0) {
      i = 0;
      v = P.floatV;
      terbuang = surplus;
    } else {
      i = surplus / ocv;
      v = i > 0 ? Math.min(P.floatV, ocv + 0.55 + 0.1 * i) : ocv + 0.08 * i;
      soc = Math.min(1, Math.max(0, soc + (i * v * dtJam) / KAPASITAS_WH));
    }
    const limit = v >= P.floatV - 0.1 && Math.abs(i) <= 0.15;
    const kuras = i < -P.kurasA;
    const on = { ch1: kanal.ch1.on, ch2: kanal.ch2.on, ch3: kanal.ch3.on };
    hasil.push({ ts, v, i, p: v * i, pv: d.pv, beban: rating, soc, socTanpa, limit, kuras, proteksi: st.proteksi, on, k: d.k ?? 1, tanggalData: d.tanggalData ?? null, terbuang, terbuangTanpa });
    const b = bagianSim(ts);
    langkahCstcV2(st, kanal, { t, jam: b.menit / 60, v, i }, P);
  }
  return hasil;
}

/** Satu hari penuh (00.00–24.00 WIB) dengan cuaca asli Dess tanggal itu. Dipakai grafik & replay dashboard. */
export function simulasikanHari(profil, tanggal, o = {}) {
  const wp = o.wp ?? 50;
  return simulasikanDeret((ts) => dayaPanel(profil, ts, wp), Date.parse(`${tanggal}T00:00:00+07:00`), 86400, o);
}
