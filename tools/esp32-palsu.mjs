// ESP32 palsu: meniru firmware sesuai kontrak di SPEC.md (bagian 4 logika CSTC, 5.1 topik MQTT,
// 5.2 struktur Firebase). Dipakai untuk menguji dashboard sebelum alat sungguhan siap.
//
// Jalankan:  npm run esp32-palsu          (butuh .env.local + .env.esp32, lihat tools/esp32-palsu.env.example)
// Uji cepat: npm run esp32-palsu -- --uji (tanpa internet, hanya mencetak simulasi 120 langkah)
// Tanpa simpan (bawaan): data hanya lewat MQTT ke dashboard, Firebase & CSV tidak ditulis. Simpan: npm run esp32-palsu -- --simpan
// Uji kecepatan nyata: npm run esp32-palsu -- --uji --nyata (tanpa internet, 1 langkah tiap 2 detik, ×1, terus
//   sampai q / Ctrl+C; awan tebal dipaksa di langkah ke-75 seperti --uji)
// Bandingkan aturan CSTC: npm run esp32-palsu -- --bandingkan  (tanpa internet, tabel angka, SPEC bagian 9)
//
// ATURAN (di .env.esp32): "v2" = CSTC v2 (SPEC bagian 4, bawaan; langkahCstcV2 di tools/profil-langit-inti.mjs,
//   sama dengan twin dashboard & acuan firmware); "lama" = aturan sebelum 20 Okt 2026, hanya untuk pembanding.
// Telemetri tiap 2 s + kolom PZEM-004T tiruan (ac_v, ac_w, ac_kwh, ac_pf) + pv_w/load_w (SPEC 5.1). Parameter CSTC
// dibaca dari Firebase `pengaturan` dan dari MQTT `config` (retained, dikirim dashboard saat admin Simpan).
//
// SIMULASI=profil (di .env.esp32): matahari, musim, dan awan dari data Dess asli (tools/profil-langit.mjs) pada
//   TANGGAL_SIMULASI + JAM_SIMULASI, dipercepat PERCEPAT×. Riwayat & kejadian ditulis ke hasil-simulasi/*.csv,
//   BUKAN ke Firebase (supaya tidak tercampur data alat asli). Jam simulasi dikirim di topik MQTT `simulasi`
//   untuk badge dashboard (SPEC 5.1); `ts` telemetri tetap jam asli.
import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mqtt from "mqtt";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { get, getDatabase, onValue, push, ref, serverTimestamp, set } from "firebase/database";
import { bagianSim, buatKeadaanCstc, dayaPanel, langkahCstcV2, muatProfilLangit } from "./profil-langit.mjs";

const UJI = process.argv.includes("--uji");
const NYATA = process.argv.includes("--nyata"); // kecepatan nyata (×1), terutama untuk --uji
// Bawaan TIDAK menyimpan apa pun (Firebase riwayat/kejadian, CSV): hanya untuk melihat & menguji dashboard (4 Nov 2026).
// --simpan = perilaku lama: riwayat & kejadian ke Firebase (palsu:true), atau ke CSV di mode SIMULASI=profil.
const SIMPAN = process.argv.includes("--simpan");
const BANDINGKAN = process.argv.includes("--bandingkan");
for (const f of [".env.local", ".env.esp32"]) {
  try {
    process.loadEnvFile(f);
  } catch {
    /* file belum ada: ditangani di bawah */
  }
}
const env = process.env;
const angka = (k, d) => (env[k] ? Number(env[k]) : d);

const PREFIX = env.MQTT_PREFIX || "lsh/a02-demo";
const KANAL = ["ch1", "ch2", "ch3"];
const WATT = { ch1: 25, ch2: 25, ch3: 10 }; // pompa, pemanas, LED (SPEC bagian 3)
const KAPASITAS_WH = 324; // 3 × 12 V 9 Ah
const LANGKAH_S = 2; // telemetri MQTT tiap 2 detik (SPEC 5.1)
const SIMPAN_S = 60; // riwayat Firebase tiap 60 detik
const PERCEPAT = NYATA ? 1 : angka("PERCEPAT", 20); // 1 detik nyata = 20 detik simulasi (aki & jam); --nyata = ×1

