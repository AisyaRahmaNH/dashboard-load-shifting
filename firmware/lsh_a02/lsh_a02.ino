/*
 * ============================================================
 *  FIRMWARE ESP32 LOAD SHIFTING A-02 (SoC COULOMB COUNTING)
 *  Tersambung ke dashboard https://lsh-a02.vercel.app
 *  - MQTT     : EMQX Cloud, TLS port 8883 (docs/kontrak-firmware.md)
 *  - Firebase : riwayat tiap 60 s + log kejadian AUTO ON/OFF
 *               (sejak 14 Nov 2026 riwayat juga memuat ac_w rata-rata 1 menit,
 *               ac_kwh register PZEM, ac_n jumlah sampel PZEM valid, dan on1..on3
 *               = porsi waktu ON tiap kanal dalam menit itu)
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
 *  2. Jika aki berstatus PENUH dan V terfilter >= TEGANGAN_PENUH (SCC masih
 *     menahan tegangan = ada surplus PV) bertahan waitSec (bawaan 60 s), nyalakan
 *     1 kanal AUTO berikutnya sesuai prioritas (bawaan: Pompa -> Pemanas -> LED).
 *     Lalu tunggu waitSec lagi.
 *  3. Jika SoC < BATAS_LEPAS_SOC (98 %) bertahan 3 sampel (6 detik), lepas kanal AUTO
 *     prioritas TERENDAH yang menyala, satu per satu, tetapi kanal AUTO terakhir
 *     (prioritas 1, bawaan Pompa) DISISAKAN. Jika SoC < BATAS_MATI_SOC (90 %) ATAU
 *     V terfilter < TEGANGAN_AMAN, kanal terakhir itu juga dilepas sampai SEMUA kanal
 *     AUTO mati (17 Nov 2026, permintaan Aisya; sama dengan dashboard).
 *     Karena EMA (konstanta waktu ±5,6 s) dan rata-rata INA226 (±2,1 s),
 *     pelepasan terjadi ±10-12 s setelah tegangan mentah turun di bawah ambang.
 *  4. Setelah ada beban dilepas, penambahan beban ditunda 10 menit.
 *  5. Jika data INA226 hilang > 10 s, semua kanal AUTO dimatikan.
 *  6. Kanal yang dibuat MANUAL dari dashboard tidak diubah logika tambah/lepas
 *     di atas, KECUALI oleh proteksi tegangan rendah (butir 8).
 *  7. Logika tetap berjalan walau WiFi / MQTT / Firebase terputus.
 *  8. Proteksi tegangan rendah (ditambahkan 14 Nov 2026; diubah 18 Nov malam):
 *     bila V mentah dan terfilter <= protV (bawaan 11,9 V) ATAU SoC < 50 %
 *     bertahan 3 sampel (6 s), kanal AUTO dimatikan dan penambahan AUTO
 *     ditahan. Pulih bila V >= protV + 0,3 V dan SoC >= 55 % selama 60 s.
 *     Kanal MANUAL TIDAK dikunci proteksi ini (glitch sesaat sempat mengunci
 *     kendali manual); kanal MANUAL hanya diputus batas keras V <= 11,5 V
 *     selama 20 s (jalankanPutusManual), tanpa penguncian. Alasan batas keras:
 *     LVD inverter (±10,5 V) terlalu dalam untuk VRLA (DoD maks 50 %).
 *     Bila data INA226 hilang, proteksi tidak bisa menilai; kanal MANUAL
 *     dibiarkan (keterbatasan, lihat log perubahan I4).
 *
 *  Yang bisa diubah dari dashboard (halaman Pengaturan -> MQTT config,
 *  disimpan di NVS supaya tetap dipakai setelah restart):
 *  - Tegangan float (floatV) -> TEGANGAN_PENUH = floatV - 0,1 (bawaan 13,5 V),
 *                               dipakai untuk sinkron penuh & syarat surplus
 *  - Waktu tunggu (waitSec)  -> lama kondisi PENUH harus bertahan sebelum
 *                               menambah 1 beban
 *  - Prioritas (priority)    -> urutan kanal
 *  - Tegangan proteksi (protV) -> ambang proteksi tegangan rendah (butir 8)
 *  Ambang kuras dan jendela jam TIDAK dipakai logika ini.
 *
 *  Filter pembacaan (ditambahkan):
 *  - Tegangan terfilter EMA (bateraiVf) dipakai untuk KEPUTUSAN saja
 *    (tambah/lepas beban, sinkron penuh, taksiran OCV). Telemetri & riwayat mentah.
 *  - Arus terfilter EMA (bateraiAf) HANYA untuk syarat sinkron penuh.
 *    Coulomb counting tetap memakai arus mentah.
 *  - Penolak lonjakan tegangan (> 2 V, maks 2 sampel berturut-turut).
 *    Akibatnya bila fuse F5 dicabut, 2 sampel 0 V dibuang (±4 s), lalu kanal
 *    dilepas satu per satu lewat aturan tegangan rendah (bukan fail-safe).
 *  - Histeresis sinkron penuh: mulai <= 0,54 A, batal bila > 0,70 A.
 *
 *  MODE UJI (dari firmware expo simulasi_a02, dipertahankan 18 Nov 2026; hanya untuk
 *  menguji logika AUTO saat aki belum penuh / tanpa matahari):
 *  - "uji on"  : syarat tambah beban = V >= V_UJI_TAMBAH, syarat lepas = V < V_UJI_LEPAS.
 *                SoC / status PENUH / floatV TIDAK dipakai dan TIDAK diubah.
 *                Waktu tunggu antarbeban = WAIT_UJI_SEC (10 s).
 *  - "uji off" : kembali ke logika normal; semua kanal AUTO dimatikan.
 *  - Mode uji hanya di RAM (hilang saat restart). Proteksi tegangan rendah (butir 8)
 *    TETAP berlaku selama mode uji.
 *  - Selama mode uji, "limit"/"kuras" di telemetri & riwayat mengikuti mode uji,
 *    bukan kondisi aki sebenarnya: data mode uji jangan dipakai sebagai bukti surplus.
 *
 *  - Dashboard juga bisa menyalakan/mematikan mode uji lewat MQTT <prefix>/cmd/uji
 *    {"on":true|false} (tidak retained, 18 Nov 2026). Selama mode uji telemetri, status, dan
 *    riwayat Firebase membawa "uji":true.
 *
 *  Perintah Serial Monitor (115200, akhiran "Newline"):
 *  - soc        : tampilkan detail SoC
 *  - soc 85     : set SoC manual 0-100 (100 = dianggap sinkron penuh)
 *  - soc reset  : hapus SoC tersimpan, taksir ulang dari OCV / sinkron penuh
 *  - uji on     : nyalakan mode uji
 *  - uji off    : matikan mode uji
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
 *  Sumber: firmware_a02 (3).ino dari Ivan (18 Nov 2026 malam, sudah memuat TAMBAHAN_UNTUK_IVAN.md: putus keras MANUAL 11,5 V, cek bacaan
 *  9-16,5 V, pulih +0,3 V, penyebab proteksi di status), blok akun dipindah ke rahasia.h; ditambah
 *  aturan pompa 90-98 % (17 Nov), mode uji lewat MQTT cmd/uji, dan ts milidetik (18 Nov).
 *
 *  Wiring (PCB baseboard, SPEC bagian 3):
 *  - INA226 lewat header H5: SDA GPIO21, SCL GPIO22, 3,3 V, GND
 *    Shunt eksternal 50 A / 75 mV di kabel negatif aki (R100 modul dilepas)
 *  - PZEM-004T: TX PZEM -> GPIO16, RX PZEM <- GPIO17, VCC 3,3 V (H2 pin 1)
 *  - Relay (sesuai RELAY_PINS di bawah): CH1 Pompa GPIO33, CH2 Pemanas GPIO25,
 *           CH3 LED GPIO26, CH4 GPIO27 dijaga OFF. (18 Nov 2026: CH2/CH3 mengikuti
 *           firmware expo simulasi_a02, yaitu {33, 25, 26}.)
 *           Catatan: dokumen PCB awal menulis IN1 GPIO26, IN2 GPIO25, IN3 GPIO33,
 *           IN4 GPIO32. Bila CH4 memang tersambung ke GPIO32, ubah RELAY_IN4_PIN.
 *  - Cabut fuse F4 saat upload lewat USB
 * ============================================================
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <Wire.h>
#include <time.h>
#include <sys/time.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <PZEM004Tv30.h>
#include <INA226_WE.h>

// ============================================================
// AKUN & JARINGAN
// ============================================================
// WIFI_SSID, WIFI_PASSWORD, MQTT_HOST, MQTT_PORT, MQTT_USERNAME, MQTT_PASSWORD, MQTT_PREFIX,
// FB_API_KEY, FB_DATABASE_URL, FB_EMAIL, FB_PASSWORD ada di rahasia.h (folder yang sama, TIDAK ikut GitHub).
// Contoh isinya: firmware/rahasia.example.h
#include "rahasia.h"

// Sertifikat CA EMQX belum dipasang -> TLS tanpa verifikasi sertifikat (cukup untuk uji).

// ============================================================
// KONFIGURASI
// ============================================================

// ---------- Kanal relay (aktif LOW, terminal NO) ----------
const int   JUMLAH_KANAL     = 3;
const int   RELAY_PINS[3]    = {33, 25, 26};          // CH1 Pompa, CH2 Pemanas, CH3 LED (sama dgn firmware expo)
const int   RELAY_IN4_PIN    = 27;                    // CH4 tidak dipakai, dijaga OFF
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

// ---------- Mode uji (perintah serial "uji on" / "uji off") ----------
const float V_UJI_TAMBAH         = 12.5;   // mode uji: beban boleh dinyalakan bila V >= ini
const float V_UJI_LEPAS          = 12.2;   // mode uji: beban dilepas bila V < ini
const unsigned long WAIT_UJI_SEC = 10;     // mode uji: waktu tunggu antarbeban (detik)

// ---------- Proteksi tegangan rendah (semua kanal, termasuk MANUAL) ----------
// Batas DoD 50 % VRLA (C-251 2.3.1) dijaga terutama oleh syarat SoC < 50 %.
// protV bawaan 11,9 V = nilai bawaan di halaman Pengaturan dashboard, sebagai cadangan
// bila SoC belum punya acuan. Menurut tabel OCV di bawah, 11,9 V istirahat = SoC ±36 %
// (50 % = 12,10 V). Saat berbeban tegangan turun (I x R dalam), jadi 11,9 V berbeban
// terjadi pada SoC lebih tinggi: ±50 % bila turun ±0,2 V (mis. 7 A x ±25 mOhm).
// Pada beban kecil, ambang tegangan baru bekerja di bawah DoD 50 % (koreksi 14 Nov 2026).
const float PROT_V_BAWAAN      = 11.9;   // V
const float PROT_V_MIN         = 10.8;   // V, batas bawah yang diterima dari dashboard
const float PROT_V_MAKS        = 12.6;   // V, batas atas (di atas ini AUTO sudah lepas di 12,7 V)
const float PROT_PULIH_DV      = 0.3;    // V, histeresis pemulihan. 18 Nov: 0,5 -> 0,3 V; 12,4 V tak tercapai aki
                                         // istirahat dengan beban diam inverter (±0,8 A) sehingga proteksi terkunci
const float V_VALID_MIN        = 9.0;    // V, bacaan INA226 di luar 9–16,5 V dianggap tidak masuk akal
const float V_VALID_MAKS       = 16.5;
const int   SAMPEL_STABIL_PROT = 5;      // sampel valid berturut-turut sebelum proteksi boleh dinilai (±10 s)
const float BATAS_PROTEKSI_SOC = 50.0;   // %, SoC < ini -> proteksi aktif
const float BATAS_PULIH_SOC    = 55.0;   // %, SoC >= ini (dan tegangan pulih) -> proteksi selesai
const int   SAMPEL_PULIH       = 30;     // 30 x 2 s = 60 s stabil sebelum pulih

// ---------- Filter pembacaan ----------
const float ALPHA_V             = 0.3;   // EMA tegangan keputusan (sampel 2 s -> konstanta waktu ±5,6 s)
const float ALPHA_A_SINKRON     = 0.2;   // EMA arus, hanya untuk syarat sinkron penuh
const float LONJAKAN_V_MAKS     = 2.0;   // V, selisih antar sampel > ini dianggap lonjakan
const int   TOLAK_BERTURUT_MAKS = 2;     // lonjakan dibuang maks segini kali berturut-turut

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
const float ARUS_EKOR_A          = 0.02 * KAPASITAS_AH;   // 2 % C = 0,54 A (syarat MULAI)
const float ARUS_EKOR_BATAL_A    = 0.026 * KAPASITAS_AH;  // 0,70 A (timer batal bila |I| melewati ini)
const unsigned long T_SINKRON_MS = 3UL * 60UL * 1000UL;   // 3 menit
const float MAKS_SOC_HITUNG      = 99.5;   // batas hasil hitungan sebelum sinkron penuh
const float BATAS_PENUH_SOC      = 98.0;   // status PENUH bertahan selama SoC >= ini
const float BATAS_LEPAS_SOC      = 98.0;   // SoC < ini -> lepas beban AUTO (14 Nov 2026: 90 -> 98, sama dengan
                                            // BATAS_PENUH_SOC, beban AUTO hanya jalan selama aki penuh;
                                            // simulasi data DESS: tambahan impor PLN 47 -> 10 kWh/th, serapan surplus tetap)
                                            // 17 Nov 2026: di 90-98 % kanal prioritas 1 (pompa) disisakan
const float BATAS_MATI_SOC       = 90.0;   // SoC < ini -> SEMUA kanal AUTO dilepas (termasuk pompa), 17 Nov 2026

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
float         protV       = PROT_V_BAWAAN;

// Proteksi tegangan rendah
bool proteksiAktif  = false;
int  hitungProteksi = 0;   // sampel berturut-turut kondisi proteksi terpenuhi
int  hitungPulih    = 0;   // sampel berturut-turut kondisi pulih terpenuhi

// Baterai
bool  inaSiap        = false;
bool  adaDataBaterai = false;
float bateraiV       = 0.0;   // mentah (telemetri, riwayat)
int   sampelStabil   = 0;     // jumlah sampel valid sejak boot / init ulang INA226
const char* protSebab = "";  // penyebab proteksi aktif: "V", "SOC", atau ""
float bateraiA       = NAN;   // mentah (coulomb counting)
float bateraiVf      = NAN;   // terfilter EMA, untuk keputusan
float bateraiAf      = NAN;   // terfilter EMA, khusus syarat sinkron penuh
int   tolakBerturut  = 0;     // penghitung penolak lonjakan
unsigned long lastBattValid = 0;

// SoC (Coulomb counting)
double sisaAh       = 0.5 * KAPASITAS_AH;   // muatan tersisa (Ah efektif), double supaya
                                            // tambahan kecil tiap 2 s tidak hilang pembulatan
bool   socValid     = false;   // sudah punya acuan (NVS / OCV / sinkron penuh)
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
bool modeUji      = false;   // hanya di RAM
void aturModeUji(bool on, const char* sumber);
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
// Riwayat AC per menit (ditambahkan 14 Nov 2026) untuk menghitung energi beban per kanal
// setelah uji: satu PZEM-004T mengukur total semua kanal, jadi yang disimpan adalah rata-rata
// daya AC dan porsi waktu ON tiap kanal dalam menit yang sama (lihat log perubahan I5).
double sumAcW = 0;
int    nAc    = 0;                  // sampel PZEM valid dalam menit ini (idealnya 30)
int    nTick  = 0;                  // jumlah siklus 2 s dalam menit ini
int    nOnKanal[JUMLAH_KANAL] = {0, 0, 0};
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
// ms Unix teliti sampai milidetik (18 Nov 2026, untuk uji latensi 5.1.8; dulu time(nullptr) x 1000 = per detik)
long long epochMs() {
  struct timeval tv;
  gettimeofday(&tv, nullptr);
  return (long long)tv.tv_sec * 1000LL + tv.tv_usec / 1000;
}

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
  pref.putFloat("protV", protV);
  pref.putString("prio", urut);
  pref.end();
}

void cetakPengaturan(const char* sumber) {
  Serial.printf("[CONFIG] (%s) penuh: V >= %.2f V (float %.2f) & |I| <= %.2f A selama %lu menit, "
                "lepas: SoC < %.0f %% atau V < %.2f V, tunggu %lu s, prioritas %s -> %s -> %s, "
                "proteksi semua kanal: V <= %.2f V atau SoC < %.0f %%\n",
                sumber, floatV - 0.1, floatV, ARUS_EKOR_A, T_SINKRON_MS / 60000UL,
                BATAS_LEPAS_SOC, TEGANGAN_AMAN, waitSec,
                NAMA_KANAL[prioritas[0]], NAMA_KANAL[prioritas[1]], NAMA_KANAL[prioritas[2]],
                protV, BATAS_PROTEKSI_SOC);
}

void muatPengaturan() {
  pref.begin("lsh", true);
  float f         = pref.getFloat("floatV", FLOAT_V_BAWAAN);
  unsigned long w = pref.getULong("waitSec", WAIT_SEC_BAWAAN);
  float pv        = pref.getFloat("protV", PROT_V_BAWAAN);
  String urut     = pref.getString("prio", "012");
  pref.end();

  if (f >= 12.5 && f <= 15.0) floatV = f;
  if (w >= 5 && w <= 3600)    waitSec = w;
  if (pv >= PROT_V_MIN && pv <= PROT_V_MAKS) protV = pv;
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
// FILTER PEMBACAAN
// ============================================================

// Tegangan untuk KEPUTUSAN: versi terfilter bila ada, mentah bila belum.
float vKeputusan() { return isnan(bateraiVf) ? bateraiV : bateraiVf; }

void filterTegangan() {
  if (isnan(bateraiVf)) bateraiVf = bateraiV;
  else                  bateraiVf += ALPHA_V * (bateraiV - bateraiVf);
}

// Arus terfilter, HANYA untuk syarat sinkron penuh (bukan coulomb counting).
void filterArusSinkron() {
  if (isnan(bateraiA)) return;   // arus di luar batas ukur: pertahankan nilai terakhir
  if (isnan(bateraiAf)) bateraiAf = bateraiA;
  else                  bateraiAf += ALPHA_A_SINKRON * (bateraiA - bateraiAf);
}

void resetFilter() {
  sampelStabil = 0;
  bateraiVf = NAN;
  bateraiAf = NAN;
  tolakBerturut = 0;
}

// ============================================================
// SoC BATERAI (COULOMB COUNTING)
// ============================================================

float teganganPenuh() { return floatV - 0.1; }

float socSekarang() { return (float)(sisaAh / KAPASITAS_AH * 100.0); }
void  aturSoC(float persen) { sisaAh = (double)persen / 100.0 * KAPASITAS_AH; }

// Kondisi yang dipakai logika beban, telemetri, dan riwayat
bool socRendah()     { return socValid && socSekarang() < BATAS_LEPAS_SOC; }
bool socSangatRendah() { return socValid && socSekarang() < BATAS_MATI_SOC; }   // < 90 %: semua AUTO lepas
bool kondisiTambah() {                     // penuh + ada surplus PV (mode uji: ambang tegangan)
  if (modeUji) return vKeputusan() >= V_UJI_TAMBAH;
  return statusPenuh && vKeputusan() >= teganganPenuh();
}
bool kondisiLepas() {
  if (modeUji) return vKeputusan() < V_UJI_LEPAS;
  return vKeputusan() < TEGANGAN_AMAN || socRendah();
}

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
  float v = vKeputusan();
  bool adaA  = !isnan(bateraiAf);
  bool mulai = v >= teganganPenuh() && adaA && fabs(bateraiAf) <= ARUS_EKOR_A;
  bool tahan = v >= teganganPenuh() && adaA && fabs(bateraiAf) <= ARUS_EKOR_BATAL_A;
  if (syaratPenuhAktif ? !tahan : !mulai) {   // histeresis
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
                    v, bateraiAf, T_SINKRON_MS / 60000UL, socSekarang(), 100.0 - socSekarang());
    } else {
      Serial.printf("[SOC] Sinkron PENUH pertama (%.2f V, %.2f A) -> SoC 100 %%\n", v, bateraiAf);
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
  float v = vKeputusan();
  bool diam = !isnan(bateraiA) && fabs(bateraiA) <= ARUS_ISTIRAHAT_A && v < OCV_V_MAKS;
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

  float s = fminf(socDariOcv(v), MAKS_SOC_OCV);
  aturSoC(s);
  socValid = true;
  Serial.printf("[SOC] Taksiran awal dari OCV %.2f V (istirahat %lu menit) -> SoC %.0f %%\n",
                v, T_ISTIRAHAT_MS / 60000UL, s);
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
  unsigned long w = modeUji ? WAIT_UJI_SEC : waitSec;
  int n = (int)((w * 1000UL) / INTERVAL_SENSOR);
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

// ---------- Proteksi tegangan rendah (semua kanal, termasuk MANUAL) ----------
bool kondisiProteksi() {
  // pemicu tegangan butuh bacaan mentah DAN terfilter sama-sama rendah (satu nilai filter yang
  // belum naik tidak bisa memicu sendirian)
  return (bateraiV <= protV && vKeputusan() <= protV) || (socValid && socSekarang() < BATAS_PROTEKSI_SOC);
}
bool kondisiPulih() {
  return vKeputusan() >= protV + PROT_PULIH_DV && (!socValid || socSekarang() >= BATAS_PULIH_SOC);
}

// Batas putus keras untuk kanal MANUAL (18 Nov malam). Tidak mengunci: perintah MANUAL ON
// berikutnya diterima lagi. Pemicu butuh bacaan mentah DAN terfilter <= 11,5 V selama 20 s,
// sehingga glitch sesaat tidak memutus beban manual.
const float V_PUTUS_MANUAL      = 11.5;   // V, di atas LVD inverter (±10,5 V)
const int   SAMPEL_PUTUS_MANUAL = 10;     // 10 x 2 s = 20 s
int hitungPutusManual = 0;
void jalankanPutusManual() {
  if (sampelStabil < SAMPEL_STABIL_PROT) { hitungPutusManual = 0; return; }
  bool rendah = bateraiV <= V_PUTUS_MANUAL && vKeputusan() <= V_PUTUS_MANUAL;
  hitungPutusManual = rendah ? hitungPutusManual + 1 : 0;
  if (hitungPutusManual < SAMPEL_PUTUS_MANUAL) return;
  hitungPutusManual = 0;
  for (int k = 0; k < JUMLAH_KANAL; k++) {
    if (!kanal[k].otomatis && kanal[k].on) {
      kanal[k].want = false;
      setKanal(k, false, false);
      Serial.printf("[PUTUS MANUAL] %s dimatikan: V %.2f V <= %.1f V selama 20 s.\n",
                    ID_KANAL[k], vKeputusan(), V_PUTUS_MANUAL);
    }
  }
}

// Dipanggil tiap sampel INA226 baru yang valid.
void jalankanProteksi() {
  if (!proteksiAktif) {
    if (sampelStabil < SAMPEL_STABIL_PROT) { hitungProteksi = 0; return; }   // data belum stabil (boot / init ulang)
    hitungProteksi = kondisiProteksi() ? hitungProteksi + 1 : 0;
    if (hitungProteksi < SAMPEL_TURUN) return;
    proteksiAktif  = true;
    protSebab      = (bateraiV <= protV && vKeputusan() <= protV) ? "V" : "SOC";
    hitungProteksi = 0;
    hitungPulih    = 0;
    statusBerubah  = true;
    Serial.printf("[PROTEKSI] AKTIF: V %.2f V (ambang %.2f V), SoC %.1f %% (ambang %.0f %%) -> semua kanal AUTO OFF; "
                  "kanal MANUAL tetap jalan (hanya diputus bila V <= 11,5 V selama 20 s).\n",
                  vKeputusan(), protV, socValid ? socSekarang() : -1.0, BATAS_PROTEKSI_SOC);
    for (int k = 0; k < JUMLAH_KANAL; k++) {
      // kanal AUTO dicatat sebagai kejadian AUTO OFF; kanal MANUAL tetap menyimpan 'want'
      // 18 Nov (malam): proteksi hanya mematikan kanal AUTO. Kanal MANUAL dilindungi batas putus
      // keras terpisah (jalankanPutusManual), agar glitch sesaat tidak mengunci kendali manual saat demo.
      if (kanal[k].on && kanal[k].otomatis) setKanal(k, false, true);
    }
    pernahLepas = true;          // kunci juga dipasang saat aktif
    lastLepas   = millis();
  } else {
    hitungPulih = kondisiPulih() ? hitungPulih + 1 : 0;
    if (hitungPulih < SAMPEL_PULIH) return;
    proteksiAktif = false;
    protSebab     = "";
    hitungPulih   = 0;
    statusBerubah = true;
    pernahLepas   = true;        // kunci penambahan AUTO 10 menit dihitung sejak PULIH
    lastLepas     = millis();    // (sebelumnya sejak aktif; dikoreksi 18 Nov 2026)
    Serial.printf("[PROTEKSI] SELESAI: V %.2f V >= %.2f V, SoC %.1f %% -> kanal MANUAL yang diminta ON dinyalakan lagi.\n",
                  vKeputusan(), protV + PROT_PULIH_DV, socValid ? socSekarang() : -1.0);
    for (int k = 0; k < JUMLAH_KANAL; k++) {
      if (!kanal[k].otomatis && kanal[k].want) setKanal(k, true, false);
    }
  }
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
    resetFilter();              // filter mulai bersih setelah data kembali
    return;
  }
  if (!sampelBaru) return;

  // Proteksi dinilai lebih dulu; selama aktif, logika tambah/lepas AUTO tidak dijalankan
  jalankanPutusManual();
  jalankanProteksi();
  if (proteksiAktif) {
    hitungTinggi = 0;
    hitungRendah = 0;
    return;
  }

  hitungTinggi = kondisiTambah() ? hitungTinggi + 1 : 0;
  hitungRendah = kondisiLepas()  ? hitungRendah + 1 : 0;

  bool masaJeda = pernahLepas && (millis() - lastLepas < JEDA_SETELAH_LEPAS);
  int  terakhir = kanalTerakhirOn();
  int  berikut  = kanalBerikutnya();

  // 1. Lepas kanal AUTO prioritas terendah yang sedang ON (17 Nov 2026):
  //    - 90 % <= SoC < 98 %         : satu per satu, kanal AUTO terakhir (prioritas 1, Pompa) DISISAKAN
  //    - SoC < 90 % atau V < 12,7 V : satu per satu sampai SEMUA kanal AUTO mati
  //    - mode uji (V < 12,2 V)      : satu per satu sampai semua mati (aturan mode uji tidak berubah)
  bool bolehLepas = modeUji || socSangatRendah() || vKeputusan() < TEGANGAN_AMAN || jumlahAutoOn() > 1;
  if (terakhir >= 0 && hitungRendah >= SAMPEL_TURUN && bolehLepas) {
    if (modeUji) {
      Serial.printf("[AUTO][UJI] Tegangan %.2f V < %.2f V -> lepas %s. Penambahan beban ditunda %lu menit.\n",
                    vKeputusan(), V_UJI_LEPAS, NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
    } else if (socSangatRendah()) {
      Serial.printf("[AUTO] SoC %.1f %% < %.0f %% -> lepas %s (semua kanal AUTO dimatikan). Penambahan beban ditunda %lu menit.\n",
                    socSekarang(), BATAS_MATI_SOC, NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
    } else if (socRendah()) {
      Serial.printf("[AUTO] SoC %.1f %% < %.0f %% -> lepas %s (kanal prioritas 1 disisakan sampai SoC < %.0f %%). Penambahan beban ditunda %lu menit.\n",
                    socSekarang(), BATAS_LEPAS_SOC, NAMA_KANAL[terakhir], BATAS_MATI_SOC, JEDA_SETELAH_LEPAS / 60000UL);
    } else {
      Serial.printf("[AUTO] Tegangan %.2f V < %.2f V -> lepas %s. Penambahan beban ditunda %lu menit.\n",
                    vKeputusan(), TEGANGAN_AMAN, NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
    }
    setKanal(terakhir, false, true);
    hitungTinggi = 0;
    hitungRendah = 0;
    pernahLepas  = true;
    lastLepas    = millis();
  }
  // 2. Aki PENUH (sinkron) & SCC masih menahan tegangan stabil -> nyalakan kanal AUTO berikutnya
  else if (berikut >= 0 && hitungTinggi >= sampelNaik() && !masaJeda) {
    if (modeUji) {
      Serial.printf("[AUTO][UJI] Tegangan %.2f V >= %.2f V stabil %lu s -> nyalakan %s\n",
                    vKeputusan(), V_UJI_TAMBAH, WAIT_UJI_SEC, NAMA_KANAL[berikut]);
    } else {
      Serial.printf("[AUTO] Aki PENUH (SoC %.1f %%, %.2f V >= %.2f V) stabil %lu s -> nyalakan %s\n",
                    socSekarang(), vKeputusan(), teganganPenuh(), waitSec, NAMA_KANAL[berikut]);
    }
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
  len += snprintf(buf + len, n - len, ",\"proteksi\":%s", proteksiAktif ? "true" : "false");
  if (proteksiAktif) {
    // penyebab + angka, agar dashboard tidak menebak (mis. "12,31 V <= 11,9 V" padahal pemicunya SoC)
    len += snprintf(buf + len, n - len, ",\"protSebab\":\"%s\",\"protV\":%.2f,\"pulihV\":%.2f,\"pulihSoc\":%.0f",
                    protSebab, protV, protV + PROT_PULIH_DV, BATAS_PULIH_SOC);
    if (socValid) len += snprintf(buf + len, n - len, ",\"soc\":%.1f", socSekarang());
  }
  snprintf(buf + len, n - len, ",\"uji\":%s}", modeUji ? "true" : "false");
}

// Kirim status (retained) bila ada perubahan, atau paksa saat (re)connect
void kirimStatus(bool paksa) {
  if (!mqtt.connected()) return;
  if (!paksa && !statusBerubah) return;
  char buf[400];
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

  if (acValid) {
    float loadW = acW / EFISIENSI_INVERTER;
    float pvW   = p + loadW + P_IDLE_INVERTER_W;
    if (pvW < 0) pvW = 0;
    len += snprintf(buf + len, sizeof(buf) - len,
      ",\"ac_v\":%.1f,\"ac_w\":%.1f,\"ac_kwh\":%.3f,\"ac_pf\":%.2f,\"load_w\":%.1f,\"pv_w\":%.1f",
      acV, acW, acKwh, acPf, loadW, pvW);
  }
  if (modeUji) len += snprintf(buf + len, sizeof(buf) - len, ",\"uji\":true");   // dashboard: banner & menu mode uji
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
    setKanal(k, on, false);   // 18 Nov malam: MANUAL tidak ditahan proteksi (lihat jalankanPutusManual)
    statusBerubah = true;
    Serial.printf("[CMD] %s (%s) -> MANUAL %s%s\n", ID_KANAL[k], NAMA_KANAL[k], on ? "ON" : "OFF",
                  (on && proteksiAktif) ? " (proteksi AUTO aktif; kanal MANUAL tetap dijalankan)" : "");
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
  if (doc["protV"].is<float>()) {
    float pv = doc["protV"];
    if (pv >= PROT_V_MIN && pv <= PROT_V_MAKS && fabs(pv - protV) > 0.001) { protV = pv; berubah = true; }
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
    String nama = t.substring(topikCmdAwal.length());
    if (nama == "uji") {   // dashboard: Mode Alat -> Simulasi AUTO firmware (tidak retained)
      JsonDocument doc;
      if (!deserializeJson(doc, payload, length) && doc["on"].is<bool>()) aturModeUji(doc["on"].as<bool>(), "dashboard");
      else Serial.println("[CMD] cmd/uji harus {\"on\":true} atau {\"on\":false}, diabaikan.");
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

// Dipanggil tiap siklus 2 s (tidak bergantung pada INA226): daya AC dan status relai.
void kumpulkanRiwayatAc() {
  nTick++;
  for (int k = 0; k < JUMLAH_KANAL; k++) if (kanal[k].on) nOnKanal[k]++;
  if (acValid) {
    sumAcW += acW;
    nAc++;
  }
}

// rumah/<r>/telemetri/<YYYY-MM-DD WIB>/<detik-unix> tiap 60 s
void tulisRiwayat() {
  // Rangkum data AC menit ini lebih dulu, lalu kosongkan penampung (selalu, walau tidak terkirim)
  char acStr[120] = "";
  if (nTick > 0) {
    int n = snprintf(acStr, sizeof(acStr), ",\"on1\":%.2f,\"on2\":%.2f,\"on3\":%.2f,\"ac_n\":%d",
                     (float)nOnKanal[0] / nTick, (float)nOnKanal[1] / nTick, (float)nOnKanal[2] / nTick, nAc);
    if (nAc > 0) {
      snprintf(acStr + n, sizeof(acStr) - n, ",\"ac_w\":%.1f,\"ac_kwh\":%.3f", sumAcW / nAc, acKwh);
    }
  }
  sumAcW = 0;
  nAc = 0;
  nTick = 0;
  for (int k = 0; k < JUMLAH_KANAL; k++) nOnKanal[k] = 0;

  if (nSampel == 0) return;
  double v = sumV / nSampel, i = sumI / nSampel, p = sumP / nSampel;
  sumV = sumI = sumP = 0;
  nSampel = 0;

  if (!fbSiap || WiFi.status() != WL_CONNECTED || !waktuValid()) return;

  // SoC adalah keadaan (bukan rata-rata): yang dicatat nilai saat ini
  char socStr[20] = "";
  if (socValid) snprintf(socStr, sizeof(socStr), ",\"soc\":%.1f", socSekarang());

  char isi[460];
  snprintf(isi, sizeof(isi),
    "{\"v\":%.2f,\"i\":%.2f,\"p\":%.1f,\"limit\":%s,\"kuras\":%s,\"proteksi\":%s,"
    "\"ch1\":%s,\"ch2\":%s,\"ch3\":%s,\"m1\":\"%s\",\"m2\":\"%s\",\"m3\":\"%s\"%s%s}",
    v, i, p, limitTerakhir ? "true" : "false", kurasTerakhir ? "true" : "false",
    proteksiAktif ? "true" : "false",
    kanal[0].on ? "true" : "false", kanal[1].on ? "true" : "false", kanal[2].on ? "true" : "false",
    kanal[0].otomatis ? "AUTO" : "MANUAL", kanal[1].otomatis ? "AUTO" : "MANUAL",
    kanal[2].otomatis ? "AUTO" : "MANUAL", socStr, acStr);
  if (modeUji) {   // tandai menit mode uji: bukan bukti surplus PLTS (18 Nov 2026)
    size_t panjang = strlen(isi);
    if (panjang > 0 && panjang + 12 < sizeof(isi)) snprintf(isi + panjang - 1, sizeof(isi) - panjang + 1, ",\"uji\":true}");
  }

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

  // Cek masuk akal: bacaan di luar rentang aki 12 V (mis. 0 V saat INA226 baru menyala atau
  // glitch catu) dibuang dan TIDAK masuk filter, supaya EMA tidak mulai dari nilai salah (temuan 18 Nov).
  if (isnan(bus_V) || bus_V < V_VALID_MIN || bus_V > V_VALID_MAKS) {
    Serial.printf("[INA226] Tegangan %.2f V di luar %.1f–%.1f V, dibuang.\n", bus_V, V_VALID_MIN, V_VALID_MAKS);
    sampelStabil = 0;
    return false;
  }

  // Penolak lonjakan: sampel yang melompat jauh dari sampel sebelumnya dibuang,
  // maksimal TOLAK_BERTURUT_MAKS kali berturut-turut (setelah itu dianggap nyata).
  bool dataSegar = adaDataBaterai && (millis() - lastBattValid < BATT_DATA_TIMEOUT);
  if (dataSegar && fabs(bus_V - bateraiV) > LONJAKAN_V_MAKS && tolakBerturut < TOLAK_BERTURUT_MAKS) {
    tolakBerturut++;
    Serial.printf("[INA226] Lonjakan %.2f V -> %.2f V dibuang (%d/%d).\n",
                  bateraiV, bus_V, tolakBerturut, TOLAK_BERTURUT_MAKS);
    return false;
  }
  tolakBerturut = 0;

  bool arusValid = !ina226.overflow && fabs(shunt_mV) < SHUNT_FULLSCALE_mV * 0.99;
  if (!arusValid) Serial.println("[INA226] PERINGATAN: arus di luar batas ukur shunt (tegangan tetap valid).");

  bateraiV = bus_V;
  bateraiA = arusValid ? (ARUS_CHARGING_POSITIF ? cur_mA : -cur_mA) / 1000.0 - OFFSET_ARUS_A : NAN;

  filterTegangan();      // untuk keputusan
  filterArusSinkron();   // khusus syarat sinkron penuh

  adaDataBaterai = true;
  lastBattValid  = millis();
  if (sampelStabil < 1000) sampelStabil++;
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
  if (modeUji) Serial.print("| MODE UJI ");
  if (proteksiAktif) Serial.print("| PROTEKSI AKTIF");
  Serial.println();
}

// ============================================================
// PERINTAH SERIAL MONITOR
// ============================================================

// Mode uji on/off dari Serial ("uji on"/"uji off") atau dashboard (MQTT cmd/uji {"on":true}), 18 Nov 2026
void aturModeUji(bool on, const char* sumber) {
  if (on == modeUji) return;
  modeUji       = on;
  hitungTinggi  = 0;
  hitungRendah  = 0;
  statusBerubah = true;
  if (on) {
    pernahLepas = false;   // mode uji tidak menunggu kunci 10 menit dari logika normal
    Serial.printf("[UJI] (%s) Mode uji ON: tambah beban bila V >= %.2f V selama %lu s, lepas bila V < %.2f V. "
                  "SoC/floatV tidak diubah. Proteksi tegangan rendah tetap aktif. Ketik 'uji off' untuk keluar.\n",
                  sumber, V_UJI_TAMBAH, WAIT_UJI_SEC, V_UJI_LEPAS);
  } else {
    for (int k = 0; k < JUMLAH_KANAL; k++) {
      if (kanal[k].otomatis) setKanal(k, false, true);
    }
    Serial.printf("[UJI] (%s) Mode uji OFF: logika normal, semua kanal AUTO dimatikan.\n", sumber);
  }
}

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
  } else if (s == "uji on") {
    aturModeUji(true, "Serial");
  } else if (s == "uji off") {
    aturModeUji(false, "Serial");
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
    Serial.println("[SERIAL] Perintah: soc | soc <0-100> | soc reset | uji on | uji off");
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
  Serial.println("[SOC] Perintah Serial: soc | soc <0-100> | soc reset | uji on | uji off");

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
                "dilepas satu per satu bila SoC < %.0f %% (prioritas 1 disisakan), semua AUTO lepas bila SoC < %.0f %% atau V < %.2f V, masing-masing bertahan %d s\n",
                teganganPenuh(), waitSec, BATAS_LEPAS_SOC, BATAS_MATI_SOC, TEGANGAN_AMAN, SAMPEL_TURUN * 2);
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
    kumpulkanRiwayatAc();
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
