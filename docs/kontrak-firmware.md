# Kontrak Firmware ESP32: Load Shifting A-02

Untuk **Zhafran** (firmware). Ditulis 19 Okt 2026 dari `SPEC.md` (sumber kebenaran). Kalau dokumen ini
dan `SPEC.md` berbeda, yang benar `SPEC.md`, dan tolong kabari supaya dokumen ini diperbaiki.

**Tidak ada password di file ini.** Password dikirim Aisya lewat chat pribadi dan disimpan di
`firmware/rahasia.h` (tidak ikut ke GitHub).

> **Diperbarui 20 Okt 2026** setelah dokumen kelompok (`docs/integrasi-sistem.pdf` Rev 1.0, PCB final, panjang kabel
> Rev 1.2): PZEM-004T + CT dibaca ESP32, pin PCB final, telemetri **tiap 2 detik**, pengaturan lewat MQTT `config`,
> dan algoritma **CSTC v2**. Untuk kontrak MQTT yang berlaku adalah **dokumen ini & SPEC 5.1** (topik `cmd/ch*`,
> riwayat & kejadian tetap ke Firebase), bukan usulan `perintah`/`event` di integrasi Rev 1.0 panel F
> (keputusan Aisya 20 Okt 2026).

---

## 0. Cara memakai repo ini

| Kapan | Perintah | Gunanya |
|---|---|---|
| Sekali di awal | `git clone https://github.com/AisyaRahmaNH/dashboard-load-shifting.git` | Salin repo ke laptop |
| **Setiap mulai kerja** | `git pull` | Ambil perubahan terbaru (kontrak, SPEC) dari tim |
| Setelah ada kemajuan | `git add firmware` → `git commit -m "Firmware: ..."` → `git push` | Simpan & unggah **hanya folder `firmware/`** |

- Kode firmware ditaruh di folder **`firmware/`** (lihat `firmware/README.md`). Folder lain dipegang Aisya/Ivan.
- Sebelum `git push`, cek `git status`: **`rahasia.h` tidak boleh muncul**. Kalau muncul, jangan push, kabari Aisya.
- Cara tahu ada perubahan: setelah `git pull`, baca tabel **Log perubahan** di paling bawah `SPEC.md`.

### Mana yang tetap dan mana yang masih bisa berubah

| Bagian | Sifat | Kalau berubah |
|---|---|---|
| **Kontrak** (bagian 2–4 di bawah: topik, payload, jalur Firebase) | Stabil. Dashboard sudah memakainya | Hanya lewat kesepakatan; SPEC 5 diubah dulu, lalu dikabari di chat |
| **Logika CSTC** (bagian 5) | **CSTC v2** disepakati kelompok (20 Okt 2026) | Ditulis di SPEC 4 setelah diputuskan |
| **Nilai ambang** (float, kuras, proteksi, waktu tunggu, jendela) | Diatur admin dari dashboard | Firmware cukup membaca ulang `pengaturan`, **tanpa flash ulang** |
| Simulasi matahari/musim/awan | Hanya untuk ESP32 palsu di laptop | Tidak ada yang perlu dilakukan di firmware |

### Contoh lengkap yang bisa ditiru

`tools/esp32-palsu.mjs` adalah "ESP32 palsu" (JavaScript, jalan di laptop) yang sudah memakai **semua**
kontrak di bawah dan sudah diuji dengan dashboard. Perilaku firmware sebaiknya sama dengan file itu.

> **Jangan jalankan ESP32 asli dan ESP32 palsu bersamaan** dengan prefix `lsh/a02-demo`: telemetri,
> balasan perintah, dan riwayat Firebase akan tercampur. Saat menguji alat asli, minta Aisya mematikan
> ESP32 palsu (atau ESP32 palsu memakai `MQTT_PREFIX=lsh/a02-palsu`).

---

## 1. Hardware & pin (SPEC bagian 3)