// Nilai bawaan; ditimpa rumah/<id>/pengaturan dari Firebase saat online.
let P = { float_v: 13.6, ambang_kuras_a: 0.5, v_proteksi: 11.9, tunggu_detik: 600, jam_mulai: "07:30", jam_selesai: "15:45", prioritas: KANAL };
let tunggu = angka("TUNGGU_DETIK", 15);
let ATURAN = env.ATURAN === "lama" ? "lama" : "v2";
// Waktu CSTC v2 (detik nyata): kunci 10 menit, proteksi & fail-safe 10 s. Di --bandingkan dibagi PERCEPAT.
let kunciS = angka("KUNCI_DETIK", 600);
let skalaWaktu = 1;
const SIM_PROFIL = env.SIMULASI === "profil";
const PANEL_WP = angka("PANEL_WP", 50);
const profil = SIM_PROFIL ? muatProfilLangit() : null;
let jamSimulasi = SIM_PROFIL || !!env.JAM_SIMULASI;
let acak = Math.random; // diganti generator berbenih di --bandingkan supaya cuaca sama untuk semua aturan

// Jam simulasi (ms Unix). Mode profil: TANGGAL_SIMULASI (bawaan 2026-07-01, bulan dengan hari aki penuh terbanyak);
// mode lama: hari ini. Jam awal dari JAM_SIMULASI.
const tanggalAwalSim = SIM_PROFIL ? env.TANGGAL_SIMULASI || "2026-07-01" : bagianWIB(Date.now()).tanggal;
let tsSim = Date.parse(`${tanggalAwalSim}T00:00:00+07:00`) + angka("JAM_SIMULASI", SIM_PROFIL ? 8.5 : 11) * 3600_000;
const tsSimAwal = tsSim;

const keadaanAwal = (jam, soc) => ({
  waktu: Date.now(),
  jam,
  soc,
  awan: 1,
  paksaAwan: false,
  proteksi: false,
  keputusanBerikut: 0,
  kanal: Object.fromEntries(KANAL.map((k) => [k, { mode: "AUTO", on: false, want: false }])),
  cstc: buatKeadaanCstc(), // keadaan CSTC v2 (timer limit/kuras/proteksi, kunci kanal)
  acKwh: 0,
  stat: { terbuangWh: 0, bebanWh: 0, dariAkiWh: 0, saklar: 0, pvWh: 0 },
  info: null, // mode profil: {pv, potensi, k, elevasi, tanggalData} langkah terakhir
});
let s = keadaanAwal(jamSimulasi ? bagianSim(tsSim).menit / 60 : jamWIB(Date.now()), angka("SOC_AWAL", 0.97));

