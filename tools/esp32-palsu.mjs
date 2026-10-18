// ESP32 palsu: meniru firmware sesuai kontrak di SPEC.md (bagian 4 logika CSTC, 5.1 topik MQTT,
// 5.2 struktur Firebase). Dipakai untuk menguji dashboard sebelum alat sungguhan siap.
//
// Jalankan:  npm run esp32-palsu          (butuh .env.local + .env.esp32, lihat tools/esp32-palsu.env.example)
// Uji cepat: npm run esp32-palsu -- --uji (tanpa internet, hanya mencetak simulasi 80 langkah)
import mqtt from "mqtt";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { get, getDatabase, onValue, push, ref, serverTimestamp, set } from "firebase/database";

const UJI = process.argv.includes("--uji");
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
const LANGKAH_S = 5; // telemetri MQTT tiap 5 detik
const SIMPAN_S = 60; // riwayat Firebase tiap 60 detik
const PERCEPAT = angka("PERCEPAT", 20); // 1 detik nyata = 20 detik simulasi (aki & jam)

// Nilai bawaan; ditimpa rumah/<id>/pengaturan dari Firebase saat online.
let P = { float_v: 13.6, ambang_kuras_a: 0.5, v_proteksi: 11.9, tunggu_detik: 600, jam_mulai: "09:00", jam_selesai: "15:30", prioritas: KANAL };
let tunggu = angka("TUNGGU_DETIK", 15);

const s = {
  waktu: Date.now(),
  jam: env.JAM_SIMULASI ? angka("JAM_SIMULASI", 11) : jamWIB(Date.now()),
  soc: angka("SOC_AWAL", 0.97),
  awan: 1,
  paksaAwan: false,
  proteksi: false,
  keputusanBerikut: 0,
  kanal: Object.fromEntries(KANAL.map((k) => [k, { mode: "AUTO", on: false, want: false }])),
};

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
  s.jam = env.JAM_SIMULASI ? (s.jam + dtJam) % 24 : jamWIB(s.waktu);
  s.awan = s.paksaAwan ? 0.25 : clamp(s.awan + (Math.random() - 0.5) * 0.08, 0.7, 1);

  const matahari = Math.max(0, Math.sin((Math.PI * (s.jam - 6)) / 12));
  const pv = 47 * matahari ** 1.2 * s.awan; // panel 50 Wp, di lapangan ±35–45 W
  const nyala = KANAL.filter((k) => s.kanal[k].on);
  const beban = nyala.reduce((a, k) => a + WATT[k], 0) / 0.9 + (nyala.length ? 4 : 0); // efisiensi & rugi inverter
  const surplus = pv - beban;
  const ocv = 11.95 + 0.85 * s.soc; // tegangan istirahat kasar aki VRLA

  let v, i;
  if (s.soc >= 0.999 && surplus >= 0) {
    // Aki penuh: SCC membatasi, arus aki ≈ 0 di tegangan float (kondisi "limit")
    i = (Math.random() - 0.5) * 0.08;
    v = P.float_v + (Math.random() - 0.5) * 0.03;
  } else {
    i = surplus / ocv;
    v = i > 0 ? Math.min(P.float_v, ocv + 0.55 + 0.1 * i) : ocv + 0.08 * i;
    s.soc = clamp(s.soc + (i * v * dtJam) / KAPASITAS_WH, 0, 1);
  }
  v = r2(v);
  i = r2(i);
  return {
    v,
    i,
    p: Math.round(v * i * 10) / 10,
    limit: v >= P.float_v - 0.1 && Math.abs(i) < 0.15,
    kuras: i < -P.ambang_kuras_a,
    ts: s.waktu,
  };
}

/* --------------------------- logika CSTC (SPEC 4) --------------------------- */
function cstc(t) {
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

function cetak(t, extra = "") {
  const ch = KANAL.map((k) => `${k.toUpperCase()}=${s.kanal[k].on ? "on " : "off"}(${s.kanal[k].mode[0]})`).join(" ");
  console.log(
    `[jam ${fmtJam(s.jam)}] V=${t.v.toFixed(2)} I=${t.i >= 0 ? "+" : ""}${t.i.toFixed(2)} | limit=${t.limit ? "ya" : "tidak"} kuras=${t.kuras ? "ya" : "tidak"}${s.proteksi ? " PROTEKSI" : ""} | ${ch} | SoC ${Math.round(s.soc * 100)}%${extra}`,
  );
}

/* ------------------------------ mode --uji ------------------------------ */
if (UJI) {
  tunggu = 15;
  console.log("Mode --uji: simulasi tanpa internet, 80 langkah × 5 detik (dipercepat).\n");
  for (let n = 0; n < 80; n++) {
    s.waktu += LANGKAH_S * 1000;
    if (n === 50) s.paksaAwan = true;
    const t = langkahFisika();
    const ev = cstc(t);
    cetak(t, ev.length ? `  ← ${ev.map((e) => `${e[0]} ${e[1]}`).join(", ")}` : n === 50 ? "  ← awan tebal" : "");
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

const catatKejadian = (kanal, jenis) =>
  push(ref(db, `rumah/${rumah}/kejadian`), { ts: serverTimestamp(), kanal, jenis, sumber: "Otomatis" }).catch((e) =>
    console.error("Gagal mencatat kejadian:", e.message),
  );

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
  client.subscribe(T("cmd/+"), { qos: 1 });
  kirimStatus(true);
});
client.on("message", (topic, buf) => {
  const k = topic.split("/").pop();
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
  if (client.connected) client.publish(T("telemetri"), JSON.stringify(t));
  kirimStatus();
  cetak(t, client.connected ? "" : " (offline)");
  buffer.push(t);
}, LANGKAH_S * 1000);

setInterval(() => {
  if (!buffer.length) return;
  const rata = (f) => r2(buffer.reduce((a, t) => a + t[f], 0) / buffer.length);
  const akhir = buffer[buffer.length - 1];
  const baris = {
    v: rata("v"),
    i: rata("i"),
    p: rata("p"),
    limit: akhir.limit,
    kuras: akhir.kuras,
    proteksi: s.proteksi,
    ...Object.fromEntries(KANAL.map((k, n) => [k, s.kanal[k].on]).concat(KANAL.map((k, n) => [`m${n + 1}`, s.kanal[k].mode]))),
  };
  buffer = [];
  const detik = Math.floor(Date.now() / 1000);
  set(ref(db, `rumah/${rumah}/telemetri/${bagianWIB(Date.now()).tanggal}/${detik}`), baris)
    .then(() => console.log(`  ✓ riwayat tersimpan ke Firebase (${bagianWIB(Date.now()).jamMenit})`))
    .catch((e) => console.error("Gagal menyimpan riwayat:", e.message));
}, SIMPAN_S * 1000);

// 4) Tombol keyboard untuk skenario uji
console.log("Tombol: [a] awan tebal on/off  [p] aki hampir habis (proteksi)  [f] aki penuh  [o] putus 40 detik (uji LWT)  [q] keluar\n");
function keluar() {
  console.log("Mematikan ESP32 palsu…");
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