| Bagian | Isi |
|---|---|
| MCU | ESP32 DevKitC (WROOM-32D) di PCB baseboard Heikmal |
| Sensor DC | INA226, I²C alamat **0x40**, SDA **GPIO 21**, SCL **GPIO 22** lewat header **H5** (pin 8 3,3 V · 7 GND · 6 SDA · 5 SCL). **Baris 21/22 di H3 tidak tersambung.** Shunt **50 A / 75 mV** (1,5 mΩ, dipakai bersama PZEM-015) di kabel **negatif** aki; R100 bawaan modul dilepas → `R_SHUNT = 0.0015` |
| Sensor AC | **PZEM-004T** lewat **UART2**: TX PZEM → **GPIO 16 (RX2)**, RX PZEM ← **GPIO 17 (TX2)**, VCC **3,3 V** dari H2 pin 1 (opsi B: 5 V dari H1 + pembagi 1 kΩ/2 kΩ di TX PZEM), GND di H4. CT dijepit di inti **L saja** sebelum percabangan ke relai → total daya AC 3 beban |
| Relai | SONGLE 4 kanal, **aktif-LOW**, terminal NO (fail-safe). Gambar PCB Rev 1.0: IN1 = GPIO 26, IN2 = 25, IN3 = 33, IN4 = 32. ⚠️ **Uji alat 29 Okt 2026: urutan di modul terpasang terbalik** → pakai **CH1 pompa = GPIO 32, CH2 pemanas = GPIO 33, CH3 LED = GPIO 25**; **GPIO 26 (CH4) tidak dipakai**, dijaga OFF (SPEC 7.18). Konfirmasi dengan MANUAL ON tiap kanal dari dashboard |
| Catu | LM7805 → 5 V (H1), LM1117 → **pin 3V3** ESP32. Baris "5V" di H2 **tidak berdaya**. **Cabut F4 (2 A) saat upload lewat USB** (dua sumber 3,3 V paralel) |
| Tanda arus | **+ = aki diisi, − = aki menyuplai beban** |

Saat ESP32 baru menyala / reset, semua relai harus **OFF**: tulis `digitalWrite(pin, HIGH)` **dulu**, baru
`pinMode(pin, OUTPUT)` (supaya tidak "klik ON" sesaat). Rincian pin: `docs/integrasi-sistem.pdf` lembar 1.

---

## 2. Koneksi

| Hal | Isi |
|---|---|
| Wi-Fi | SSID & password di `rahasia.h`. Sambung ulang otomatis bila putus |
| **Jam (NTP)** | **Wajib** sebelum mengirim data. Contoh Arduino: `configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com")` (WIB = UTC+7). Tanpa ini `ts` bernilai tahun 1970 dan grafik dashboard kacau |
| Broker MQTT | EMQX Cloud, host `m77ed2b6.ala.asia-southeast1.emqxsl.com`, port **8883** (MQTT over TLS, **wajib SNI** = nama host) |
| Sertifikat CA | https://assets.emqx.com/data/emqxsl-ca.crt (atau unduh dari EMQX → Deployment Overview). Berlaku sampai **10 Nov 2031** |
| Akun MQTT | username `esp32-a02`, password dari Aisya (`rahasia.h`) |
| Client ID | Harus unik, mis. `esp32-a02-` + 6 digit terakhir MAC |
| Keepalive | 60 s (bawaan library umumnya sudah cukup) |
| **LWT** | topik `lsh/a02-demo/online`, payload `0`, **retain**, QoS 1 |

---

## 3. Topik MQTT (SPEC 5.1)

Prefix: **`lsh/a02-demo`** (simpan sebagai konstanta / `MQTT_PREFIX` supaya mudah diganti).