/* ------------------------------- utilitas ------------------------------- */
function clamp(x, a, b) {
  return Math.min(b, Math.max(a, x));
}
function bagianWIB(ts) {
  const f = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const [tanggal, jamMenit] = f.format(ts).split(" ");
  return { tanggal, jamMenit };
}
function jamWIB(ts) {
  const [h, m] = bagianWIB(ts).jamMenit.split(":").map(Number);
  return h + m / 60;
}
const keJam = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h + m / 60;
};
const fmtJam = (h) => `${String(Math.floor(h)).padStart(2, "0")}.${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
const r2 = (x) => Math.round(x * 100) / 100;

/* ------------------------- fisika PLTS mini 12 V ------------------------- */
function langkahFisika() {
  const dtJam = (LANGKAH_S * PERCEPAT) / 3600;
  if (jamSimulasi) tsSim += dtJam * 3600_000;
  s.jam = jamSimulasi ? bagianSim(tsSim).menit / 60 : jamWIB(s.waktu);

  let pv;
  if (SIM_PROFIL) {
    // Matahari + musim (potensi bulan itu) × awan (indeks langit hari itu) dari data Dess; tombol [a] tetap bisa
    s.info = dayaPanel(profil, tsSim, PANEL_WP);
    pv = s.info.pv * (s.paksaAwan ? 0.25 : 1);
  } else {
    s.awan = s.paksaAwan ? 0.25 : clamp(s.awan + (acak() - 0.5) * 0.08, 0.7, 1);
    const matahari = Math.max(0, Math.sin((Math.PI * (s.jam - 6)) / 12));
    pv = 47 * matahari ** 1.2 * s.awan; // panel 50 Wp, di lapangan ±35–45 W
  }
  s.stat.pvWh += pv * dtJam;
  s.pv = pv;
  const nyala = KANAL.filter((k) => s.kanal[k].on);
  const beban = nyala.reduce((a, k) => a + WATT[k], 0) / 0.9 + (nyala.length ? 4 : 0); // efisiensi & rugi inverter
  const surplus = pv - beban;
  const ocv = 11.95 + 0.85 * s.soc; // tegangan istirahat kasar aki VRLA

  let v, i;
  if (s.soc >= 0.999 && surplus >= 0) {
    // Aki penuh: SCC membatasi, arus aki ≈ 0 di tegangan float (kondisi "limit")
    i = (acak() - 0.5) * 0.08;
    v = P.float_v + (acak() - 0.5) * 0.03;
    s.stat.terbuangWh += surplus * dtJam; // energi surya yang tidak tertampung (curtailment)
  } else {
    i = surplus / ocv;
    v = i > 0 ? Math.min(P.float_v, ocv + 0.55 + 0.1 * i) : ocv + 0.08 * i;
    s.soc = clamp(s.soc + (i * v * dtJam) / KAPASITAS_WH, 0, 1);
    if (i < 0) s.stat.dariAkiWh += -i * v * dtJam;
  }
  s.stat.bebanWh += nyala.filter((k) => s.kanal[k].mode === "AUTO").reduce((a, k) => a + WATT[k], 0) * dtJam;
  v = r2(v);
  i = r2(i);
  // PZEM-004T tiruan: beban resistif ± sedikit derau; load_w = ac_w ÷ 0,9; pv_w = p + load_w + idle inverter (SPEC 5.1)
  const acW = nyala.length ? nyala.reduce((a, k) => a + WATT[k], 0) * (1 + (acak() - 0.5) * 0.04) : 0;
  s.acKwh += (acW * dtJam) / 1000;
  const r1 = (x) => Math.round(x * 10) / 10;
  const loadW = acW / 0.9;
  return {
    v,
    i,
    p: Math.round(v * i * 10) / 10,
    // INA226 #2 tiruan (SPEC 7.29): daya sumber di keluaran SCC, tegangan ≈ tegangan aki
    pv_w: r1(Math.max(0, v * i + loadW + (nyala.length ? 4 : 0))),
    pv_v: v,
    pv_i: r2(Math.max(0, v * i + loadW + (nyala.length ? 4 : 0)) / v),
    pv_ukur: true,
    load_w: r1(loadW),
    ac_v: r1(220 + (acak() - 0.5) * 4),
    ac_w: r1(acW),
    ac_kwh: Math.round(s.acKwh * 1000) / 1000,
    ac_pf: nyala.length ? 0.95 : 0,
    limit: v >= P.float_v - 0.1 && Math.abs(i) < 0.15,
    kuras: i < -P.ambang_kuras_a,
    // SoC coulomb counting seperti firmware (SPEC 7.27); simulasi ini selalu "terkalibrasi"
    soc: Math.round(s.soc * 1000) / 10,
    soc_kal: true,
    ah_keluar: Math.round((1 - s.soc) * (KAPASITAS_WH / 12) * 100) / 100,
    ts: s.waktu,
    palsu: true, // SPEC 5.1/5.2: data ESP32 palsu dipisahkan dari alat asli di statistik kinerja dashboard
  };
}

/* --------------------------- logika CSTC (SPEC 4) --------------------------- */
function cstc(t) {
  let kejadian;
  if (ATURAN === "v2") {
    // CSTC v2: algoritma yang SAMA dengan twin dashboard (tools/profil-langit-inti.mjs)
    kejadian = langkahCstcV2(s.cstc, s.kanal, { t: s.waktu / 1000, jam: s.jam, v: t.v, i: t.i }, {
      floatV: P.float_v,
      kurasA: P.ambang_kuras_a,
      protV: P.v_proteksi,
      waitSec: tunggu,
      jamMulai: keJam(P.jam_mulai),
      jamSelesai: keJam(P.jam_selesai),
      prioritas: P.prioritas,
      kunciS,
      protS: 10 / skalaWaktu,
      failS: 10 / skalaWaktu,
    });
    s.proteksi = s.cstc.proteksi;
  } else kejadian = cstcLama(t);
  s.stat.saklar += kejadian.filter((e) => e[1].startsWith("AUTO")).length;
  return kejadian;
}

/** Aturan sebelum 20 Okt 2026 (SPEC lama), hanya untuk pembanding di --bandingkan. */
function cstcLama(t) {
  const kejadian = [];
  // Aturan 4: proteksi langsung, menimpa MANUAL. Lepas lagi setelah V naik 0,3 V di atas ambang.
  if (!s.proteksi && t.v <= P.v_proteksi) {
    s.proteksi = true;
    kejadian.push(["semua", "Proteksi aktif"]);
  } else if (s.proteksi && t.v >= P.v_proteksi + 0.3) {
    s.proteksi = false;
    kejadian.push(["semua", "Proteksi selesai"]);
  }
  if (s.proteksi) {
    KANAL.forEach((k) => (s.kanal[k].on = false));
    return kejadian;
  }
  KANAL.forEach((k) => s.kanal[k].mode === "MANUAL" && (s.kanal[k].on = s.kanal[k].want));
  if (s.waktu < s.keputusanBerikut) return kejadian;

  const auto = P.prioritas.filter((k) => s.kanal[k].mode === "AUTO");
  const dalamJendela = s.jam >= keJam(P.jam_mulai) && s.jam < keJam(P.jam_selesai);
  if (t.kuras) {
    // Aturan 3: lepas kanal AUTO prioritas terendah yang menyala
    const k = [...auto].reverse().find((k) => s.kanal[k].on);
    if (k) {
      s.kanal[k].on = false;
      kejadian.push([k, "AUTO OFF"]);
    }
  } else if (dalamJendela && (t.limit || (auto.some((k) => s.kanal[k].on) && t.i >= 0))) {
    // Aturan 1–2: SCC membatasi, atau sudah ada yang nyala dan aki tidak terkuras → coba kanal berikutnya
    const k = auto.find((k) => !s.kanal[k].on);
    if (k) {
      s.kanal[k].on = true;
      kejadian.push([k, "AUTO ON"]);
    }
  }
  if (kejadian.length) s.keputusanBerikut = s.waktu + tunggu * 1000;
  return kejadian;
}

const statusPayload = () => ({
  // want = perintah MANUAL terakhir (bisa beda dengan on saat proteksi), SPEC 5.1
  ...Object.fromEntries(KANAL.map((k) => [k, { mode: s.kanal[k].mode, on: s.kanal[k].on, ...(s.kanal[k].mode === "MANUAL" && { want: s.kanal[k].want }) }])),
  proteksi: s.proteksi,
});

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function cetak(t, extra = "") {
  const ch = KANAL.map((k) => `${k.toUpperCase()}=${s.kanal[k].on ? "on " : "off"}(${s.kanal[k].mode[0]})`).join(" ");
  const tgl = bagianSim(tsSim).tanggal;
  const label = SIM_PROFIL ? `${Number(tgl.slice(8))} ${BULAN[Number(tgl.slice(5, 7)) - 1]} ${fmtJam(s.jam)}` : `jam ${fmtJam(s.jam)}`;
  const panel = SIM_PROFIL ? ` | PV ${s.pv.toFixed(0)} W k ${s.info.k.toFixed(2)} ☀${s.info.elevasi.toFixed(0)}°` : "";
  console.log(
    `[${label}]${panel} V=${t.v.toFixed(2)} I=${t.i >= 0 ? "+" : ""}${t.i.toFixed(2)} | limit=${t.limit ? "ya" : "tidak"} kuras=${t.kuras ? "ya" : "tidak"}${s.proteksi ? " PROTEKSI" : ""} | ${ch} | SoC ${Math.round(s.soc * 100)}%${extra}`,
  );
}

/* ------------------------------ mode --bandingkan ------------------------------ */
if (BANDINGKAN) {
  const HARI = 5;
  const JAM_MULAI = 8.5;
  const JAM_AKHIR = 16;
  // mulberry32: angka acak yang bisa diulang persis, supaya cuaca sama untuk tiap aturan
  const benih = (n) => () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  jamSimulasi = true;
  tunggu = P.tunggu_detik / PERCEPAT; // 600 detik waktu simulasi, sama dengan firmware
  const skenario = { tanpa: "Tanpa CSTC", lama: "Aturan lama", v2: "CSTC v2" };
  skalaWaktu = PERCEPAT; // waktu keputusan dalam detik nyata = detik simulasi ÷ PERCEPAT
  kunciS = 600 / PERCEPAT;
  const hasil = {};
  for (const nama of Object.keys(skenario)) {
    const rata = { terbuangWh: 0, bebanWh: 0, dariAkiWh: 0, saklar: 0, socAkhir: 0 };
    for (let h = 1; h <= HARI; h++) {
      acak = benih(h * 7919);
      ATURAN = nama;
      s = keadaanAwal(JAM_MULAI, 0.8);
      // Profil: 5 hari berturut-turut dari TANGGAL_SIMULASI dengan cuaca asli. Sinus: hanya jam yang dipakai.
      tsSim = Date.parse(`${SIM_PROFIL ? tanggalAwalSim : "2026-07-01"}T00:00:00+07:00`) + (SIM_PROFIL ? (h - 1) * 86400_000 : 0) + JAM_MULAI * 3600_000;
      while (s.jam < JAM_AKHIR) {
        s.waktu += LANGKAH_S * 1000;
        s.paksaAwan = !SIM_PROFIL && h % 2 === 1 && s.jam >= 12 && s.jam < 12.75; // sinus, hari ganjil: awan 12.00–12.45
        const t = langkahFisika();
        if (nama !== "tanpa") cstc(t);
      }
      for (const k of ["terbuangWh", "bebanWh", "dariAkiWh", "saklar"]) rata[k] += s.stat[k] / HARI;
      rata.socAkhir += (s.soc * 100) / HARI;
    }
    hasil[nama] = rata;
  }
  const baris = [
    ["Energi surya terbuang (Wh/hari)", "terbuangWh", 0],
    ["Energi dipakai beban AUTO (Wh/hari)", "bebanWh", 0],
    ["Energi diambil dari aki (Wh/hari)", "dariAkiWh", 1],
    ["Relai nyala/mati otomatis (kali/hari)", "saklar", 1],
    ["SoC aki pukul 16.00 (%)", "socAkhir", 0],
  ];
  const kol = (x) => String(x).padStart(15);
  console.log(`Perbandingan aturan CSTC: rata-rata ${HARI} hari simulasi ${fmtJam(JAM_MULAI)}–${fmtJam(JAM_AKHIR)}, SoC awal 80%,`);
  console.log(
    `waktu tunggu ${P.tunggu_detik} s, jendela ${P.jam_mulai}–${P.jam_selesai}. Cuaca sama untuk semua aturan: ` +
      (SIM_PROFIL ? `cuaca ASLI data Dess ${tanggalAwalSim} + 4 hari berikutnya, panel ${PANEL_WP} Wp.\n` : "kurva sinus, hari ganjil berawan 12.00–12.45.\n"),
  );
  console.log("".padEnd(40) + Object.values(skenario).map(kol).join(""));
  for (const [label, k, d] of baris) console.log(label.padEnd(40) + Object.keys(skenario).map((n) => kol(hasil[n][k].toFixed(d).replace(".", ","))).join(""));
  console.log("\nCatatan: model fisika kasar (tools/esp32-palsu.mjs), untuk membandingkan aturan, bukan angka mutlak alat.");
  process.exit(0);
}

/* ------------------------------ mode --uji ------------------------------ */
if (UJI) {
  tunggu = 15;
  if (NYATA) {
    console.log("Mode --uji --nyata: simulasi tanpa internet, kecepatan nyata (×1), 1 langkah tiap 2 detik. Tekan q atau Ctrl+C untuk berhenti.\n");
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
      process.stdin.on("data", (b) => {
        const k = b.toString();
        if (k === "q" || k === "\u0003") process.exit(0);
      });
    }
  } else console.log("Mode --uji: simulasi tanpa internet, 120 langkah × 2 detik (dipercepat).\n");
  for (let n = 0; NYATA || n < 120; n++) {
    s.waktu += LANGKAH_S * 1000;
    if (n === 75) s.paksaAwan = true;
    const t = langkahFisika();
    const ev = cstc(t);
    cetak(t, ev.length ? `  ← ${ev.map((e) => `${e[0]} ${e[1]}`).join(", ")}` : n === 75 ? "  ← awan tebal" : "");
    if (NYATA) await new Promise((r) => setTimeout(r, LANGKAH_S * 1000));
  }
  process.exit(0);
}

/* ------------------------------ mode online ------------------------------ */
const wajib = ["VITE_FB_API_KEY", "VITE_FB_DATABASE_URL", "ESP32_MQTT_URL", "ESP32_MQTT_USERNAME", "ESP32_MQTT_PASSWORD", "ESP32_FB_EMAIL", "ESP32_FB_PASSWORD"];
const kurang = wajib.filter((k) => !env[k]);
if (kurang.length) {
  console.error(`Belum diisi: ${kurang.join(", ")}\nSalin tools/esp32-palsu.env.example menjadi .env.esp32 lalu isi passwordnya.`);
  process.exit(1);
}

// 1) Firebase: login sebagai akun perangkat, baca pengaturan
const app = initializeApp({
  apiKey: env.VITE_FB_API_KEY,
  authDomain: env.VITE_FB_AUTH_DOMAIN,
  databaseURL: env.VITE_FB_DATABASE_URL,
  projectId: env.VITE_FB_PROJECT_ID,
  appId: env.VITE_FB_APP_ID,
});
const db = getDatabase(app);
let rumah;
try {
  const { user } = await signInWithEmailAndPassword(getAuth(app), env.ESP32_FB_EMAIL, env.ESP32_FB_PASSWORD);
  rumah = (await get(ref(db, `pengguna/${user.uid}/rumah`))).val();
  P = { ...P, ...((await get(ref(db, `rumah/${rumah}/pengaturan`))).val() ?? {}) };
  if (!env.TUNGGU_DETIK) tunggu = P.tunggu_detik;
  console.log(`Firebase OK: ${env.ESP32_FB_EMAIL} → rumah "${rumah}". Float ${P.float_v} V, proteksi ${P.v_proteksi} V, tunggu ${tunggu} s, prioritas ${P.prioritas.join(" → ")}`);
} catch (e) {
  console.error(`Firebase gagal: ${e.code ?? e.message}. Cek ESP32_FB_EMAIL/ESP32_FB_PASSWORD di .env.esp32.`);
  process.exit(1);
}
// Pengaturan yang disimpan admin dari dashboard langsung dipakai (tanpa restart).
let pengaturanAwal = true;
onValue(ref(db, `rumah/${rumah}/pengaturan`), (snap) => {
  if (pengaturanAwal) return void (pengaturanAwal = false);
  P = { ...P, ...(snap.val() ?? {}) };
  if (!env.TUNGGU_DETIK) tunggu = P.tunggu_detik;
  console.log(`  ⟳ pengaturan berubah: float ${P.float_v} V, kuras ${P.ambang_kuras_a} A, proteksi ${P.v_proteksi} V, tunggu ${tunggu} s, prioritas ${P.prioritas.join(" → ")}`);
});

// Mode profil: riwayat & kejadian ke CSV di hasil-simulasi/ (di-gitignore), tidak ke Firebase.
const csv = (() => {
  if (!SIM_PROFIL || !SIMPAN) return null;
  const folder = fileURLToPath(new URL("../hasil-simulasi/", import.meta.url));
  mkdirSync(folder, { recursive: true });
  const cap = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  const nama = (jenis) => `${folder}${jenis}-sim${tanggalAwalSim}_${cap}.csv`;
  const f = { riwayat: nama("riwayat"), kejadian: nama("kejadian") };
  appendFileSync(f.riwayat, "ts_sim,ts_nyata,v,i,p,pv_w,k,elevasi_deg,soc_pct,limit,kuras,proteksi,ch1,ch2,ch3,m1,m2,m3,tanggal_data,aturan\n");
  appendFileSync(f.kejadian, "ts_sim,ts_nyata,kanal,jenis,sumber\n");
  console.log(`Simulasi profil langit: mulai ${tanggalAwalSim} ${fmtJam(bagianSim(tsSim).menit / 60)}, ×${PERCEPAT}, panel ${PANEL_WP} Wp.`);
  console.log(`  Riwayat → ${f.riwayat}\n  Kejadian → ${f.kejadian}\n  (Firebase telemetri/kejadian TIDAK ditulis selama simulasi)`);
  return f;
})();
const isoWIB = (ts) => new Date(ts + 7 * 3600_000).toISOString().slice(0, 19);

function catatKejadian(kanal, jenis) {
  if (!SIMPAN) return; // tanpa simpan: kejadian hanya tampil di terminal
  if (csv) return appendFileSync(csv.kejadian, `${isoWIB(tsSim)},${isoWIB(Date.now())},${kanal},${jenis},Otomatis\n`);
  push(ref(db, `rumah/${rumah}/kejadian`), { ts: serverTimestamp(), kanal, jenis, sumber: "Otomatis", palsu: true }).catch((e) =>
    console.error("Gagal mencatat kejadian:", e.message),
  );
}

// 2) MQTT ke EMQX (TLS 8883, SNI otomatis dari nama host)
const T = (x) => `${PREFIX}/${x}`;
const client = mqtt.connect(env.ESP32_MQTT_URL, {
  username: env.ESP32_MQTT_USERNAME,
  password: env.ESP32_MQTT_PASSWORD,
  clientId: `esp32-palsu-${Math.random().toString(16).slice(2, 8)}`,
  will: { topic: T("online"), payload: "0", retain: true, qos: 1 },
  reconnectPeriod: 3000,
  queueQoSZero: false,
});
let statusTerakhir = "";
function kirimStatus(paksa = false) {
  const json = JSON.stringify(statusPayload());
  if (!paksa && json === statusTerakhir) return;
  statusTerakhir = json;
  client.publish(T("status"), json, { retain: true, qos: 1 });
}
client.on("connect", () => {
  console.log(`MQTT OK: ${env.ESP32_MQTT_USERNAME} → ${new URL(env.ESP32_MQTT_URL).host}`);
  client.publish(T("online"), "1", { retain: true, qos: 1 });
  client.subscribe([T("cmd/+"), T("config")], { qos: 1 });
  kirimStatus(true);
});
client.on("message", (topic, buf) => {
  if (topic === T("config")) {
    // Parameter CSTC dari dashboard (SPEC 5.1), sama seperti firmware yang menyimpannya di NVS
    try {
      const c = JSON.parse(buf.toString() || "{}");
      P = {
        ...P,
        float_v: c.floatV ?? P.float_v,
        ambang_kuras_a: c.kurasA ?? P.ambang_kuras_a,
        v_proteksi: c.protV ?? P.v_proteksi,
        tunggu_detik: c.waitSec ?? P.tunggu_detik,
        jam_mulai: c.windowStart ?? P.jam_mulai,
        jam_selesai: c.windowEnd ?? P.jam_selesai,
        prioritas: c.priority ?? P.prioritas,
      };
      if (!env.TUNGGU_DETIK) tunggu = P.tunggu_detik;
      console.log(`  ⟳ config MQTT: float ${P.float_v} V, kuras ${P.ambang_kuras_a} A, proteksi ${P.v_proteksi} V, tunggu ${tunggu} s, jendela ${P.jam_mulai}–${P.jam_selesai}, prioritas ${P.prioritas.join(" → ")}`);
    } catch {
      console.log("Config MQTT bukan JSON, diabaikan");
    }
    return;
  }
  const k = topic.split("/").pop();
  if (k === "soc") {
    // Samakan SoC dengan layar PZEM-015 (SPEC 7.27), sama seperti firmware
    try {
      const persen = Number(JSON.parse(buf.toString()).soc);
      if (persen >= 0 && persen <= 100) (s.soc = persen / 100), console.log(`  ⇐ SoC disamakan dengan PZEM-015: ${persen}%`);
    } catch {
      console.log("Perintah cmd/soc bukan JSON, diabaikan");
    }
    return;
  }
  if (!KANAL.includes(k)) return;
  let c;
  try {
    c = JSON.parse(buf.toString());
  } catch {
    return console.log(`Perintah ${topic} bukan JSON, diabaikan`);
  }
  if (c.mode === "AUTO") s.kanal[k].mode = "AUTO";
  else if (c.mode === "MANUAL" && typeof c.on === "boolean") {
    Object.assign(s.kanal[k], { mode: "MANUAL", want: c.on, on: s.proteksi ? false : c.on });
  } else return console.log(`Perintah ${topic} tidak dikenal: ${buf}`);
  console.log(`  ⇐ perintah ${k}: ${JSON.stringify(c)}${s.proteksi && c.on ? " (ditimpa proteksi)" : ""}`);
  kirimStatus();
});
client.on("offline", () => console.log("MQTT terputus, mencoba lagi…"));
client.on("error", (e) => console.error(`MQTT galat: ${e.message}`));

// 3) Siklus utama: telemetri tiap 5 s, riwayat Firebase tiap 60 s (rata-rata)
let buffer = [];
setInterval(() => {
  s.waktu = Date.now();
  const t = langkahFisika();
  for (const [kanal, jenis] of cstc(t)) {
    console.log(`  → ${kanal} ${jenis}`);
    catatKejadian(kanal, jenis);
  }
  if (client.connected) {
    client.publish(T("telemetri"), JSON.stringify(t));
    // Jam simulasi untuk badge dashboard (SPEC 5.1); retain supaya layar yang baru dibuka langsung tahu
    if (jamSimulasi) {
      const sumber = SIM_PROFIL ? `profil langit Dess (data ${s.info.tanggalData})` : "kurva sinus";
      client.publish(T("simulasi"), JSON.stringify({ ts_sim: Math.round(tsSim), percepat: PERCEPAT, sumber, ts: Date.now() }), { retain: true });
    }
  }
  kirimStatus();
  cetak(t, client.connected ? "" : " (offline)");
  buffer.push(t);
  if (csv) {
    const on = KANAL.map((k) => s.kanal[k].on);
    const mode = KANAL.map((k) => s.kanal[k].mode);
    appendFileSync(
      csv.riwayat,
      [isoWIB(tsSim), isoWIB(t.ts), t.v, t.i, t.p, s.pv.toFixed(1), s.info.k.toFixed(2), s.info.elevasi.toFixed(1), Math.round(s.soc * 100), t.limit, t.kuras, s.proteksi, ...on, ...mode, s.info.tanggalData, ATURAN].join(",") + "\n",
    );
  }
}, LANGKAH_S * 1000);

setInterval(() => {
  if (!SIMPAN || !buffer.length || csv) return void (buffer = []); // tanpa simpan / mode profil (CSV): Firebase tidak ditulis
  const rata = (f) => r2(buffer.reduce((a, t) => a + t[f], 0) / buffer.length);
  const akhir = buffer[buffer.length - 1];
  const baris = {
    v: rata("v"),
    i: rata("i"),
    p: rata("p"),
    limit: akhir.limit,
    kuras: akhir.kuras,
    proteksi: s.proteksi,
    soc: akhir.soc,
    pv_w: rata("pv_w"),
    pv_ukur: true,
    // PZEM-004T tiruan (SPEC 7.33): daya rata-rata + nilai terakhir
    ac_w: rata("ac_w"),
    ac_v: akhir.ac_v,
    ac_kwh: akhir.ac_kwh,
    ac_pf: akhir.ac_pf,
    palsu: true,
    ...Object.fromEntries(KANAL.map((k, n) => [k, s.kanal[k].on]).concat(KANAL.map((k, n) => [`m${n + 1}`, s.kanal[k].mode]))),
  };
  buffer = [];
  const detik = Math.floor(Date.now() / 1000);
  set(ref(db, `rumah/${rumah}/telemetri/${bagianWIB(Date.now()).tanggal}/${detik}`), baris)
    .then(() => console.log(`  ✓ riwayat tersimpan ke Firebase (${bagianWIB(Date.now()).jamMenit})`))
    .catch((e) => console.error("Gagal menyimpan riwayat:", e.message));
}, SIMPAN_S * 1000);

// 4) Tombol keyboard untuk skenario uji
console.log(`Aturan CSTC: ${ATURAN === "v2" ? `v2 (SPEC bagian 4), tunggu ${tunggu} s, kunci ${kunciS} s` : "lama (pembanding)"}`);
console.log(SIMPAN ? "Penyimpanan: AKTIF (--simpan): riwayat & kejadian ditulis (Firebase, atau CSV di mode profil)." : "Penyimpanan: MATI. Data hanya dikirim ke dashboard lewat MQTT, tidak disimpan. Tambah --simpan untuk menyimpan.");
console.log("Tombol: [a] awan tebal on/off  [p] aki hampir habis (proteksi)  [f] aki penuh  [o] putus 40 detik (uji LWT)  [q] keluar\n");
function keluar() {
  console.log("Mematikan ESP32 palsu…");
  if (jamSimulasi) {
    const jamSim = (tsSim - tsSimAwal) / 3600_000;
    const st = s.stat;
    console.log(
      `Ringkasan simulasi: ${jamSim.toFixed(1)} jam simulasi s/d ${isoWIB(tsSim).replace("T", " ")} | PV ${st.pvWh.toFixed(0)} Wh, ` +
        `beban AUTO ${st.bebanWh.toFixed(0)} Wh, terbuang ${st.terbuangWh.toFixed(0)} Wh, dari aki ${st.dariAkiWh.toFixed(0)} Wh, relai ${st.saklar}×`,
    );
    client.publish(T("simulasi"), "", { retain: true }); // hapus badge simulasi di dashboard
  }
  client.publish(T("online"), "0", { retain: true, qos: 1 }, () => client.end(false, () => process.exit(0)));
  setTimeout(() => process.exit(0), 3000);
}
if (process.stdin.isTTY) {
  process.stdin.setRawMode(true);
  process.stdin.on("data", (b) => {
    const k = b.toString().toLowerCase();
    if (k === "q" || k === "\u0003") return keluar();
    if (k === "a") console.log(`Awan tebal: ${(s.paksaAwan = !s.paksaAwan) ? "ya" : "tidak"}`);
    if (k === "p") (s.soc = 0.01), console.log("Aki dibuat hampir habis → proteksi akan aktif");
    if (k === "f") (s.soc = 1), console.log("Aki dibuat penuh → SCC akan membatasi (limit)");
    if (k === "o" && client.connected) {
      console.log("Memutus koneksi mendadak selama 40 detik (broker mengirim online=0 / LWT)…");
      client.stream.destroy();
      client.options.reconnectPeriod = 0;
      setTimeout(() => {
        client.options.reconnectPeriod = 3000;
        client.reconnect();
      }, 40000);
    }
  });
}
process.on("SIGINT", keluar);
