/*
 * ============================================================
 *  FIRMWARE ESP32 LOAD SHIFTING A-02 (LOGIKA BERBASIS TEGANGAN)
 *  Tersambung ke dashboard https://lsh-a02.vercel.app
 *  - MQTT     : EMQX Cloud, TLS port 8883 (docs/kontrak-firmware.md)
 *  - Firebase : riwayat tiap 60 s + log kejadian AUTO ON/OFF
 * ============================================================
 *
 *  Logika keputusan BERBASIS SoC (SPEC 7.41), dievaluasi tiap 2 detik:
 *  1. Tiap 2 detik ESP32 membaca tegangan & arus aki dari INA226 dan
 *     menghitung SoC (coulomb counting, di bawah).
 *  2. Jika SoC >= socNyala (bawaan 95 %) DAN aki tidak sedang menyuplai
 *     (arus >= -0,1 A) bertahan selama waitSec (bawaan 60 s), nyalakan
 *     1 kanal AUTO berikutnya sesuai prioritas (bawaan: Pompa -> Pemanas -> LED).
 *  3. Jika SoC < socLepas (bawaan 80 %) bertahan selama waitSec, lepas kanal
 *     AUTO prioritas TERENDAH yang menyala. Pengaman cadangan: tegangan
 *     < 12,0 V selama 6 detik juga melepas beban (bila SoC melenceng).
 *  4. Setelah ada beban dilepas, penambahan beban ditunda 10 menit.
 *  4a. Selama SoC BELUM terkalibrasi (belum pernah penuh / belum disamakan),
 *     keputusan kembali memakai TEGANGAN seperti kode lama:
 *     nyala bila V >= floatV - 0,1 selama waitSec, lepas bila V < 12,7 V 6 detik.
 *  5. Jika data INA226 hilang > 10 s, semua kanal AUTO dimatikan.
 *  6. Kanal yang dibuat MANUAL dari dashboard tidak diubah logika ini.
 *  7. Logika tetap berjalan walau WiFi / MQTT / Firebase terputus.
 *
 *  SoC aki (SPEC 7.27): coulomb counting dari arus INA226 tiap 2 detik
 *  (Ah masuk x 0,9 efisiensi, Ah keluar penuh) terhadap kapasitas aki.
 *  - Kalibrasi 100%: V >= tegangan penuh dan |I| < 0,3 A selama 5 menit
 *    (charger/SCC sudah membatasi arus = aki penuh).
 *  - Nilai awal tanpa riwayat: taksiran dari tegangan (belum terkalibrasi).
 *  - Disimpan di NVS tiap 10 menit & saat penuh, tetap ada setelah restart.
 *  - Bisa disamakan dengan layar PZEM-015: dashboard kirim cmd/soc {"soc":79}.
 *
 *  Sensor daya sumber (SPEC 7.29, opsional): INA226 #2 alamat 0x41 + shunt #2
 *  10 A/75 mV di kabel + SCC BAT+ -> F2 (ikut mengukur charger expo).
 *  Bila terdeteksi: telemetri pv_v, pv_i, pv_w TERUKUR + "pv_ukur":true.
 *  Bila tidak ada: pv_w tetap taksiran lama (tanpa pv_ukur), alat tetap jalan.
 *  - Dikirim di telemetri: soc (%), soc_kal (pernah dikalibrasi penuh / disamakan),
 *    ah_keluar (Ah bersih keluar sejak terakhir penuh, untuk uji kapasitas/SoH).
 *
 *  Yang bisa diubah dari dashboard (halaman Pengaturan -> MQTT config,
 *  disimpan di NVS supaya tetap dipakai setelah restart):
 *  - Tegangan float (floatV) -> TEGANGAN_PENUH = floatV - 0,1
 *                               (bawaan 13,6 -> 13,5 V, sama dengan kode lama)
 *  - Waktu tunggu (waitSec)  -> lama V harus bertahan penuh sebelum
 *                               menambah 1 beban
 *  - Prioritas (priority)    -> urutan kanal
 *  - Ambang SoC (socNyala, socLepas) -> batas nyala / lepas beban (%)
 *  - Kapasitas aki (kapasitasAh) -> kapasitas terukur untuk SoC (bawaan 27 Ah)
 *  Ambang kuras, tegangan proteksi, dan jendela jam TIDAK dipakai
 *  logika ini.
 *
 *  Library (Library Manager Arduino IDE):
 *  - PubSubClient by Nick O'Leary
 *  - ArduinoJson  by Benoit Blanchon (versi 7)
 *  - PZEM004Tv30  by Jakub Mandula
 *  - INA226_WE    by Wolfgang Ewald
 *  WiFi, WiFiClientSecure, HTTPClient, Preferences sudah bawaan board ESP32.
 *
 *  Struktur folder: lsh_a02/lsh_a02.ino (nama folder = nama file) + lsh_a02/rahasia.h.
 *  Password (WiFi, MQTT, Firebase) ada di rahasia.h: salin dari ../rahasia.example.h lalu isi.
 *  rahasia.h TIDAK ikut ke GitHub (.gitignore), jadi file .ino ini aman di-push.
 *
 *  Wiring (PCB baseboard, SPEC bagian 3):
 *  - INA226 lewat header H5: SDA GPIO21, SCL GPIO22, 3,3 V, GND
 *  - INA226 #2 (opsional, 0x41: A0 -> VS) paralel di I2C yang sama; shunt #2 di kabel + SCC BAT+ -> F2,
 *    IN+ sisi SCC, IN- sisi F2, VBS -> IN- (docs/panduan-sensor-sumber.md)
 *    Shunt eksternal 50 A / 75 mV di kabel negatif aki (R100 modul dilepas)
 *  - PZEM-004T: TX PZEM -> GPIO16, RX PZEM <- GPIO17, VCC 3,3 V (H2 pin 1)
 *  - Relay (urutan sesuai modul terpasang, uji 29 Okt 2026, SPEC 7.18):
 *           CH1 GPIO32 (Pompa), CH2 GPIO33 (Pemanas), CH3 GPIO25 (LED),
 *           CH4 GPIO26 tidak dipakai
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
// AKUN & JARINGAN: WIFI_*, MQTT_*, FB_* ada di rahasia.h (tidak ikut GitHub)
// ============================================================
#include "rahasia.h"

// Sertifikat CA EMQX belum dipasang -> TLS tanpa verifikasi sertifikat (cukup untuk uji).

// ============================================================
// KONFIGURASI
// ============================================================

// ---------- Kanal relay (aktif LOW, terminal NO) ----------
// Gambar PCB Rev 1.0: IN1..IN4 = GPIO 26/25/33/32. Di modul yang terpasang urutannya TERBALIK
// (uji 29 Okt 2026: GPIO26 -> CH4, 25 -> CH3, 33 -> CH2), jadi CH1/CH2/CH3 = GPIO 32/33/25.
// Bila kabel modul sudah dibetulkan sesuai gambar PCB, kembalikan ke {26, 25, 33} dan RELAY_IN4_PIN = 32.
const int   JUMLAH_KANAL     = 3;
const int   RELAY_PINS[3]    = {32, 33, 25};          // CH1 Pompa, CH2 Pemanas, CH3 LED
const int   RELAY_IN4_PIN    = 26;                    // CH4 tidak dipakai, dijaga OFF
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
// Tegangan bus < ini = pin VBS INA226 tidak mendapat tegangan (F5 / kabel W12b), BUKAN aki kosong (SPEC 7.30)
const float TEGANGAN_SENSOR_MIN   = 5.0;

// ---------- INA226 #2: daya sumber (SCC/charger), opsional (SPEC 7.29) ----------
#define INA2_I2C_ADDR 0x41                  // A0 -> VS
const float R_SHUNT2_OHM        = 0.0075;   // shunt #2 10 A / 75 mV
const float ARUS_SUMBER_MIN_A   = 0.02;     // di bawah ini dianggap 0 (derau)
const unsigned long INA2_COBA_MS = 30000;   // coba deteksi ulang tiap 30 s bila belum ada

// ---------- Logika tegangan baterai ----------
// Celah 13,5 -> 12,7 V = hysteresis: di antara dua nilai ini status beban ditahan.
const float FLOAT_V_BAWAAN  = 13.6;   // TEGANGAN_PENUH = floatV - 0,1 = 13,5 V
const float TEGANGAN_AMAN   = 12.7;   // V, < ini = aki mulai terkuras -> lepas beban
const int   SAMPEL_TURUN    = 3;      // 3 x 2 s = 6 detik stabil sebelum lepas 1 beban
const unsigned long WAIT_SEC_BAWAAN    = 60;                      // = SAMPEL_NAIK 30 di kode lama
const unsigned long JEDA_SETELAH_LEPAS = 10UL * 60UL * 1000UL;   // 10 menit

// ---------- Keputusan berbasis SoC (SPEC 7.41) ----------
// Dipakai bila SoC sudah terkalibrasi (socKal); sebelum itu logika tegangan di atas yang dipakai.
const float SOC_NYALA_BAWAAN       = 95.0;    // %: SoC >= ini (dan aki tidak menyuplai) bertahan waitSec -> nyalakan 1 kanal
const float SOC_LEPAS_BAWAAN       = 80.0;    // %: SoC < ini bertahan waitSec -> lepas 1 kanal prioritas terendah
const float ARUS_TIDAK_MENYUPLAI_A = -0.10;   // A: arus aki >= ini = sumber masih menutup semua beban (tidak menambah beban bila lebih kecil)
const float TEGANGAN_DARURAT       = 12.0;    // V: pengaman cadangan bila SoC melenceng (6 detik)

// ---------- Taksiran daya untuk dashboard (kontrak telemetri) ----------
const float EFISIENSI_INVERTER = 0.9;   // load_w = ac_w / 0,9
const float P_IDLE_INVERTER_W  = 4.0;   // pv_w = p + load_w + P_idle

// ---------- SoC aki: coulomb counting dari arus INA226 (SPEC 7.27) ----------
const float KAPASITAS_AH_BAWAAN = 27.0;   // 3 x 9 Ah paralel (label); diganti dari dashboard bila sudah diuji
const float EFISIENSI_ISI       = 0.90;   // aki timbal: ±90% Ah yang masuk benar-benar tersimpan
const float ARUS_PENUH_A        = 0.30;   // V >= penuh dan |I| < ini selama LAMA_PENUH_MS -> SoC = 100%
const unsigned long LAMA_PENUH_MS       = 5UL * 60UL * 1000UL;
const unsigned long INTERVAL_SIMPAN_SOC = 10UL * 60UL * 1000UL;   // NVS ditulis jarang supaya flash awet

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
INA226_WE        inaSumber(INA2_I2C_ADDR);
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
bool  teganganOk     = false;   // VBS terbaca wajar (>= TEGANGAN_SENSOR_MIN)
unsigned long lastPesanVbs = 0;

// Sumber (INA226 #2)
bool  inaSumberSiap = false, adaSumber = false;
float sumberV = 0, sumberA = 0;
unsigned long lastSumberValid = 0, lastSumberCoba = 0;

// SoC (coulomb counting)
float kapasitasAh = KAPASITAS_AH_BAWAAN;
float socAh       = NAN;    // Ah tersimpan di aki; NAN = belum ada nilai awal
float ahKeluar    = 0;      // Ah bersih keluar sejak terakhir penuh (tidak dibatasi), untuk uji kapasitas
bool  socKal      = false;  // pernah dikalibrasi 100% oleh charger/SCC
unsigned long penuhSejak = 0, lastSocTick = 0, lastSocSimpan = 0;

// PZEM
bool  acValid = false;
float acV = 0, acW = 0, acKwh = 0, acPf = 0;

// Logika load shifting
int  hitungTinggi = 0;    // sampel berturut-turut V >= TEGANGAN_PENUH
int  hitungRendah = 0;    // sampel berturut-turut syarat lepas (SoC < socLepas, atau V < TEGANGAN_AMAN tanpa SoC)
int  hitungDarurat = 0;   // sampel berturut-turut V < TEGANGAN_DARURAT (pengaman cadangan mode SoC)
float socNyala = SOC_NYALA_BAWAAN, socLepas = SOC_LEPAS_BAWAAN;
bool  pakaiSoc = false;   // keputusan sedang memakai SoC (true) atau tegangan (false, SoC belum ada)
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
double sumPv = 0;   // rata-rata daya sumber terukur (INA226 #2) untuk riwayat
int    nPv = 0;
double sumAcW = 0;  // rata-rata daya AC PZEM-004T untuk riwayat (SPEC 7.33)
int    nAc = 0;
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
  pref.putFloat("kapAh", kapasitasAh);
  pref.putFloat("socOn", socNyala);
  pref.putFloat("socOff", socLepas);
  pref.end();
}

void cetakPengaturan(const char* sumber) {
  Serial.printf("[CONFIG] (%s) SoC nyala >= %.0f%%, lepas < %.0f%% | tanpa SoC: penuh >= %.2f V (float %.2f), aman %.2f V | tunggu %lu s, prioritas %s -> %s -> %s, aki %.1f Ah\n",
                sumber, socNyala, socLepas, floatV - 0.1, floatV, TEGANGAN_AMAN, waitSec,
                NAMA_KANAL[prioritas[0]], NAMA_KANAL[prioritas[1]], NAMA_KANAL[prioritas[2]], kapasitasAh);
}

void muatPengaturan() {
  pref.begin("lsh", true);
  float f         = pref.getFloat("floatV", FLOAT_V_BAWAAN);
  unsigned long w = pref.getULong("waitSec", WAIT_SEC_BAWAAN);
  String urut     = pref.getString("prio", "012");
  float kap       = pref.getFloat("kapAh", KAPASITAS_AH_BAWAAN);
  float sOn       = pref.getFloat("socOn", SOC_NYALA_BAWAAN);
  float sOff      = pref.getFloat("socOff", SOC_LEPAS_BAWAAN);
  pref.end();

  if (sOn >= 50 && sOn <= 100 && sOff >= 10 && sOff <= sOn - 5) { socNyala = sOn; socLepas = sOff; }
  if (kap >= 5 && kap <= 60) kapasitasAh = kap;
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
// LOGIKA LOAD SHIFTING (HANYA TEGANGAN BATERAI)
// ============================================================

float teganganPenuh() { return floatV - 0.1; }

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
  bool dataValid = adaDataBaterai && (millis() - lastBattValid < BATT_DATA_TIMEOUT) && teganganOk;

  if (!dataValid) {
    // Fail-safe: tanpa data tegangan (INA226 hilang ATAU VBS 0 V), semua kanal AUTO dimatikan
    if (jumlahAutoOn() > 0)
      Serial.println(teganganOk || !adaDataBaterai ? "[AUTO] Data baterai hilang -> semua kanal AUTO dimatikan."
                                                   : "[AUTO] Tegangan aki tidak terbaca (VBS) -> semua kanal AUTO dimatikan.");
    for (int k = 0; k < JUMLAH_KANAL; k++) {
      if (kanal[k].otomatis) setKanal(k, false, true);
    }
    hitungTinggi = 0;
    hitungRendah = 0;
    hitungDarurat = 0;
    return;
  }
  if (!sampelBaru) return;

  // SPEC 7.41/7.46: keputusan memakai SoC coulomb counting begitu nilainya ada (terkalibrasi atau belum).
  // Tegangan hanya dipakai bila SoC belum ada sama sekali (memori kosong & VBS belum terbaca).
  pakaiSoc = !isnan(socAh);
  float soc = socPersen();
  bool syaratNyala = pakaiSoc ? (soc >= socNyala && arusAman() >= ARUS_TIDAK_MENYUPLAI_A) : (bateraiV >= teganganPenuh());
  bool syaratLepas = pakaiSoc ? (soc < socLepas) : (bateraiV < TEGANGAN_AMAN);
  hitungTinggi  = syaratNyala ? hitungTinggi + 1 : 0;
  hitungRendah  = syaratLepas ? hitungRendah + 1 : 0;
  hitungDarurat = (pakaiSoc && bateraiV < TEGANGAN_DARURAT) ? hitungDarurat + 1 : 0;
  // SoC tidak naik lagi seketika setelah beban dilepas, jadi pelepasan berikutnya menunggu waitSec (bukan 6 detik)
  int perluTurun = pakaiSoc ? sampelNaik() : SAMPEL_TURUN;

  bool masaJeda = pernahLepas && (millis() - lastLepas < JEDA_SETELAH_LEPAS);
  int  terakhir = kanalTerakhirOn();
  int  berikut  = kanalBerikutnya();

  // 1. SoC (atau tegangan) turun -> lepas kanal AUTO prioritas terendah yang sedang ON
  if (terakhir >= 0 && (hitungRendah >= perluTurun || hitungDarurat >= SAMPEL_TURUN)) {
    if (hitungDarurat >= SAMPEL_TURUN)
      Serial.printf("[AUTO] Pengaman: tegangan %.2f V < %.2f V -> lepas %s.\n", bateraiV, TEGANGAN_DARURAT, NAMA_KANAL[terakhir]);
    else if (pakaiSoc)
      Serial.printf("[AUTO] SoC %.1f%% < %.0f%% selama %lu s -> lepas %s.\n", soc, socLepas, waitSec, NAMA_KANAL[terakhir]);
    else
      Serial.printf("[AUTO] (SoC belum ada) Tegangan %.2f V < %.2f V -> lepas %s.\n", bateraiV, TEGANGAN_AMAN, NAMA_KANAL[terakhir]);
    Serial.printf("[AUTO] Penambahan beban ditunda %lu menit.\n", JEDA_SETELAH_LEPAS / 60000UL);
    setKanal(terakhir, false, true);
    hitungTinggi  = 0;
    hitungRendah  = 0;
    hitungDarurat = 0;
    pernahLepas   = true;
    lastLepas     = millis();
  }
  // 2. SoC tinggi & sumber masih menutup beban (atau tegangan penuh) -> nyalakan kanal AUTO berikutnya
  else if (berikut >= 0 && hitungTinggi >= sampelNaik() && !masaJeda) {
    if (pakaiSoc)
      Serial.printf("[AUTO] SoC %.1f%% >= %.0f%% dan arus %.2f A (tidak menyuplai) selama %lu s -> nyalakan %s\n",
                    soc, socNyala, arusAman(), waitSec, NAMA_KANAL[berikut]);
    else
      Serial.printf("[AUTO] (SoC belum ada) Tegangan %.2f V >= %.2f V stabil %lu s -> nyalakan %s\n",
                    bateraiV, teganganPenuh(), waitSec, NAMA_KANAL[berikut]);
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

// ============================================================
// SoC AKI — COULOMB COUNTING (SPEC 7.27)
// ============================================================

// Taksiran kasar dari tegangan aki timbal 12 V (sama dengan dashboard), hanya untuk nilai awal
float socDariTegangan(float v) {
  const float t[8][2] = {{11.8, 0}, {12.0, 10}, {12.2, 25}, {12.4, 45}, {12.6, 65}, {12.8, 85}, {13.2, 93}, {13.6, 100}};
  if (v <= t[0][0]) return 0;
  for (int k = 1; k < 8; k++) {
    if (v <= t[k][0]) return t[k - 1][1] + (v - t[k - 1][0]) / (t[k][0] - t[k - 1][0]) * (t[k][1] - t[k - 1][1]);
  }
  return 100;
}

float socPersen() { return isnan(socAh) ? NAN : 100.0 * socAh / kapasitasAh; }

void simpanSoc() {
  if (isnan(socAh)) return;
  pref.begin("lsh", false);
  pref.putFloat("socAh", socAh);
  pref.putFloat("ahKeluar", ahKeluar);
  pref.putBool("socKal", socKal);
  pref.end();
  lastSocSimpan = millis();
}

void muatSoc() {
  pref.begin("lsh", true);
  float s = pref.getFloat("socAh", NAN);
  ahKeluar = pref.getFloat("ahKeluar", 0);
  socKal   = pref.getBool("socKal", false);
  pref.end();
  if (!isnan(s) && s >= 0 && s <= kapasitasAh * 1.01) socAh = s;
  Serial.printf("[SOC] NVS: %s, %s\n", isnan(socAh) ? "belum ada" : String(socPersen(), 1).c_str(),
                socKal ? "terkalibrasi" : "belum terkalibrasi penuh");
}

// cmd/soc: {"soc":79} dari dashboard (Pengaturan -> Samakan dengan PZEM-015). Tidak retained.
void terimaSoc(const byte* data, unsigned int len) {
  JsonDocument doc;
  if (deserializeJson(doc, data, len) || !doc["soc"].is<float>()) {
    Serial.println("[SOC] Perintah samakan SoC tidak valid, diabaikan.");
    return;
  }
  float persen = doc["soc"];
  if (persen < 0 || persen > 100) return;
  socAh    = kapasitasAh * persen / 100.0;
  ahKeluar = kapasitasAh - socAh;
  socKal   = true;   // titik acuan dari PZEM-015
  simpanSoc();
  Serial.printf("[SOC] Disamakan dengan PZEM-015: %.0f%% (%.2f Ah dari %.1f Ah)\n", persen, socAh, kapasitasAh);
}

// Dipanggil tiap sampel INA226 baru (±2 s)
void hitungSoc() {
  unsigned long now = millis();
  float dtJam = (now - lastSocTick) / 3600000.0;
  bool celah = lastSocTick == 0 || now - lastSocTick > 10000;   // data terputus: jangan integrasikan
  lastSocTick = now;

  if (isnan(socAh) && !teganganOk) return;   // VBS 0 V: tunggu tegangan terbaca dulu
  if (isnan(socAh)) {   // pertama kali tanpa NVS: taksir dari tegangan
    socAh = kapasitasAh * socDariTegangan(bateraiV) / 100.0;
    Serial.printf("[SOC] Nilai awal dari tegangan %.2f V: %.0f%% (belum terkalibrasi)\n", bateraiV, socPersen());
    return;
  }
  float i = arusAman();
  if (!celah) {
    float dAh = (i > 0 ? i * EFISIENSI_ISI : i) * dtJam;
    socAh = constrain(socAh + dAh, 0.0f, kapasitasAh);
    ahKeluar -= dAh;
    if (ahKeluar < 0) ahKeluar = 0;
  }

  // Kalibrasi penuh: charger/SCC sudah membatasi arus pada tegangan penuh
  if (bateraiV >= teganganPenuh() && fabs(i) < ARUS_PENUH_A) {
    if (penuhSejak == 0) penuhSejak = now;
    if (now - penuhSejak >= LAMA_PENUH_MS && (socAh < kapasitasAh || !socKal || ahKeluar > 0)) {
      socAh = kapasitasAh;
      ahKeluar = 0;
      socKal = true;
      simpanSoc();
      Serial.println("[SOC] Aki penuh (V tinggi & arus kecil 5 menit) -> SoC = 100%.");
    }
  } else {
    penuhSejak = 0;
  }
  if (now - lastSocSimpan >= INTERVAL_SIMPAN_SOC) simpanSoc();
}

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
    bateraiV >= teganganPenuh() ? "true" : "false",   // "penuh" menurut logika ini
    teganganOk && bateraiV < TEGANGAN_AMAN ? "true" : "false",   // "terkuras" menurut logika ini
    epochMs());
  if (!teganganOk) len += snprintf(buf + len, sizeof(buf) - len, ",\"v_ok\":false");   // SPEC 7.30

  if (!isnan(socAh)) {
    len += snprintf(buf + len, sizeof(buf) - len, ",\"soc\":%.1f,\"soc_kal\":%s,\"ah_keluar\":%.2f",
                    socPersen(), socKal ? "true" : "false", ahKeluar);
  }
  // SPEC 7.41: dasar keputusan load shifting yang sedang dipakai
  len += snprintf(buf + len, sizeof(buf) - len, ",\"dasar\":\"%s\"", pakaiSoc ? "soc" : "tegangan");
  if (sumberValid()) {
    // INA226 #2: daya sumber TERUKUR (SPEC 7.29)
    len += snprintf(buf + len, sizeof(buf) - len, ",\"pv_v\":%.2f,\"pv_i\":%.2f,\"pv_w\":%.1f,\"pv_ukur\":true",
                    sumberV, sumberA, sumberV * sumberA);
  }
  if (acValid) {
    float loadW = acW / EFISIENSI_INVERTER;
    len += snprintf(buf + len, sizeof(buf) - len,
      ",\"ac_v\":%.1f,\"ac_w\":%.1f,\"ac_kwh\":%.3f,\"ac_pf\":%.2f,\"load_w\":%.1f",
      acV, acW, acKwh, acPf, loadW);
    if (!sumberValid()) {   // tanpa INA226 #2: taksiran lama (dashboard tidak menampilkannya)
      float pvW = p + loadW + P_IDLE_INVERTER_W;
      len += snprintf(buf + len, sizeof(buf) - len, ",\"pv_w\":%.1f", pvW < 0 ? 0 : pvW);
    }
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
//          "windowEnd":"15:45","priority":["ch1","ch2","ch3"],"kapasitasAh":27,"socNyala":95,"socLepas":80}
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
  if (doc["kapasitasAh"].is<float>()) {
    float c = doc["kapasitasAh"];
    if (c >= 5 && c <= 60 && fabs(c - kapasitasAh) > 0.01) {
      if (!isnan(socAh)) socAh = socAh * c / kapasitasAh;   // persen SoC dipertahankan
      kapasitasAh = c;
      berubah = true;
    }
  }
  if (doc["socNyala"].is<float>() && doc["socLepas"].is<float>()) {
    float on = doc["socNyala"], off = doc["socLepas"];
    if (on >= 50 && on <= 100 && off >= 10 && off <= on - 5 && (fabs(on - socNyala) > 0.01 || fabs(off - socLepas) > 0.01)) {
      socNyala = on;
      socLepas = off;
      berubah = true;
    }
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
    simpanPengaturan();   // tulis NVS hanya bila nilainya benar-benar berubah
    hitungTinggi = 0;     // mulai hitung ulang dengan nilai baru
    hitungRendah = 0;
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
    String nama = t.substring(topikCmdAwal.length());
    if (nama == "soc") {
      terimaSoc(payload, length);
      return;
    }
    int k = indeksKanal(nama.c_str());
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
    if (mqtt.state() == 4 || mqtt.state() == 5) Serial.println("[MQTT] Cek MQTT_USERNAME / MQTT_PASSWORD di rahasia.h");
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
  if (sumberValid()) {
    sumPv += sumberV * sumberA;
    nPv++;
  }
  if (acValid) {
    sumAcW += acW;
    nAc++;
  }
  limitTerakhir = bateraiV >= teganganPenuh();
  kurasTerakhir = teganganOk && bateraiV < TEGANGAN_AMAN;
}

// rumah/<r>/telemetri/<YYYY-MM-DD WIB>/<detik-unix> tiap 60 s
void tulisRiwayat() {
  if (nSampel == 0) return;
  double v = sumV / nSampel, i = sumI / nSampel, p = sumP / nSampel;
  double pv = nPv ? sumPv / nPv : -1;
  double acRata = nAc ? sumAcW / nAc : -1;
  sumAcW = 0;
  nAc = 0;
  sumV = sumI = sumP = 0;
  nSampel = 0;
  sumPv = 0;
  nPv = 0;

  if (!fbSiap || WiFi.status() != WL_CONNECTED || !waktuValid()) return;

  char isi[440];
  int n = snprintf(isi, sizeof(isi),
    "{\"v\":%.2f,\"i\":%.2f,\"p\":%.1f,\"limit\":%s,\"kuras\":%s,\"proteksi\":false,"
    "\"ch1\":%s,\"ch2\":%s,\"ch3\":%s,\"m1\":\"%s\",\"m2\":\"%s\",\"m3\":\"%s\"",
    v, i, p, limitTerakhir ? "true" : "false", kurasTerakhir ? "true" : "false",
    kanal[0].on ? "true" : "false", kanal[1].on ? "true" : "false", kanal[2].on ? "true" : "false",
    kanal[0].otomatis ? "AUTO" : "MANUAL", kanal[1].otomatis ? "AUTO" : "MANUAL",
    kanal[2].otomatis ? "AUTO" : "MANUAL");
  if (!isnan(socAh)) n += snprintf(isi + n, sizeof(isi) - n, ",\"soc\":%.1f", socPersen());
  if (pv >= 0) n += snprintf(isi + n, sizeof(isi) - n, ",\"pv_w\":%.1f,\"pv_ukur\":true", pv);
  // PZEM-004T: daya rata-rata 60 s + nilai terakhir V, kWh, PF (SPEC 7.33)
  if (acRata >= 0) n += snprintf(isi + n, sizeof(isi) - n, ",\"ac_w\":%.1f,\"ac_v\":%.1f,\"ac_kwh\":%.3f,\"ac_pf\":%.2f", acRata, acV, acKwh, acPf);
  snprintf(isi + n, sizeof(isi) - n, "}");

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
  ina226.setAverage(INA226_AVERAGE_16);
  ina226.setConversionTime(INA226_CONV_TIME_1100);
  ina226.setMeasureMode(INA226_CONTINUOUS);
  ina226.waitUntilConversionCompleted();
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
  teganganOk = bus_V >= TEGANGAN_SENSOR_MIN;
  if (!teganganOk && millis() - lastPesanVbs > 30000) {
    lastPesanVbs = millis();
    Serial.printf("[INA226] Tegangan aki terbaca %.2f V: pin VBS tidak mendapat tegangan. Cek F5 -> VBS (W12b). Arus tetap terbaca.\n", bus_V);
  }

  adaDataBaterai = true;
  lastBattValid  = millis();
  return true;
}

// ============================================================
// INA226 #2 — DAYA SUMBER (SCC / CHARGER), OPSIONAL (SPEC 7.29)
// ============================================================

bool initINASumber() {
  if (!inaSumber.init()) return false;
  inaSumber.setResistorRange(R_SHUNT2_OHM);
  inaSumber.setAverage(INA226_AVERAGE_512);        // SCC PWM memotong arus: rata-rata ±1 detik
  inaSumber.setConversionTime(INA226_CONV_TIME_1100);
  inaSumber.setMeasureMode(INA226_CONTINUOUS);
  return true;
}

bool sumberValid() { return adaSumber && millis() - lastSumberValid < BATT_DATA_TIMEOUT; }

// true bila INA226 #2 baru terbaca valid. Tidak ada sensor -> false, logika lain tetap jalan.
bool bacaSumber() {
  if (!inaSumberSiap) {
    if (lastSumberCoba != 0 && millis() - lastSumberCoba < INA2_COBA_MS) return false;
    lastSumberCoba = millis();
    inaSumberSiap = initINASumber();
    Serial.println(inaSumberSiap ? "[INA226#2] Terdeteksi di 0x41 (daya sumber terukur)."
                                 : "[INA226#2] Tidak ada di 0x41 -> pv_w tetap taksiran.");
    if (!inaSumberSiap) return false;
  }
  inaSumber.readAndClearFlags();
  float shunt_mV = inaSumber.getShuntVoltage_mV();
  float bus_V    = inaSumber.getBusVoltage_V();
  float cur_mA   = inaSumber.getCurrent_mA();
  if (inaSumber.getI2cErrorCode() != 0) {
    Serial.println("[INA226#2] Error I2C, dicoba lagi nanti.");
    inaSumberSiap = false;
    return false;
  }
  if (inaSumber.overflow || fabs(shunt_mV) >= SHUNT_FULLSCALE_mV * 0.99) {
    Serial.println("[INA226#2] PERINGATAN: arus sumber di luar batas ukur shunt #2.");
    return false;
  }
  float a = cur_mA / 1000.0;
  sumberV = bus_V;
  sumberA = fabs(a) < ARUS_SUMBER_MIN_A ? 0.0 : a;
  adaSumber = true;
  lastSumberValid = millis();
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
  if (!adaDataBaterai) return;
  Serial.printf("[BATT] V=%.2f V | I=%.2f A | dasar %s | naik %d/%d turun %d/%d | ",
                bateraiV, arusAman(), pakaiSoc ? "SoC" : "tegangan", hitungTinggi, sampelNaik(), hitungRendah,
                pakaiSoc ? sampelNaik() : SAMPEL_TURUN);
  for (int k = 0; k < JUMLAH_KANAL; k++) {
    Serial.printf("%s=%s(%c) ", ID_KANAL[k], kanal[k].on ? "ON " : "off", kanal[k].otomatis ? 'A' : 'M');
  }
  if (!isnan(socAh)) Serial.printf("| SoC %.1f%%%s ", socPersen(), socKal ? "" : "(blm kal)");
  if (sumberValid()) Serial.printf("| Sumber %.2f V %.2f A %.1f W ", sumberV, sumberA, sumberV * sumberA);
  if (acValid) Serial.printf("| AC %.1f V %.1f W PF %.2f", acV, acW, acPf);
  Serial.printf(" | MQTT %s FB %s\n", mqtt.connected() ? "ok" : "--", fbSiap ? "ok" : "--");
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
  delay(500);
  Serial.println("\n=== ESP32 Load Shifting A-02 (logika tegangan) -> dashboard ===");

  muatPengaturan();
  muatSoc();

  // INA226
  Wire.begin(SDA_PIN, SCL_PIN);
  inaSiap = initINA226();
  if (inaSiap) {
    Serial.printf("[INA226] Siap. Shunt %.4f Ohm, arus maks %.1f A\n",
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

  Serial.printf("[AUTO] SoC terkalibrasi: beban ON bertahap jika SoC >= %.0f%% dan aki tidak menyuplai selama %lu s, dilepas jika SoC < %.0f%% selama %lu s (pengaman V < %.1f V)\n",
                socNyala, waitSec, socLepas, waitSec, TEGANGAN_DARURAT);
  Serial.printf("[AUTO] SoC belum terkalibrasi: beban ON jika V >= %.2f V selama %lu s, dilepas jika V < %.2f V selama %d s\n",
                teganganPenuh(), waitSec, TEGANGAN_AMAN, SAMPEL_TURUN * 2);
}

void loop() {
  jagaWiFi();
  jagaMqtt();

  unsigned long now = millis();
  if (now - lastSensor >= INTERVAL_SENSOR) {
    lastSensor = now;

    bool sampelBaru = bacaBaterai();
    if (sampelBaru) hitungSoc();
    bacaSumber();   // INA226 #2, opsional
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