| Topik | Arah | Kapan | Payload | Retain / QoS |
|---|---|---|---|---|
| `…/telemetri` | ESP32 → web | **tiap 2 detik** | `{"v":13.21,"i":1.20,"p":15.9,"limit":false,"kuras":false,"ts":1760870400000,"soc":86.4,"ac_v":221.0,"ac_w":31.5,"ac_kwh":1.234,"ac_pf":0.97,"load_w":35.0,"pv_w":51.0}` | tidak / 0 |
| `…/config` | web → ESP32 | saat admin menyimpan Pengaturan/prioritas (retained: diterima juga saat ESP32 baru tersambung) | dashboard mengirim `{"floatV":13.6,"kurasA":0.5,"protV":11.9,"waitSec":60,"windowStart":"07:30","windowEnd":"15:45","priority":["ch1","ch2","ch3"],"kapasitasAh":27,"socNyala":95,"socLepas":80}`; **firmware 4 Nov 2026 (SPEC 7.52) hanya memakai `floatV`, `waitSec`, `priority`** → simpan di **NVS**; kolom lain diabaikan | **ya** / 1 |
| `…/status` | ESP32 → web | saat tersambung **dan** setiap ada perubahan | lihat di bawah | **ya** / 1 |
| `…/cmd/ch1` `…/cmd/ch2` `…/cmd/ch3` | web → ESP32 | saat pengguna menekan tombol | `{"mode":"MANUAL","on":true}` / `{"mode":"MANUAL","on":false}` / `{"mode":"AUTO"}` | tidak / 1 |
| `…/cmd/uji` | web → ESP32 | saat pengguna menekan Nyalakan/Matikan mode uji (Mode Alat → Simulasi AUTO firmware, SPEC 7.88) | `{"on":true}` / `{"on":false}`, sama dengan Serial `uji on` / `uji off` | tidak / 1 |
| `…/online` | ESP32 → web | `1` saat tersambung; `0` lewat LWT saat putus | teks `1` / `0` | **ya** / 1 |

### Isi `telemetri`

| Kolom | Arti |
|---|---|
| `v` | tegangan aki (V), 2 desimal |
| `i` | arus aki (A), 2 desimal, **+ mengisi / − terkuras** |
| `p` | `v × i` (W) |
| `ac_v`, `ac_w`, `ac_kwh`, `ac_pf` | dari PZEM-004T: tegangan (V), daya (W), energi (kWh), faktor daya |
| `load_w` | `ac_w ÷ 0,9` (daya beban dilihat dari sisi aki; 0,9 = efisiensi inverter) |
| `pv_w` | taksiran daya panel: `p + load_w + P_idle` (P_idle = daya diam inverter, ukur saat instalasi; ±4 W). Batas bawah saat SCC membatasi |
| `limit` | (firmware 4 Nov 2026) syarat **tambah beban**: aki berstatus PENUH (sinkron) **dan** `v ≥ floatV − 0,1` |
| `kuras` | (firmware 4 Nov 2026) syarat **lepas beban**: SoC < 90 % **atau** tegangan terfilter EMA < 12,7 V (SPEC 7.59/7.67); `v` di telemetri tetap mentah |
| `uji` | (opsional, SPEC 7.88) `true` selama mode uji aktif (Serial `uji on` atau MQTT `cmd/uji`, hanya di RAM): `limit` = V terfilter ≥ 12,5 V, `kuras` = V terfilter < 12,2 V, waktu tunggu 10 s; SoC & status PENUH tidak dipakai, proteksi tegangan rendah tetap aktif. Dashboard menampilkan peringatan kuning dan halaman Simulasi AUTO firmware |
| `ts` | waktu **milidetik Unix** (UTC) dari NTP, mis. `time(nullptr) * 1000LL` |
| `soc` | SoC aki % dari **coulomb counting** arus INA226 (firmware 4 Nov 2026, SPEC 7.52): mengisi × 0,90, membuang dikoreksi Peukert k = 1,15 bila \|I\| > 1,35 A, deadband 0,05 A, kapasitas tetap 27 Ah; sinkron PENUH (V ≥ float − 0,1 dan \|I\| ≤ 0,54 A selama 3 menit) → 100 %; simpan di NVS. Tidak dikirim bila SoC belum punya acuan |

Tidak dikirim lagi oleh firmware 4 Nov 2026: `v_ok`, `soc_kal`, `ah_keluar`, `dasar`, INA226 #2 (`pv_v`, `pv_i`, `pv_ukur`);
perintah `…/cmd/soc` juga tidak ada (SoC disetel lewat Serial Monitor: `soc`, `soc 85`, `soc reset`). Dashboard tetap
membaca kolom itu bila suatu saat dikirim lagi.

### Isi `status`

```json
{"ch1":{"mode":"AUTO","on":true},
 "ch2":{"mode":"MANUAL","on":false,"want":true},
 "ch3":{"mode":"AUTO","on":false},
 "proteksi":false}
```

- `on` = keadaan **relai sebenarnya**.
- `want` **hanya untuk kanal MANUAL** = perintah terakhir pengguna. Bisa berbeda dengan `on` saat proteksi
  aktif (pengguna minta ON, relai dipaksa OFF). Dashboard memakainya untuk menyorot tombol yang benar.
