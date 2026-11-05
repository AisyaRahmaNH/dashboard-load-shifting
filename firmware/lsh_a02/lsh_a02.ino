/*
 * ============================================================
 *  FIRMWARE ESP32 LOAD SHIFTING A-02 (SoC COULOMB COUNTING)
 *  Tersambung ke dashboard https://lsh-a02.vercel.app
 *  - MQTT     : EMQX Cloud, TLS port 8883 (docs/kontrak-firmware.md)
 *  - Firebase : riwayat tiap 60 s + log kejadian AUTO ON/OFF
 * ============================================================
 *
 *  SoC baterai (Coulomb counting):
 *  - Arus INA226 diintegrasikan terhadap selang waktu nyata (millis), jadi
 *    saat loop tertahan (HTTP/TLS) muatannya tetap terhitung. INA226
 *    dirata-rata ~2,13 s, sehingga tiap pembacaan = arus rata-rata selama
 *    selang sampel (tidak ada waktu yang lolos dari hitungan).
 *  - Mengisi : Ah x efisiensi coulomb (EFISIENSI_CAS).
 *  - Membuang: dikoreksi Peukert bila arus > arus rating 20 jam.
 *  - Arus sangat kecil (deadband) diabaikan supaya offset sensor tidak
 *    menumpuk jadi drift. Penghitung muatan memakai double.
 *  - Sinkron PENUH: V >= TEGANGAN_PENUH dan |arus| <= arus ekor (2 % C)
 *    bertahan 3 menit = SCC sudah selesai mengisi -> SoC = 100 %.
 *    Hanya sinkron ini yang menyatakan aki "PENUH"; sebelum itu hasil
 *    hitungan dibatasi 99,5 %. Status PENUH lepas bila SoC < 98 %.
 *  - SoC disimpan di NVS dan dipulihkan saat boot. Bila belum pernah ada,
 *    SoC awal ditaksir dari tabel OCV setelah aki istirahat 30 menit,
 *    atau langsung 100 % saat sinkron penuh pertama.
 *
 *  Logika load shifting (per kanal):
 *  1. Tiap 2 detik ESP32 membaca INA226 lalu memperbarui SoC.
 *  2. Jika aki berstatus PENUH dan V >= TEGANGAN_PENUH (SCC masih menahan
 *     tegangan = ada surplus PV) bertahan waitSec (bawaan 60 s), nyalakan
 *     1 kanal AUTO berikutnya sesuai prioritas (bawaan: Pompa -> Pemanas -> LED).
 *     Lalu tunggu waitSec lagi.
 *  3. Jika SoC < BATAS_LEPAS_SOC (90 %) ATAU V < TEGANGAN_AMAN bertahan
 *     6 detik, lepas kanal AUTO prioritas TERENDAH yang menyala.
 *  4. Setelah ada beban dilepas, penambahan beban ditunda 10 menit.
 *  5. Jika data INA226 hilang > 10 s, semua kanal AUTO dimatikan.
 *  6. Kanal yang dibuat MANUAL dari dashboard tidak diubah logika ini.
 *  7. Logika tetap berjalan walau WiFi / MQTT / Firebase terputus.
 *
 *  MODE UJI (MODE_UJI = 1, SPEC 7.65): untuk menguji urutan otomatis saat aki
 *  TIDAK penuh (mendung). SoC saat ESP32 menyala dicatat sebagai SoC acuan.
 *  Syarat langkah 2 diganti: SoC >= acuan - 5 % dan V >= TEGANGAN_AMAN
 *  (tanpa status PENUH & tanpa V >= 13,5 V). Langkah 3 memakai SoC < acuan - 5 %
 *  (bukan 90 %) atau V < TEGANGAN_AMAN (tetap 12,7 V). Telemetri diberi "uji":true.
 *  WAJIB dikembalikan ke 0 lalu upload ulang setelah uji selesai.
 *
 *  Yang bisa diubah dari dashboard (halaman Pengaturan -> MQTT config,
 *  disimpan di NVS supaya tetap dipakai setelah restart):
 *  - Tegangan float (floatV) -> TEGANGAN_PENUH = floatV - 0,1 (bawaan 13,5 V),
 *                               dipakai untuk sinkron penuh & syarat surplus
 *  - Waktu tunggu (waitSec)  -> lama kondisi PENUH harus bertahan sebelum
 *                               menambah 1 beban
 *  - Prioritas (priority)    -> urutan kanal
 *  Ambang kuras, tegangan proteksi, dan jendela jam TIDAK dipakai
 *  logika ini.
 *
 *  Perintah Serial Monitor (115200, akhiran "Newline"):
 *  - soc        : tampilkan detail SoC
 *  - soc 85     : set SoC manual 0-100 (100 = dianggap sinkron penuh)
 *  - soc reset  : hapus SoC tersimpan, taksir ulang dari OCV / sinkron penuh
 *
 *  Library (Library Manager Arduino IDE):
 *  - PubSubClient by Nick O'Leary
 *  - ArduinoJson  by Benoit Blanchon (versi 7)
 *  - PZEM004Tv30  by Jakub Mandula
 *  - INA226_WE    by Wolfgang Ewald
 *  WiFi, WiFiClientSecure, HTTPClient, Preferences sudah bawaan board ESP32.
 *
 *  Struktur folder: lsh_a02/lsh_a02.ino (nama folder = nama file).
 *  Akun WiFi/MQTT/Firebase ada di rahasia.h di folder yang sama (tidak ikut GitHub).
 *
 *  Wiring (PCB baseboard, SPEC bagian 3):
 *  - INA226 lewat header H5: SDA GPIO21, SCL GPIO22, 3,3 V, GND
 *    Shunt eksternal 50 A / 75 mV di kabel negatif aki (R100 modul dilepas)
 *  - PZEM-004T: TX PZEM -> GPIO16, RX PZEM <- GPIO17, VCC 3,3 V (H2 pin 1)
 *  - Relay: IN1 GPIO26 (Pompa), IN2 GPIO25 (Pemanas), IN3 GPIO33 (LED),
 *           IN4 GPIO32 tidak dipakai
 *  - Cabut fuse F4 saat upload lewat USB
 * ============================================================
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <Wire.h>
#include <time.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <PZEM004Tv30.h>
#include <INA226_WE.h>

// ============================================================
// AKUN & JARINGAN: WIFI_*, MQTT_*, FB_* ada di rahasia.h (tidak ikut GitHub, .gitignore)
// ============================================================
#include "rahasia.h"

// Sertifikat CA EMQX belum dipasang -> TLS tanpa verifikasi sertifikat (cukup untuk uji).

// ============================================================
// KONFIGURASI
// ============================================================

// ---------- Kanal relay (aktif LOW, terminal NO) ----------
const int   JUMLAH_KANAL     = 3;
const int   RELAY_PINS[3]    = {27, 26, 25};          // CH1 Pompa, CH2 Pemanas, CH3 LED
const int   RELAY_IN4_PIN    = 33;                    // CH4 tidak dipakai, dijaga OFF
const bool  RELAY_ACTIVE_LOW = true;
const char* ID_KANAL[3]      = {"ch1", "ch2", "ch3"}; // nama kanal di dashboard
const char* NAMA_KANAL[3]    = {"Pompa", "Pemanas", "LED"};

// ---------- PZEM-004T (UART2) ----------
#define PZEM_RX_PIN 16   // ke TX PZEM
#define PZEM_TX_PIN 17   // ke RX PZEM
#define PZEM_SERIAL Serial2

// ---------- INA226 (I2C, header H5) ----------
#define SDA_PIN      21
#define SCL_PIN      22
#define INA_I2C_ADDR 0x40

// Shunt eksternal 50 A / 75 mV = 0,0015 Ohm -> batas ukur ±54 A
const float R_SHUNT_OHM           = 0.0015;
const float SHUNT_FULLSCALE_mV    = 81.92;
const bool  ARUS_CHARGING_POSITIF = true;   // + = aki diisi, - = aki menyuplai beban
const float OFFSET_ARUS_A         = 0.0;    // isi dari prosedur kalibrasi (SPEC 3.1)

// ---------- Logika tegangan baterai ----------
const float FLOAT_V_BAWAAN  = 13.6;   // TEGANGAN_PENUH = floatV - 0,1 = 13,5 V
const float TEGANGAN_AMAN   = 12.7;   // V, < ini = cadangan proteksi -> lepas beban
const int   SAMPEL_TURUN    = 3;      // 3 x 2 s = 6 detik stabil sebelum lepas 1 beban
const unsigned long WAIT_SEC_BAWAAN    = 60;                      // = SAMPEL_NAIK 30 di kode lama
const unsigned long JEDA_SETELAH_LEPAS = 10UL * 60UL * 1000UL;   // 10 menit

// ---------- MODE UJI (SPEC 7.65) ----------
// 0 = normal (aki harus PENUH & V >= 13,5 V). 1 = uji logika otomatis saat aki tidak penuh.
// Setelah uji, KEMBALIKAN ke 0 lalu upload ulang.
#define MODE_UJI 0
const float TURUN_SOC_UJI = 5.0;   // MODE_UJI: lepas beban bila SoC turun 5 % dari SoC acuan

// ---------- SoC baterai (Coulomb counting) ----------
// 3 x VRLA 12 V 9 Ah paralel = 27 Ah (kapasitas datasheet pada laju 20 jam / C20).
// Aki VRLA yang sudah dipakai lama kapasitasnya bisa jauh di bawah ini:
// sebaiknya isi dengan hasil uji kapasitas.
const float KAPASITAS_AH    = 27.0;
const float JAM_RATING      = 20.0;                          // laju rating kapasitas (jam)
const float ARUS_RATING_A   = KAPASITAS_AH / JAM_RATING;     // 1,35 A
const float PEUKERT_K       = 1.15;   // VRLA/AGM umumnya 1,10-1,25. k = ln(t2/t1) / ln(I1/I2) dari datasheet
const float EFISIENSI_CAS   = 0.90;   // efisiensi coulomb saat mengisi (lead-acid 0,85-0,95)
const float ARUS_DEADBAND_A = 0.05;   // |I| < ini dianggap 0 (offset/noise sensor)

// Sinkron penuh: V >= TEGANGAN_PENUH dan |I| <= arus ekor selama T_SINKRON
const float ARUS_EKOR_A          = 0.02 * KAPASITAS_AH;   // 2 % C = 0,54 A
const unsigned long T_SINKRON_MS = 3UL * 60UL * 1000UL;   // 3 menit
const float MAKS_SOC_HITUNG      = 99.5;   // batas hasil hitungan sebelum sinkron penuh
const float BATAS_PENUH_SOC      = 98.0;   // status PENUH bertahan selama SoC >= ini
const float BATAS_LEPAS_SOC      = 90.0;   // SoC < ini -> lepas beban AUTO

// Taksiran awal dari OCV (hanya bila SoC belum punya acuan sama sekali)
const float ARUS_ISTIRAHAT_A       = 0.03 * KAPASITAS_AH;   // 0,81 A (masih mencakup idle inverter)
const unsigned long T_ISTIRAHAT_MS = 30UL * 60UL * 1000UL;  // 30 menit
const float OCV_V_MAKS             = 13.0;   // di atas ini tegangan masih ditahan SCC, bukan OCV
const float MAKS_SOC_OCV           = 95.0;   // taksiran OCV tidak pernah dianggap "penuh"

// Tabel OCV aki lead-acid 12 V saat istirahat (perkiraan umum, ~25 °C).
// Sesuaikan dengan datasheet aki bila tersedia.
const float OCV_V[]   = {11.36, 11.51, 11.66, 11.81, 11.96, 12.10, 12.24, 12.37, 12.50, 12.62, 12.73};
const float OCV_SOC[] = {    0,    10,    20,    30,    40,    50,    60,    70,    80,    90,   100};
const int   OCV_N     = sizeof(OCV_V) / sizeof(OCV_V[0]);

// Penyimpanan SoC ke NVS (hemat tulis flash)
const float DELTA_SIMPAN_SOC          = 1.0;                     // simpan tiap berubah 1 %
const unsigned long SIMPAN_SOC_MIN_MS = 60000;                   // paling sering tiap 1 menit
const unsigned long SIMPAN_SOC_MAKS_MS = 10UL * 60UL * 1000UL;   // perubahan kecil disimpan tiap 10 menit
const unsigned long DT_MAKS_MS        = 60000;   // celah sampel > 60 s dipotong (data dianggap hilang)

// ---------- Taksiran daya untuk dashboard (kontrak telemetri) ----------
const float EFISIENSI_INVERTER = 0.9;   // load_w = ac_w / 0,9
const float P_IDLE_INVERTER_W  = 4.0;   // pv_w = p + load_w + P_idle

// ---------- Interval ----------
const unsigned long INTERVAL_SENSOR   = 2000;    // baca sensor + logika + telemetri MQTT
const unsigned long INTERVAL_RIWAYAT  = 60000;   // tulis riwayat Firebase
const unsigned long WIFI_RETRY        = 10000;
const unsigned long MQTT_RETRY        = 5000;
const unsigned long FB_RETRY          = 30000;
const unsigned long FB_TOKEN_UMUR     = 50UL * 60UL * 1000UL;   // token Firebase berlaku 60 menit
const unsigned long BATT_DATA_TIMEOUT = 10000;   // data aki > 10 s -> dianggap hilang

// ============================================================
// VARIABEL INTERNAL
// ============================================================

WiFiClientSecure netMqtt;
PubSubClient     mqtt(netMqtt);
PZEM004Tv30      pzem(PZEM_SERIAL, PZEM_RX_PIN, PZEM_TX_PIN);
INA226_WE        ina226(INA_I2C_ADDR);
Preferences      pref;

// Kanal: otomatis = mode AUTO; want = perintah MANUAL terakhir dari dashboard
struct Kanal { bool otomatis; bool on; bool want; };
Kanal kanal[JUMLAH_KANAL] = {{true, false, false}, {true, false, false}, {true, false, false}};

// Pengaturan dari dashboard (disimpan di NVS)
float         floatV      = FLOAT_V_BAWAAN;
unsigned long waitSec     = WAIT_SEC_BAWAAN;
int           prioritas[JUMLAH_KANAL] = {0, 1, 2};   // indeks kanal, urut dari prioritas tertinggi

// Baterai
bool  inaSiap        = false;
bool  adaDataBaterai = false;
float bateraiV       = 0.0;
float bateraiA       = NAN;
unsigned long lastBattValid = 0;

// SoC (Coulomb counting)
double sisaAh       = 0.5 * KAPASITAS_AH;   // muatan tersisa (Ah efektif), double supaya
                                            // tambahan kecil tiap 2 s tidak hilang pembulatan
bool   socValid     = false;   // sudah punya acuan (NVS / OCV / sinkron penuh)
float  socAcuanUji  = NAN;     // MODE_UJI: SoC saat logika pertama kali punya SoC valid
bool   statusPenuh  = false;   // true sejak sinkron penuh sampai SoC < BATAS_PENUH_SOC
bool   adaIntegrasi = false;
unsigned long lastIntegrasi = 0;
bool   syaratPenuhAktif = false;
unsigned long syaratPenuhSejak = 0;
bool   istirahatAktif = false;
unsigned long istirahatSejak = 0;
float  socTersimpan = -100.0;
unsigned long lastSimpanSoC = 0;
double ahMasuk = 0, ahKeluar = 0;   // total Ah terukur sejak boot (diagnostik)

// PZEM
bool  acValid = false;
float acV = 0, acW = 0, acKwh = 0, acPf = 0;

// Logika load shifting
int  hitungTinggi = 0;    // sampel berturut-turut kondisi tambah beban terpenuhi
int  hitungRendah = 0;    // sampel berturut-turut kondisi lepas beban terpenuhi
bool pernahLepas  = false;
unsigned long lastLepas = 0;

// MQTT
String topikTelemetri, topikStatus, topikOnline, topikConfig, topikCmdAwal;
char   clientId[32];
bool   statusBerubah = true;

// Firebase
String fbToken, fbUid, fbRumah = "rumah1";
bool   fbSiap = false;
unsigned long fbLoginSejak = 0, fbCobaTerakhir = 0, fbKejadianCoba = 0;

// Riwayat (rata-rata 30 sampel untuk Firebase)
double sumV = 0, sumI = 0, sumP = 0;
int    nSampel = 0;
bool   limitTerakhir = false, kurasTerakhir = false;

// Antrean kejadian AUTO ON/OFF yang belum terkirim ke Firebase
struct Kejadian { uint8_t kanal; bool on; long long ts; };
const int ANTREAN_MAKS = 12;
Kejadian antrean[ANTREAN_MAKS];
int jumlahAntrean = 0;

unsigned long lastSensor = 0, lastRiwayat = 0, lastMqttTry = 0;

// ============================================================
// WAKTU (NTP, WIB)
// ============================================================

bool waktuValid() { return time(nullptr) > 1700000000; }   // sudah lewat tahun 2023
long long epochMs() { return (long long)time(nullptr) * 1000LL; }

void tanggalWIB(char* out, size_t n) {
  time_t t = time(nullptr);
  struct tm w;
  localtime_r(&t, &w);   // configTime(7 * 3600) -> waktu lokal = WIB
  strftime(out, n, "%Y-%m-%d", &w);
}

// ============================================================
// PENGATURAN (NVS)
// ============================================================

void simpanPengaturan() {
  char urut[4];
  for (int i = 0; i < JUMLAH_KANAL; i++) urut[i] = '0' + prioritas[i];
  urut[3] = '\0';
  pref.begin("lsh", false);
  pref.putFloat("floatV", floatV);
  pref.putULong("waitSec", waitSec);
  pref.putString("prio", urut);
  pref.end();
}

void cetakPengaturan(const char* sumber) {
  Serial.printf("[CONFIG] (%s) penuh: V >= %.2f V (float %.2f) & |I| <= %.2f A selama %lu menit, "
                "lepas: SoC < %.0f %% atau V < %.2f V, tunggu %lu s, prioritas %s -> %s -> %s\n",
                sumber, floatV - 0.1, floatV, ARUS_EKOR_A, T_SINKRON_MS / 60000UL,
                BATAS_LEPAS_SOC, TEGANGAN_AMAN, waitSec,
                NAMA_KANAL[prioritas[0]], NAMA_KANAL[prioritas[1]], NAMA_KANAL[prioritas[2]]);
}

void muatPengaturan() {
  pref.begin("lsh", true);
  float f         = pref.getFloat("floatV", FLOAT_V_BAWAAN);
  unsigned long w = pref.getULong("waitSec", WAIT_SEC_BAWAAN);
  String urut     = pref.getString("prio", "012");
  pref.end();

  if (f >= 12.5 && f <= 15.0) floatV = f;
  if (w >= 5 && w <= 3600)    waitSec = w;
  if (urut.length() == 3) {
    int p[3];
    bool ok = true;
    for (int i = 0; i < 3; i++) {
      p[i] = urut[i] - '0';
      if (p[i] < 0 || p[i] > 2) ok = false;
    }
    if (ok && p[0] != p[1] && p[0] != p[2] && p[1] != p[2]) {
      for (int i = 0; i < 3; i++) prioritas[i] = p[i];
    }
  }
  cetakPengaturan("NVS");
#if MODE_UJI
  Serial.println("[UJI] MODE_UJI = 1: syarat PENUH & 13,5 V diganti SoC acuan. Kembalikan ke 0 setelah uji!");
#endif
}

// ============================================================
// RELAY & KEJADIAN
// ============================================================

void tulisRelay(int pin, bool on) {
  digitalWrite(pin, RELAY_ACTIVE_LOW ? (on ? LOW : HIGH) : (on ? HIGH : LOW));
}

void catatKejadian(int idx, bool on) {
  if (jumlahAntrean >= ANTREAN_MAKS) {
    Serial.println("[FB] Antrean kejadian penuh, kejadian ini tidak dicatat.");
    return;
  }
  antrean[jumlahAntrean].kanal = idx;
  antrean[jumlahAntrean].on    = on;
  antrean[jumlahAntrean].ts    = waktuValid() ? epochMs() : 0;
  jumlahAntrean++;
}

// olehOtomatis = true bila diubah logika load shifting (dicatat ke Firebase kejadian).
// Perintah MANUAL dicatat sendiri oleh dashboard.
void setKanal(int idx, bool on, bool olehOtomatis) {
  if (kanal[idx].on == on) return;
  tulisRelay(RELAY_PINS[idx], on);
  kanal[idx].on = on;
  statusBerubah = true;
  Serial.printf("[RELAY] %s (%s) -> %s%s\n", ID_KANAL[idx], NAMA_KANAL[idx],
                on ? "ON" : "OFF", olehOtomatis ? " [AUTO]" : " [MANUAL]");
  if (olehOtomatis) catatKejadian(idx, on);
}

// ============================================================
// SoC BATERAI (COULOMB COUNTING)
// ============================================================

float teganganPenuh() { return floatV - 0.1; }

float socSekarang() { return (float)(sisaAh / KAPASITAS_AH * 100.0); }
void  aturSoC(float persen) { sisaAh = (double)persen / 100.0 * KAPASITAS_AH; }

// Kondisi yang dipakai logika beban, telemetri, dan riwayat
// Batas SoC lepas beban: 90 % (normal) atau SoC acuan - 5 % (MODE_UJI)
float batasLepasSoc() {
#if MODE_UJI
  if (!isnan(socAcuanUji)) return socAcuanUji - TURUN_SOC_UJI;
#endif
  return BATAS_LEPAS_SOC;
}
bool socRendah()     { return socValid && socSekarang() < batasLepasSoc(); }
#if MODE_UJI
// MODE_UJI: tidak perlu PENUH & 13,5 V; cukup SoC belum turun 5 % dari acuan dan V >= TEGANGAN_AMAN
bool kondisiTambah() { return socValid && !isnan(socAcuanUji) && !socRendah() && bateraiV >= TEGANGAN_AMAN; }
#else
bool kondisiTambah() { return statusPenuh && bateraiV >= teganganPenuh(); }   // penuh + ada surplus PV
#endif
bool kondisiLepas()  { return bateraiV < TEGANGAN_AMAN || socRendah(); }

// Interpolasi linier tabel OCV -> SoC (%)
float socDariOcv(float v) {
  if (v <= OCV_V[0])         return OCV_SOC[0];
  if (v >= OCV_V[OCV_N - 1]) return OCV_SOC[OCV_N - 1];
  for (int j = 1; j < OCV_N; j++) {
    if (v < OCV_V[j]) {
      float f = (v - OCV_V[j - 1]) / (OCV_V[j] - OCV_V[j - 1]);
      return OCV_SOC[j - 1] + f * (OCV_SOC[j] - OCV_SOC[j - 1]);
    }
  }
  return OCV_SOC[OCV_N - 1];
}

// Simpan SoC ke NVS hanya bila berubah cukup banyak / cukup lama (hemat siklus tulis flash)
void simpanSoC(bool paksa) {
  if (!socValid) return;
  unsigned long now = millis();
  float soc   = socSekarang();
  float delta = fabs(soc - socTersimpan);
  if (!paksa) {
    if (now - lastSimpanSoC < SIMPAN_SOC_MIN_MS) return;
    bool berubahBanyak = delta >= DELTA_SIMPAN_SOC;
    bool lamaBerubah   = delta >= 0.05 && now - lastSimpanSoC >= SIMPAN_SOC_MAKS_MS;
    if (!berubahBanyak && !lamaBerubah) return;
  }
  pref.begin("lsh", false);
  pref.putFloat("soc", soc);
  pref.end();
  socTersimpan  = soc;
  lastSimpanSoC = now;
}

void muatSoC() {
  pref.begin("lsh", true);
  float s = pref.isKey("soc") ? pref.getFloat("soc", NAN) : NAN;
  pref.end();

  if (!isnan(s) && s >= 0.0 && s <= 100.0) {
    // Status PENUH tidak ikut dipulihkan: harus dibuktikan ulang lewat sinkron penuh
    aturSoC(fminf(s, MAKS_SOC_HITUNG));
    socValid     = true;
    socTersimpan = socSekarang();
    Serial.printf("[SOC] Dipulihkan dari NVS: %.1f %%\n", socSekarang());
  } else {
    Serial.println("[SOC] Belum ada SoC tersimpan -> ditaksir dari OCV (aki istirahat 30 menit) "
                   "atau 100 % saat sinkron penuh.");
  }
}

// Integrasi arus x selang waktu nyata.
// INA226 merata-rata ~2,13 s, jadi bateraiA = arus rata-rata selama selang ini:
// aturan persegi (I x dt) dengan nilai ini adalah taksiran paling tepat.
void integrasiArus() {
  unsigned long now = millis();
  if (!adaIntegrasi) {   // sampel pertama: belum ada selang waktu
    adaIntegrasi  = true;
    lastIntegrasi = now;
    return;
  }
  unsigned long dtMs = now - lastIntegrasi;
  lastIntegrasi = now;
  if (dtMs > DT_MAKS_MS) {
    Serial.printf("[SOC] Celah data %lu s -> hanya %lu s yang dihitung.\n",
                  dtMs / 1000UL, DT_MAKS_MS / 1000UL);
    dtMs = DT_MAKS_MS;
  }

  if (isnan(bateraiA)) return;                     // arus di luar batas ukur: selang ini dilewati
  double i = bateraiA;
  if (fabs(i) < ARUS_DEADBAND_A) return;           // offset/noise tidak dihitung

  double jam = dtMs / 3600000.0;
  double dAh;
  if (i > 0) {
    // Mengisi: sebagian muatan hilang jadi panas/gas -> dikali efisiensi coulomb
    ahMasuk += i * jam;
    dAh = i * EFISIENSI_CAS * jam;
  } else {
    // Membuang: arus besar menguras kapasitas efektif lebih cepat (Peukert).
    // Di bawah arus rating tidak dikoreksi (tidak memberi "bonus" kapasitas).
    double iLepas = -i;
    ahKeluar += iLepas * jam;
    double iEfektif = (iLepas > ARUS_RATING_A)
                      ? ARUS_RATING_A * pow(iLepas / ARUS_RATING_A, (double)PEUKERT_K)
                      : iLepas;
    dAh = -iEfektif * jam;
  }

  double batasAtas = (statusPenuh ? 100.0 : MAKS_SOC_HITUNG) / 100.0 * KAPASITAS_AH;
  sisaAh += dAh;
  if (sisaAh > batasAtas) sisaAh = batasAtas;
  if (sisaAh < 0.0)       sisaAh = 0.0;
}

// Sinkron PENUH: SCC menahan tegangan dan arus cas sudah mengecil sampai arus ekor
void cekSinkronPenuh() {
  bool syarat = bateraiV >= teganganPenuh() && !isnan(bateraiA) && fabs(bateraiA) <= ARUS_EKOR_A;
  if (!syarat) {
    syaratPenuhAktif = false;
    return;
  }
  if (!syaratPenuhAktif) {
    syaratPenuhAktif = true;
    syaratPenuhSejak = millis();
    return;
  }
  if (millis() - syaratPenuhSejak < T_SINKRON_MS) return;

  if (!statusPenuh) {
    if (socValid) {
      // Selisih ini bahan kalibrasi EFISIENSI_CAS / PEUKERT_K
      Serial.printf("[SOC] Sinkron PENUH (%.2f V, %.2f A, %lu menit). SoC hitung %.1f %% -> 100 %% (koreksi %+.1f %%)\n",
                    bateraiV, bateraiA, T_SINKRON_MS / 60000UL, socSekarang(), 100.0 - socSekarang());
    } else {
      Serial.printf("[SOC] Sinkron PENUH pertama (%.2f V, %.2f A) -> SoC 100 %%\n", bateraiV, bateraiA);
    }
    statusPenuh = true;
    socValid    = true;
    aturSoC(100.0);
    simpanSoC(true);
  } else {
    aturSoC(100.0);   // selama kondisi penuh bertahan, SoC dijaga tepat 100 %
  }
}

// Taksiran SoC awal dari OCV, hanya bila belum ada acuan sama sekali
void cekIstirahat() {
  bool diam = !isnan(bateraiA) && fabs(bateraiA) <= ARUS_ISTIRAHAT_A && bateraiV < OCV_V_MAKS;
  if (!diam) {
    istirahatAktif = false;
    return;
  }
  if (!istirahatAktif) {
    istirahatAktif = true;
    istirahatSejak = millis();
    return;
  }
  if (socValid || millis() - istirahatSejak < T_ISTIRAHAT_MS) return;

  float s = fminf(socDariOcv(bateraiV), MAKS_SOC_OCV);
  aturSoC(s);
  socValid = true;
  Serial.printf("[SOC] Taksiran awal dari OCV %.2f V (istirahat %lu menit) -> SoC %.0f %%\n",
                bateraiV, T_ISTIRAHAT_MS / 60000UL, s);
  simpanSoC(true);
}

// Dipanggil tiap ada sampel INA226 baru yang valid
void perbaruiSoC() {
  integrasiArus();
  cekSinkronPenuh();
  cekIstirahat();

  if (statusPenuh && socSekarang() < BATAS_PENUH_SOC) {
    statusPenuh = false;
    Serial.printf("[SOC] SoC %.1f %% < %.0f %% -> status PENUH dilepas (menunggu sinkron penuh berikutnya).\n",
                  socSekarang(), BATAS_PENUH_SOC);
  }
  simpanSoC(false);
}

void cetakDetailSoC() {
  if (socValid) Serial.printf("[SOC] SoC %.1f %% (%.2f dari %.1f Ah efektif)", socSekarang(), sisaAh, KAPASITAS_AH);
  else          Serial.print("[SOC] SoC belum punya acuan");
  Serial.printf(" | status %s", statusPenuh ? "PENUH" : "belum penuh");
  if (syaratPenuhAktif) {
    Serial.printf(" | syarat sinkron %lu/%lu s", (millis() - syaratPenuhSejak) / 1000UL, T_SINKRON_MS / 1000UL);
  }
  if (istirahatAktif && !socValid) {
    Serial.printf(" | istirahat %lu/%lu menit", (millis() - istirahatSejak) / 60000UL, T_ISTIRAHAT_MS / 60000UL);
  }
  Serial.printf(" | sejak boot: masuk %.2f Ah, keluar %.2f Ah\n", ahMasuk, ahKeluar);
}

// ============================================================
// LOGIKA LOAD SHIFTING (SoC + TEGANGAN BATERAI)
// ============================================================

int sampelNaik() {   // waitSec dalam jumlah sampel 2 detik
  int n = (int)((waitSec * 1000UL) / INTERVAL_SENSOR);
  return n < 1 ? 1 : n;
}

// Kanal AUTO prioritas tertinggi yang masih OFF (-1 bila tidak ada)
int kanalBerikutnya() {
  for (int n = 0; n < JUMLAH_KANAL; n++) {
    int k = prioritas[n];
    if (kanal[k].otomatis && !kanal[k].on) return k;
  }
  return -1;
}

// Kanal AUTO prioritas terendah yang sedang ON (-1 bila tidak ada)
int kanalTerakhirOn() {
  for (int n = JUMLAH_KANAL - 1; n >= 0; n--) {
    int k = prioritas[n];
    if (kanal[k].otomatis && kanal[k].on) return k;
  }
  return -1;
}

int jumlahAutoOn() {
  int n = 0;
  for (int k = 0; k < JUMLAH_KANAL; k++) if (kanal[k].otomatis && kanal[k].on) n++;
  return n;
}

// Dipanggil tiap 2 detik. sampelBaru = true jika INA226 baru saja terbaca valid.
void jalankanLoadShifting(bool sampelBaru) {
  bool dataValid = adaDataBaterai && (millis() - lastBattValid < BATT_DATA_TIMEOUT);

  if (!dataValid) {
    // Fail-safe: tanpa data baterai, semua kanal AUTO dimatikan
    if (jumlahAutoOn() > 0) Serial.println("[AUTO] Data baterai hilang -> semua kanal AUTO dimatikan.");
    for (int k = 0; k < JUMLAH_KANAL; k++) {
      if (kanal[k].otomatis) setKanal(k, false, true);
    }
    hitungTinggi     = 0;
    hitungRendah     = 0;
    syaratPenuhAktif = false;   // timer sinkron & istirahat diulang setelah data kembali
    istirahatAktif   = false;
    return;
  }
  if (!sampelBaru) return;

#if MODE_UJI
  if (socValid && isnan(socAcuanUji)) {
    socAcuanUji = socSekarang();
    Serial.printf("[UJI] SoC acuan %.1f %%: beban AUTO dinyalakan bila V >= %.2f V, dilepas bila SoC < %.1f %% atau V < %.2f V.\n",
                  socAcuanUji, TEGANGAN_AMAN, batasLepasSoc(), TEGANGAN_AMAN);
  }
#endif

  hitungTinggi = kondisiTambah() ? hitungTinggi + 1 : 0;
  hitungRendah = kondisiLepas()  ? hitungRendah + 1 : 0;

  bool masaJeda = pernahLepas && (millis() - lastLepas < JEDA_SETELAH_LEPAS);
  int  terakhir = kanalTerakhirOn();
  int  berikut  = kanalBerikutnya();

  // 1. SoC rendah / tegangan turun -> lepas kanal AUTO prioritas terendah yang sedang ON
  if (terakhir >= 0 && hitungRendah >= SAMPEL_TURUN) {
    if (socRendah()) {
      Serial.printf("[AUTO] SoC %.1f %% < %.1f %% -> lepas %s. Penambahan beban ditunda %lu menit.\n",
                    socSekarang(), batasLepasSoc(), NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
    } else {
      Serial.printf("[AUTO] Tegangan %.2f V < %.2f V -> lepas %s. Penambahan beban ditunda %lu menit.\n",
                    bateraiV, TEGANGAN_AMAN, NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
    }
    setKanal(terakhir, false, true);
    hitungTinggi = 0;
    hitungRendah = 0;
    pernahLepas  = true;
    lastLepas    = millis();
  }
  // 2. Aki PENUH (sinkron) & SCC masih menahan tegangan stabil -> nyalakan kanal AUTO berikutnya
  else if (berikut >= 0 && hitungTinggi >= sampelNaik() && !masaJeda) {
#if MODE_UJI
    Serial.printf("[UJI] SoC %.1f %% >= %.1f %% & %.2f V >= %.2f V stabil %lu s -> nyalakan %s\n",
                  socSekarang(), batasLepasSoc(), bateraiV, TEGANGAN_AMAN, waitSec, NAMA_KANAL[berikut]);
#else
    Serial.printf("[AUTO] Aki PENUH (SoC %.1f %%, %.2f V >= %.2f V) stabil %lu s -> nyalakan %s\n",
                  socSekarang(), bateraiV, teganganPenuh(), waitSec, NAMA_KANAL[berikut]);
#endif
    setKanal(berikut, true, true);
    hitungTinggi = 0;
  }
}

// ============================================================
// MQTT: STATUS, TELEMETRI, PERINTAH, CONFIG
// ============================================================

void buatStatus(char* buf, size_t n) {
  int len = snprintf(buf, n, "{");
  for (int k = 0; k < JUMLAH_KANAL; k++) {
    len += snprintf(buf + len, n - len, "%s\"%s\":{\"mode\":\"%s\",\"on\":%s",
                    k ? "," : "", ID_KANAL[k], kanal[k].otomatis ? "AUTO" : "MANUAL",
                    kanal[k].on ? "true" : "false");
    if (!kanal[k].otomatis) {
      len += snprintf(buf + len, n - len, ",\"want\":%s", kanal[k].want ? "true" : "false");
    }
    len += snprintf(buf + len, n - len, "}");
  }
  snprintf(buf + len, n - len, ",\"proteksi\":false}");   // logika ini tidak punya proteksi
}

// Kirim status (retained) bila ada perubahan, atau paksa saat (re)connect
void kirimStatus(bool paksa) {
  if (!mqtt.connected()) return;
  if (!paksa && !statusBerubah) return;
  char buf[256];
  buatStatus(buf, sizeof(buf));
  if (mqtt.publish(topikStatus.c_str(), buf, true)) statusBerubah = false;
}

float arusAman() { return isnan(bateraiA) ? 0.0 : bateraiA; }

void publishTelemetri() {
  if (!mqtt.connected() || !adaDataBaterai) return;
  if (millis() - lastBattValid >= BATT_DATA_TIMEOUT) return;
  if (!waktuValid()) {
    Serial.println("[MQTT] Telemetri ditunda: jam NTP belum tersinkron.");
    return;
  }

  float i = arusAman();
  float p = bateraiV * i;
  char buf[400];
  int len = snprintf(buf, sizeof(buf),
    "{\"v\":%.2f,\"i\":%.2f,\"p\":%.1f,\"limit\":%s,\"kuras\":%s,\"ts\":%lld",
    bateraiV, i, p,
    kondisiTambah() ? "true" : "false",   // aki PENUH (SoC) & SCC menahan tegangan = ada surplus
    kondisiLepas()  ? "true" : "false",   // SoC < batas lepas atau V < aman
    epochMs());

  if (socValid) {
    len += snprintf(buf + len, sizeof(buf) - len, ",\"soc\":%.1f", socSekarang());
  }
#if MODE_UJI
  len += snprintf(buf + len, sizeof(buf) - len, ",\"uji\":true");   // dashboard menampilkan peringatan MODE UJI
#endif

  if (acValid) {
    float loadW = acW / EFISIENSI_INVERTER;
    float pvW   = p + loadW + P_IDLE_INVERTER_W;
    if (pvW < 0) pvW = 0;
    len += snprintf(buf + len, sizeof(buf) - len,
      ",\"ac_v\":%.1f,\"ac_w\":%.1f,\"ac_kwh\":%.3f,\"ac_pf\":%.2f,\"load_w\":%.1f,\"pv_w\":%.1f",
      acV, acW, acKwh, acPf, loadW, pvW);
  }
  snprintf(buf + len, sizeof(buf) - len, "}");

  mqtt.publish(topikTelemetri.c_str(), buf, false);
}

int indeksKanal(const char* id) {
  for (int k = 0; k < JUMLAH_KANAL; k++) if (strcmp(id, ID_KANAL[k]) == 0) return k;
  return -1;
}

// cmd/chN: {"mode":"AUTO"} atau {"mode":"MANUAL","on":true/false}
void terimaPerintah(int k, const byte* data, unsigned int len) {
  JsonDocument doc;
  if (deserializeJson(doc, data, len)) {
    Serial.printf("[CMD] Perintah %s bukan JSON, diabaikan.\n", ID_KANAL[k]);
    return;
  }
  const char* mode = doc["mode"] | "";

  if (strcmp(mode, "AUTO") == 0) {
    // Kembali diatur logika; relay dibiarkan sampai keputusan berikutnya
    kanal[k].otomatis = true;
    statusBerubah = true;
    Serial.printf("[CMD] %s (%s) -> AUTO\n", ID_KANAL[k], NAMA_KANAL[k]);
  } else if (strcmp(mode, "MANUAL") == 0 && doc["on"].is<bool>()) {
    bool on = doc["on"];
    kanal[k].otomatis = false;
    kanal[k].want     = on;
    setKanal(k, on, false);
    statusBerubah = true;
    Serial.printf("[CMD] %s (%s) -> MANUAL %s\n", ID_KANAL[k], NAMA_KANAL[k], on ? "ON" : "OFF");
  } else {
    Serial.printf("[CMD] Perintah %s tidak dikenal, diabaikan.\n", ID_KANAL[k]);
  }
}

// config: {"floatV":13.6,"kurasA":0.5,"protV":11.9,"waitSec":60,"windowStart":"07:30",
//          "windowEnd":"15:45","priority":["ch1","ch2","ch3"]}
void terimaConfig(const byte* data, unsigned int len) {
  if (len == 0) return;
  JsonDocument doc;
  if (deserializeJson(doc, data, len)) {
    Serial.println("[CONFIG] Bukan JSON, diabaikan.");
    return;
  }
  bool berubah = false;

  if (doc["floatV"].is<float>()) {
    float f = doc["floatV"];
    if (f >= 12.5 && f <= 15.0 && fabs(f - floatV) > 0.001) { floatV = f; berubah = true; }
  }
  if (doc["waitSec"].is<float>()) {
    long w = (long)doc["waitSec"].as<float>();
    if (w >= 5 && w <= 3600 && (unsigned long)w != waitSec) { waitSec = w; berubah = true; }
  }
  JsonArrayConst pr = doc["priority"].as<JsonArrayConst>();
  if (pr.size() == JUMLAH_KANAL) {
    int baru[JUMLAH_KANAL];
    bool ok = true;
    for (int n = 0; n < JUMLAH_KANAL; n++) {
      const char* id = pr[n] | "";
      baru[n] = indeksKanal(id);
      if (baru[n] < 0) ok = false;
    }
    if (ok && baru[0] != baru[1] && baru[0] != baru[2] && baru[1] != baru[2]) {
      for (int n = 0; n < JUMLAH_KANAL; n++) {
        if (prioritas[n] != baru[n]) { prioritas[n] = baru[n]; berubah = true; }
      }
    }
  }

  if (berubah) {
    simpanPengaturan();       // tulis NVS hanya bila nilainya benar-benar berubah
    hitungTinggi     = 0;     // mulai hitung ulang dengan nilai baru
    syaratPenuhAktif = false; // ambang tegangan penuh mungkin berubah
    cetakPengaturan("dashboard");
  }
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String t(topic);
  if (t == topikConfig) {
    terimaConfig(payload, length);
    return;
  }
  if (t.startsWith(topikCmdAwal)) {
    int k = indeksKanal(t.substring(topikCmdAwal.length()).c_str());
    if (k >= 0) terimaPerintah(k, payload, length);
  }
  // status dikirim dari loop(), bukan dari sini (buffer PubSubClient dipakai bersama)
}

// ============================================================
// WIFI & MQTT (non-blocking)
// ============================================================

void connectWiFi() {
  Serial.printf("[WiFi] Connect ke %s ", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(500);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WiFi] Connected. IP: %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n[WiFi] GAGAL connect. Akan dicoba ulang di loop.");
  }
}

void jagaWiFi() {
  static unsigned long lastTry = 0;
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - lastTry < WIFI_RETRY) return;
  lastTry = millis();
  Serial.println("[WiFi] Terputus. Mencoba reconnect...");
  WiFi.reconnect();
}

bool connectMqtt() {
  Serial.printf("[MQTT] Connecting ke %s:%d (TLS) sebagai %s ... ", MQTT_HOST, MQTT_PORT, clientId);

  // LWT: broker mengirim "0" (retain) ke topik online bila ESP32 putus mendadak
  bool ok = mqtt.connect(clientId, MQTT_USERNAME, MQTT_PASSWORD, topikOnline.c_str(), 1, true, "0");
  if (!ok) {
    Serial.printf("GAGAL (rc=%d)\n", mqtt.state());
    if (mqtt.state() == 4 || mqtt.state() == 5) Serial.println("[MQTT] Cek MQTT_USERNAME / MQTT_PASSWORD di bagian AKUN & JARINGAN");
    return false;
  }
  Serial.println("OK");

  mqtt.publish(topikOnline.c_str(), "1", true);
  mqtt.subscribe(topikConfig.c_str(), 1);
  mqtt.subscribe((topikCmdAwal + "+").c_str(), 1);
  Serial.printf("[MQTT] Subscribed: %s, %s+\n", topikConfig.c_str(), topikCmdAwal.c_str());

  kirimStatus(true);
  return true;
}

void jagaMqtt() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (mqtt.connected()) {
    mqtt.loop();
    return;
  }
  if (millis() - lastMqttTry < MQTT_RETRY) return;
  lastMqttTry = millis();
  if (!waktuValid()) {   // TLS butuh jam yang benar untuk memeriksa sertifikat
    Serial.println("[MQTT] Menunggu jam NTP sebelum connect...");
    return;
  }
  connectMqtt();
}

// ============================================================
// FIREBASE REALTIME DATABASE (REST API)
// ============================================================

String urlDb(const String& jalur) {
  String dasar = FB_DATABASE_URL;
  if (dasar.endsWith("/")) dasar.remove(dasar.length() - 1);
  return dasar + "/" + jalur + ".json?auth=" + fbToken;
}

// metode: "GET", "PUT", "POST". Mengembalikan kode HTTP (<= 0 bila gagal tersambung).
int httpKirim(const char* metode, const String& url, const String& isi, String* balasan) {
  WiFiClientSecure klien;
  klien.setInsecure();   // sertifikat Google tidak diperiksa (lihat catatan)
  klien.setHandshakeTimeout(15);
  HTTPClient http;
  http.setConnectTimeout(8000);
  http.setTimeout(8000);
  if (!http.begin(klien, url)) return -1;
  http.addHeader("Content-Type", "application/json");

  int kode;
  if (strcmp(metode, "GET") == 0)      kode = http.GET();
  else if (strcmp(metode, "PUT") == 0) kode = http.PUT(isi);
  else                                 kode = http.POST(isi);

  if (balasan && kode > 0) *balasan = http.getString();
  http.end();
  return kode;
}

bool loginFirebase() {
  fbCobaTerakhir = millis();
  Serial.println("[FB] Login akun perangkat...");

  String url = String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FB_API_KEY;
  JsonDocument req;
  req["email"]             = FB_EMAIL;
  req["password"]          = FB_PASSWORD;
  req["returnSecureToken"] = true;
  String isi;
  serializeJson(req, isi);

  String balasan;
  int kode = httpKirim("POST", url, isi, &balasan);
  if (kode != 200) {
    Serial.printf("[FB] Login GAGAL (HTTP %d) %s\n", kode, balasan.substring(0, 160).c_str());
    fbSiap = false;
    return false;
  }

  JsonDocument filter;
  filter["idToken"] = true;
  filter["localId"] = true;
  JsonDocument doc;
  if (deserializeJson(doc, balasan.c_str(), balasan.length(), DeserializationOption::Filter(filter))) {
    Serial.println("[FB] Balasan login tidak bisa dibaca.");
    return false;
  }
  fbToken = (const char*)(doc["idToken"] | "");
  fbUid   = (const char*)(doc["localId"] | "");
  if (fbToken.length() == 0) return false;
  fbLoginSejak = millis();

  // pengguna/<uid>/rumah -> "rumah1"
  String r;
  if (httpKirim("GET", urlDb("pengguna/" + fbUid + "/rumah"), "", &r) == 200) {
    r.trim();
    r.replace("\"", "");
    if (r.length() > 0 && r != "null") fbRumah = r;
  }
  Serial.printf("[FB] Login OK. Rumah: %s\n", fbRumah.c_str());
  fbSiap = true;
  return true;
}

bool firebaseDiisi() { return strlen(FB_API_KEY) > 0 && strlen(FB_DATABASE_URL) > 0; }

void jagaFirebase() {
  if (!firebaseDiisi()) {
    static bool sudahInfo = false;
    if (!sudahInfo) {
      Serial.println("[FB] FB_API_KEY / FB_DATABASE_URL belum diisi -> Firebase dilewati (MQTT tetap jalan).");
      sudahInfo = true;
    }
    return;
  }
  if (WiFi.status() != WL_CONNECTED || !waktuValid()) return;
  bool perluLogin = !fbSiap || (millis() - fbLoginSejak > FB_TOKEN_UMUR);
  if (!perluLogin) return;
  if (fbCobaTerakhir != 0 && millis() - fbCobaTerakhir < FB_RETRY) return;
  loginFirebase();
}

void kumpulkanRiwayat() {
  float i = arusAman();
  sumV += bateraiV;
  sumI += i;
  sumP += bateraiV * i;
  nSampel++;
  limitTerakhir = kondisiTambah();
  kurasTerakhir = kondisiLepas();
}

// rumah/<r>/telemetri/<YYYY-MM-DD WIB>/<detik-unix> tiap 60 s
void tulisRiwayat() {
  if (nSampel == 0) return;
  double v = sumV / nSampel, i = sumI / nSampel, p = sumP / nSampel;
  sumV = sumI = sumP = 0;
  nSampel = 0;

  if (!fbSiap || WiFi.status() != WL_CONNECTED || !waktuValid()) return;

  // SoC adalah keadaan (bukan rata-rata): yang dicatat nilai saat ini
  char socStr[20] = "";
  if (socValid) snprintf(socStr, sizeof(socStr), ",\"soc\":%.1f", socSekarang());

  char isi[320];
  snprintf(isi, sizeof(isi),
    "{\"v\":%.2f,\"i\":%.2f,\"p\":%.1f,\"limit\":%s,\"kuras\":%s,\"proteksi\":false,"
    "\"ch1\":%s,\"ch2\":%s,\"ch3\":%s,\"m1\":\"%s\",\"m2\":\"%s\",\"m3\":\"%s\"%s}",
    v, i, p, limitTerakhir ? "true" : "false", kurasTerakhir ? "true" : "false",
    kanal[0].on ? "true" : "false", kanal[1].on ? "true" : "false", kanal[2].on ? "true" : "false",
    kanal[0].otomatis ? "AUTO" : "MANUAL", kanal[1].otomatis ? "AUTO" : "MANUAL",
    kanal[2].otomatis ? "AUTO" : "MANUAL", socStr);

  char tanggal[12];
  tanggalWIB(tanggal, sizeof(tanggal));
  String jalur = "rumah/" + fbRumah + "/telemetri/" + tanggal + "/" + String((long)time(nullptr));

  int kode = httpKirim("PUT", urlDb(jalur), isi, nullptr);
  if (kode == 200) {
    Serial.println("[FB] Riwayat tersimpan.");
  } else {
    Serial.printf("[FB] Gagal menyimpan riwayat (HTTP %d).\n", kode);
    if (kode == 401) fbSiap = false;   // token kedaluwarsa -> login ulang
  }
}

// Kirim 1 kejadian per panggilan (maks tiap 3 s) supaya loop tidak tertahan lama
void kirimKejadian() {
  if (jumlahAntrean == 0 || !fbSiap || WiFi.status() != WL_CONNECTED) return;
  if (millis() - fbKejadianCoba < 3000) return;
  fbKejadianCoba = millis();

  Kejadian& e = antrean[0];
  char ts[24];
  if (e.ts > 0) snprintf(ts, sizeof(ts), "%lld", e.ts);
  else          snprintf(ts, sizeof(ts), "{\".sv\":\"timestamp\"}");

  char isi[160];
  snprintf(isi, sizeof(isi), "{\"ts\":%s,\"kanal\":\"%s\",\"jenis\":\"%s\",\"sumber\":\"Otomatis\"}",
           ts, ID_KANAL[e.kanal], e.on ? "AUTO ON" : "AUTO OFF");

  int kode = httpKirim("POST", urlDb("rumah/" + fbRumah + "/kejadian"), isi, nullptr);
  if (kode == 200) {
    for (int n = 1; n < jumlahAntrean; n++) antrean[n - 1] = antrean[n];
    jumlahAntrean--;
  } else {
    Serial.printf("[FB] Gagal mencatat kejadian (HTTP %d), dicoba lagi.\n", kode);
    if (kode == 401) fbSiap = false;
  }
}

// ============================================================
// INA226 — BATERAI
// ============================================================

bool initINA226() {
  if (!ina226.init()) return false;
  ina226.setResistorRange(R_SHUNT_OHM);
  // 256 sampel x 4,156 ms x 2 (shunt + bus) ≈ 2,13 s ≈ INTERVAL_SENSOR.
  // Tiap pembacaan = rata-rata arus ~2 detik terakhir, jadi pulsa PWM dari SCC
  // dan lonjakan beban ikut terhitung (sebelumnya 16 x 1,1 ms x 2 = 35 ms saja
  // per 2 detik, sisa waktunya tidak terukur).
  ina226.setAverage(INA226_AVERAGE_256);
  ina226.setConversionTime(INA226_CONV_TIME_4156);
  ina226.setMeasureMode(INA226_CONTINUOUS);
  ina226.waitUntilConversionCompleted();   // menunggu ~2 s untuk konversi pertama
  return true;
}

// Return true jika ada sampel baru yang valid
bool bacaBaterai() {
  if (!inaSiap) {
    inaSiap = initINA226();
    if (!inaSiap) {
      Serial.println("[INA226] Tidak terdeteksi. Cek wiring & alamat I2C.");
      return false;
    }
    Serial.println("[INA226] Terdeteksi & dikonfigurasi.");
  }

  ina226.readAndClearFlags();   // wajib untuk memperbarui flag overflow

  float shunt_mV = ina226.getShuntVoltage_mV();
  float bus_V    = ina226.getBusVoltage_V();
  float cur_mA   = ina226.getCurrent_mA();

  uint8_t err = ina226.getI2cErrorCode();
  if (err != 0) {
    Serial.printf("[INA226] Error I2C (kode %d). Data dilewati.\n", err);
    inaSiap = false;   // inisialisasi ulang di siklus berikutnya
    return false;
  }

  bool arusValid = !ina226.overflow && fabs(shunt_mV) < SHUNT_FULLSCALE_mV * 0.99;
  if (!arusValid) Serial.println("[INA226] PERINGATAN: arus di luar batas ukur shunt (tegangan tetap valid).");

  bateraiV = bus_V;
  bateraiA = arusValid ? (ARUS_CHARGING_POSITIF ? cur_mA : -cur_mA) / 1000.0 - OFFSET_ARUS_A : NAN;

  adaDataBaterai = true;
  lastBattValid  = millis();
  return true;
}

// ============================================================
// PZEM-004T — DAYA AC BEBAN
// ============================================================

void bacaPzem() {
  acV = pzem.voltage();
  if (isnan(acV)) {   // PZEM tidak menjawab: lewati pembacaan lain supaya loop tidak lambat
    if (acValid) Serial.println("[PZEM] ERROR: tidak bisa baca tegangan. Cek wiring/power AC.");
    acValid = false;
    return;
  }
  acW   = pzem.power();
  acKwh = pzem.energy();
  acPf  = pzem.pf();
  if (isnan(acW))   acW = 0;
  if (isnan(acKwh)) acKwh = 0;
  if (isnan(acPf))  acPf = 0;
  acValid = true;
}

void tampilkanStatus() {
  // Tegangan & arus baterai (INA226)
  if (adaDataBaterai && millis() - lastBattValid < BATT_DATA_TIMEOUT) {
    Serial.printf("[STATUS] Baterai %.2f V %.2f A", bateraiV, arusAman());
  } else {
    Serial.print("[STATUS] Baterai -- V (INA226 tidak terbaca)");
  }

  // SoC
  if (socValid) Serial.printf(" | SoC %.1f %%%s", socSekarang(), statusPenuh ? " PENUH" : "");
  else          Serial.print(" | SoC --");

  // Tegangan & daya AC (PZEM)
  if (acValid) {
    Serial.printf(" | PZEM %.1f V  %.1f W", acV, acW);
  } else {
    Serial.print(" | PZEM tidak terbaca");
  }

  // Status relay
  Serial.print(" | ");
  for (int k = 0; k < JUMLAH_KANAL; k++) {
    Serial.printf("%s=%s ", ID_KANAL[k], kanal[k].on ? "ON" : "off");
  }
  Serial.println();
}

// ============================================================
// PERINTAH SERIAL MONITOR
// ============================================================

void bacaPerintahSerial() {
  if (!Serial.available()) return;
  String s = Serial.readStringUntil('\n');
  s.trim();
  s.toLowerCase();
  if (s.length() == 0) return;

  if (s == "soc") {
    cetakDetailSoC();
  } else if (s == "soc reset") {
    socValid     = false;
    statusPenuh  = false;
    socTersimpan = -100.0;
    pref.begin("lsh", false);
    pref.remove("soc");
    pref.end();
    Serial.println("[SOC] SoC dihapus. Menunggu taksiran OCV (istirahat 30 menit) atau sinkron penuh.");
  } else if (s.startsWith("soc ")) {
    String angka = s.substring(4);
    angka.trim();
    char* akhir = nullptr;
    float v = strtof(angka.c_str(), &akhir);
    if (akhir == angka.c_str() || v < 0.0 || v > 100.0) {
      Serial.println("[SOC] Nilai harus 0-100, contoh: soc 85");
      return;
    }
    socValid    = true;
    statusPenuh = (v >= 100.0);   // 100 = dianggap sudah sinkron penuh
    aturSoC(statusPenuh ? 100.0 : fminf(v, MAKS_SOC_HITUNG));
    simpanSoC(true);
    Serial.printf("[SOC] SoC diset manual: %.1f %%%s\n", socSekarang(), statusPenuh ? " (status PENUH)" : "");
  } else {
    Serial.println("[SERIAL] Perintah: soc | soc <0-100> | soc reset");
  }
}

// ============================================================
// SETUP & LOOP
// ============================================================

void setup() {
  // Relay OFF dulu (HIGH), baru jadikan OUTPUT -> tidak "klik ON" sesaat saat boot
  for (int k = 0; k < JUMLAH_KANAL; k++) {
    tulisRelay(RELAY_PINS[k], false);
    pinMode(RELAY_PINS[k], OUTPUT);
  }
  tulisRelay(RELAY_IN4_PIN, false);
  pinMode(RELAY_IN4_PIN, OUTPUT);

  Serial.begin(115200);
  Serial.setTimeout(50);   // readStringUntil tidak menahan loop lama
  delay(500);
  Serial.println("\n=== ESP32 Load Shifting A-02 (SoC Coulomb counting) -> dashboard ===");

  muatPengaturan();
  muatSoC();
  Serial.printf("[SOC] Kapasitas %.1f Ah, Peukert %.2f, efisiensi cas %.2f, deadband %.2f A\n",
                KAPASITAS_AH, PEUKERT_K, EFISIENSI_CAS, ARUS_DEADBAND_A);
  Serial.println("[SOC] Perintah Serial: soc | soc <0-100> | soc reset");

  // INA226
  Wire.begin(SDA_PIN, SCL_PIN);
  inaSiap = initINA226();
  if (inaSiap) {
    Serial.printf("[INA226] Siap. Shunt %.4f Ohm, arus maks %.1f A, rata-rata ~2,1 s\n",
                  R_SHUNT_OHM, SHUNT_FULLSCALE_mV / R_SHUNT_OHM / 1000.0);
  } else {
    Serial.println("[INA226] GAGAL init. Akan dicoba ulang; kanal AUTO tetap OFF.");
  }
  Serial.println("[PZEM] UART2 (RX=16, TX=17)");

  // Topik MQTT (SPEC 5.1)
  String awal = String(MQTT_PREFIX) + "/";
  topikTelemetri = awal + "telemetri";
  topikStatus    = awal + "status";
  topikOnline    = awal + "online";
  topikConfig    = awal + "config";
  topikCmdAwal   = awal + "cmd/";

  // WiFi
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  String mac = WiFi.macAddress();
  mac.replace(":", "");
  snprintf(clientId, sizeof(clientId), "esp32-a02-%s", mac.substring(6).c_str());
  connectWiFi();

  // Jam NTP (WIB = UTC+7), wajib untuk ts telemetri, tanggal riwayat, dan TLS
  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");
  Serial.print("[NTP] Sinkron jam");
  for (int n = 0; n < 20 && !waktuValid(); n++) {
    delay(500);
    Serial.print(".");
  }
  if (waktuValid()) {
    char tgl[12];
    tanggalWIB(tgl, sizeof(tgl));
    Serial.printf(" OK (%s WIB)\n", tgl);
  } else {
    Serial.println(" belum berhasil, dicoba terus di latar belakang.");
  }

  // MQTT over TLS
#ifdef PAKAI_CA_EMQX
  netMqtt.setCACert(EMQX_CA_CERT);
#else
  netMqtt.setInsecure();
  Serial.println("[MQTT] Catatan: sertifikat CA EMQX belum dipasang -> TLS tanpa verifikasi (cukup untuk uji).");
#endif
  netMqtt.setHandshakeTimeout(15);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);   // nama host (bukan IP) -> SNI terkirim
  mqtt.setCallback(onMqttMessage);
  mqtt.setKeepAlive(60);
  mqtt.setBufferSize(1024);
  mqtt.setSocketTimeout(10);

  Serial.printf("[AUTO] Beban ON bertahap bila aki PENUH (sinkron) & V >= %.2f V selama %lu s, "
                "dilepas bila SoC < %.0f %% atau V < %.2f V selama %d s\n",
                teganganPenuh(), waitSec, BATAS_LEPAS_SOC, TEGANGAN_AMAN, SAMPEL_TURUN * 2);
}

void loop() {
  jagaWiFi();
  jagaMqtt();
  bacaPerintahSerial();

  unsigned long now = millis();
  if (now - lastSensor >= INTERVAL_SENSOR) {
    lastSensor = now;

    bool sampelBaru = bacaBaterai();
    if (sampelBaru) perbaruiSoC();      // Coulomb counting, sinkron penuh, taksiran OCV
    jalankanLoadShifting(sampelBaru);   // tetap jalan walau offline
    bacaPzem();
    if (sampelBaru) kumpulkanRiwayat();
    tampilkanStatus();
    publishTelemetri();
  }

  kirimStatus(false);   // hanya terkirim bila ada perubahan relay / mode

  jagaFirebase();
  if (millis() - lastRiwayat >= INTERVAL_RIWAYAT) {
    lastRiwayat = millis();
    tulisRiwayat();
  }
  kirimKejadian();
}

// ------------------------------------------------------------
// Reset energi PZEM (opsional): pzem.resetEnergy();
// Hati-hati: menghapus counter kWh permanen di chip PZEM.
// ------------------------------------------------------------