- Kirim ulang `status` segera setelah: perintah diterima, CSTC mengubah relai, proteksi aktif/selesai, dan
  setiap kali (re)connect ke broker.

### Menangani `cmd`

| Perintah | Yang dilakukan |
|---|---|
| `{"mode":"AUTO"}` | Kanal kembali diatur CSTC (relai dibiarkan sampai keputusan CSTC berikutnya) |
| `{"mode":"MANUAL","on":true/false}` | Kanal keluar dari CSTC; `want = on`; relai = `on` **kecuali** proteksi aktif (tetap OFF) |
| Bukan JSON / tidak dikenal | Abaikan (cukup cetak di Serial) |

Kejadian MANUAL **tidak** perlu ditulis ESP32 ke Firebase; dashboard yang mencatatnya.

---

## 4. Firebase Realtime Database (SPEC 5.2)

### Login

Akun **perangkat**: email `esp32-a02@rumah.local`, password dari Aisya. Perlu juga `apiKey` dan `databaseURL`
(dari Aisya, sama dengan `VITE_FB_API_KEY` / `VITE_FB_DATABASE_URL` di dashboard).

Pilihan cara (bebas, sesuaikan library):
- Library **FirebaseClient** / **Firebase-ESP-Client** (mobizt) dengan email/password, atau
- REST API: login `POST https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=<apiKey>`
  → `idToken` (berlaku 1 jam, perbarui dengan `refreshToken`), lalu `…/<jalur>.json?auth=<idToken>`.

Setelah login, baca `pengguna/<uid>/rumah` → hasilnya `"rumah1"`. Semua jalur di bawah ada di `rumah/rumah1/…`.

### Yang **ditulis** ESP32

| Jalur | Kapan | Isi |
|---|---|---|
| `telemetri/<YYYY-MM-DD>/<detik-unix>` | **tiap 60 detik** | `{v, i, p, limit, kuras, proteksi, ch1, ch2, ch3, m1, m2, m3}` |
| `kejadian/<push-id>` (POST) | saat CSTC/proteksi mengubah relai | `{"ts":{".sv":"timestamp"}, "kanal":"ch1", "jenis":"AUTO ON", "sumber":"Otomatis"}` |

> **Jangan** menulis kolom `palsu` di firmware asli. Kolom itu hanya dipakai ESP32 palsu supaya kartu *Kinerja Load
> Shifting* di Beranda bisa memisahkan data uji dari data alat asli (SPEC 7.13). Baris riwayat tetap **satu per ±60 detik**:
> statistik "lama menyala" menghitung jumlah baris × 60 detik.

- `<YYYY-MM-DD>` = tanggal **WIB**; `<detik-unix>` = detik Unix (UTC) saat baris ditulis.
- `v, i, p` = **rata-rata 30 pembacaan** 2 detik; `limit, kuras` = nilai terakhir; `ch1..ch3` = relai ON
  (true/false); `m1..m3` = `"AUTO"` / `"MANUAL"`.
- `jenis` kejadian: `AUTO ON`, `AUTO OFF` (kanal `ch1..ch3`), `Proteksi aktif`, `Proteksi selesai` (kanal `semua`).
- Jangan menulis lebih sering dari 60 detik (kuota Firebase gratis; perhitungan di SPEC bagian 9).

### Parameter CSTC: dari MQTT `config` (bukan wajib membaca Firebase)

Dashboard menyimpan pengaturan ke Firebase `pengaturan` **dan** mengirimnya ke ESP32 lewat MQTT `config` (bagian 3,
retained). Firmware cukup berlangganan `config`, memakai nilainya, dan **menyimpannya di NVS** supaya tetap dipakai
setelah restart / saat offline. Pemetaan ke kolom Firebase (untuk referensi):

| Kolom | Contoh | Arti |
|---|---|---|
| `float_v` | 13.6 | tegangan float SCC (V) |
| `ambang_kuras_a` | 0.5 | arus negatif yang dianggap terkuras (A) |
| `v_proteksi` | 11.9 | di bawah/sama dengan ini semua OFF (V) |
| `tunggu_detik` | 600 | jeda antar-keputusan CSTC (s) |
| `jam_mulai`, `jam_selesai` | `"07:30"`, `"15:45"` | jendela operasi CSTC (WIB; rata-rata setahun data Dess, SPEC 4) |
| `prioritas` | `["ch1","ch2","ch3"]` | urutan kanal (bisa diubah admin) |
| `mode_demo` | false | bila true, waktu tunggu boleh dipercepat untuk demo |
| `tarif_rp_kwh` | 1444.7 | hanya untuk dashboard, abaikan |

`config` → Firebase: `floatV` = `float_v`, `kurasA` = `ambang_kuras_a`, `protV` = `v_proteksi`, `waitSec` =
`tunggu_detik`, `windowStart`/`windowEnd` = `jam_mulai`/`jam_selesai`, `priority` = `prioritas`, `kapasitasAh` = `kapasitas_ah`. Simpan juga
nilai bawaan di kode (tabel di atas; `waitSec` bawaan 60). Nilai sudah diperiksa dashboard & Rules sebelum dikirim.

Rules Firebase hanya mengizinkan akun perangkat **menulis** `telemetri` dan `kejadian`, serta **membaca**
`pengaturan`, `nama`, `anggota`. Akun perangkat **tidak** bisa membaca `rahasia`.

---

## 5. Logika CSTC (SPEC bagian 4)

**CSTC** = *Cascaded SoC-Surplus Threshold Control*: saat aki penuh dan ada surplus surya, beban fleksibel
dinyalakan **satu per satu** sesuai prioritas, dan dilepas lagi bila aki mulai terkuras.

### Penjelasan sederhana

| Kata | Arti | Di proyek ini |
|---|---|---|
| **Cascaded** | bertingkat, berurutan | beban dinyalakan satu per satu (pompa → pemanas → LED), tidak sekaligus |
| **SoC** (*State of Charge*) | tingkat isi aki (%) | syarat pertama: aki sudah penuh |
| **Surplus** | kelebihan energi surya | energi panel yang tersisa setelah aki penuh, yang tadinya terbuang |
| **Threshold** | ambang batas | angka patokan: tegangan float, ambang kuras, tegangan proteksi |
| **Control** | kendali | ESP32 menyalakan/mematikan relai |

Bayangkan **ember (aki)** yang diisi **keran (panel surya)**:

1. Ember penuh dan air mulai tumpah (aki penuh, SCC membatasi) → nyalakan beban pertama untuk memakai air yang tumpah.
2. Air **masih tumpah** selama `waitSec` (SCC tetap membatasi walau beban pertama menyala) → nyalakan beban berikutnya.
3. Ember mulai berkurang (aki terkuras) selama `waitSec` → matikan beban terakhir, dan beban itu **dikunci 10 menit**.
4. Ember hampir kosong (tegangan aki ≤ `v_proteksi`) → matikan **semua** beban, termasuk yang MANUAL.

Di luar jendela operasi (`jam_mulai`–`jam_selesai`) semua beban AUTO dimatikan (cadangan aki untuk malam).

**Catatan purwarupa:** INA226 tidak bisa membaca SoC langsung, jadi "aki penuh" ditebak dari dua tanda:
tegangan aki mencapai tegangan float SCC **dan** arus aki hampir nol (SCC berhenti mengisi). Nama "SoC"
berasal dari konsep sistem rumah (Dess Monitor) yang memang bisa membaca SoC. Akibatnya, saat aki penuh
**besar surplus tidak terukur** (arus ≈ 0). Karena itu CSTC v2 hanya menambah beban **selama SCC masih membatasi**.

### CSTC v2: evaluasi tiap 2 detik, urutan langkah (SPEC bagian 4)

| Langkah | Syarat | Aksi |
|---|---|---|
| 0 · Fail-safe | tidak ada data INA226 > 10 s | semua kanal **AUTO** OFF |
| 1 · Proteksi | `v ≤ protV` **selama 10 s**; lepas saat `v ≥ protV + 0,5` | **semua** kanal OFF termasuk MANUAL; catat `Proteksi aktif` / `Proteksi selesai` (kanal `semua`) |
| — | kanal MANUAL | relai = `want` |
| 2 · Di luar jendela | jam < `windowStart` atau ≥ `windowEnd` | kanal AUTO OFF |
| 3 · SCC membatasi | `limit` (`v ≥ floatV − 0,1` **dan** `|i| ≤ 0,15 A`) **bertahan `waitSec`** | nyalakan **1** kanal AUTO berikutnya (urut `priority`, yang tidak terkunci); hitung `waitSec` dari awal lagi |
| 4 · Kuras | `i < −kurasA` **bertahan `waitSec`** | lepas kanal AUTO prioritas **terendah** yang menyala, **kunci 10 menit** |
| 5 · Tahan | selain di atas | pertahankan, kirim `status` bila ada perubahan |

Setiap ON/OFF oleh CSTC → catat kejadian `AUTO ON`/`AUTO OFF` di Firebase dan kirim `status`.

**Acuan kode:** fungsi `langkahCstcV2()` di `tools/profil-langit-inti.mjs` (JavaScript, ±60 baris) adalah
implementasi resmi yang dipakai ESP32 palsu dan dashboard. Terjemahkan ke C++ dengan struktur yang sama supaya
perilaku alat = simulasi. Bandingkan sendiri: `npm install` lalu `npm run esp32-palsu -- --bandingkan` (tanpa
internet, tanpa password): tabel energi terbuang, pemakaian aki, dan jumlah perpindahan relai untuk aturan lama vs v2.

**Catatan nilai `waitSec`:** dengan 60 s, pemanas (25 W) yang tidak muat di sisa surplus akan dicoba lagi ±tiap
20 menit (setelah kunci 10 menit habis). Dengan 300–600 s perpindahan relai jauh lebih sedikit. Tim memutuskan
nilainya lewat Pengaturan; firmware cukup memakai `waitSec` dari `config`.

---

## 6. Urutan pengerjaan & cara cek (bisa di meja, tanpa panel/aki)

| # | Bagian | Cara cek berhasil |
|---|---|---|
| 1 | Wi-Fi + NTP | Serial mencetak jam WIB yang benar |
| 2 | INA226 (v, i) | `v` cocok dengan multimeter / catu daya; tanda `i` benar (+ saat mengisi); cocok dengan layar PZEM-015 |
| 3 | PZEM-004T (ac_v, ac_w, …) | Nyalakan 1 beban → `ac_w` ±25 W; L **dan** N tidak boleh sama-sama masuk CT (terbaca 0 A) |
| 4 | MQTT TLS + `telemetri` tiap 2 s | Muncul di MQTTX Web (langganan `lsh/a02-demo/#`) dan angka di https://lsh-a02.vercel.app (kartu Beban menulis "AC … W (PZEM-004T)") |
| 5 | `online` + LWT, `status` | Cabut USB → dashboard "Alat terputus" dalam ±20–90 s |
| 6 | `cmd/ch*` → relai + `status` | Tekan MANUAL ON di dashboard → relai "klik", tombol tersorot benar |
| 7 | `config` → NVS | Ubah ambang di Pengaturan → Serial mencetak nilai baru; tetap dipakai setelah ESP32 restart |
| 8 | CSTC v2 + proteksi | Perilaku sama dengan ESP32 palsu (`ATURAN=v2`) untuk kondisi yang sama |
| 9 | Firebase: riwayat 60 s, kejadian | Grafik Riwayat Data terisi; Log Kejadian berisi AUTO ON/OFF |

Akun dashboard untuk melihat: minta Aisya (akun tamu untuk melihat saja, atau akun anggota untuk mencoba tombol).

---

## 7. Perlu dikonfirmasi Zhafran

- Arduino IDE atau PlatformIO? (struktur folder di `firmware/README.md` mendukung keduanya)
- Library MQTT (PubSubClient / AsyncMqttClient / esp-mqtt) dan Firebase yang dipakai.
- Kalibrasi alat asli mengikuti `docs/prosedur-kalibrasi.md` (offset & derau arus, P_idle, η inverter, float SCC);
  hasil dicatat di SPEC 3.1. Offset arus, P_idle, dan η dipakai di firmware.
- Nilai `waitSec` untuk alat asli (60 s sesuai integrasi Rev 1.0, atau 300–600 s; lihat catatan di bagian 5).
- VCC PZEM-004T: opsi A (3,3 V dari H2 pin 1) berhasil, atau perlu opsi B (5 V + pembagi 1k/2k)?
- H5 memang soket modul INA226? (bila ya, W13 tidak perlu; kabel sense lewat H6, konfirmasi PIC)
