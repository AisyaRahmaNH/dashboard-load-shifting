# Kontrak Firmware ESP32: Load Shifting A-02

Untuk **Zhafran** (firmware). Ditulis 19 Okt 2026 dari `SPEC.md` (sumber kebenaran). Kalau dokumen ini
dan `SPEC.md` berbeda, yang benar `SPEC.md`, dan tolong kabari supaya dokumen ini diperbaiki.

**Tidak ada password di file ini.** Password dikirim Aisya lewat chat pribadi dan disimpan di
`firmware/rahasia.h` (tidak ikut ke GitHub).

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
| **Logika CSTC** (bagian 5) | Aturan "lama" berlaku; usulan "muat" menunggu keputusan tim | Ditulis di SPEC 4 setelah diputuskan |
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
| Sensor | INA226, I²C alamat **0x40**, SDA **GPIO 21**, SCL **GPIO 22**. Shunt **50 A / 75 mV** (1,5 mΩ) di kabel **negatif** aki; R100 bawaan modul dilepas |
| Relai | SONGLE 4 kanal, **aktif-LOW**, terminal NO (fail-safe). IN1 = **GPIO 26** (CH1 pompa 25 W), IN2 = **GPIO 25** (CH2 pemanas 25 W), IN3 = **GPIO 33** (CH3 LED 10 W), IN4 cadangan |
| Tanda arus | **+ = aki diisi, − = aki menyuplai beban** |

Saat ESP32 baru menyala / reset, semua relai harus **OFF** (pin HIGH) sampai status diketahui.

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
| `…/telemetri` | ESP32 → web | **tiap 5 detik** | `{"v":13.42,"i":0.84,"p":11.3,"limit":false,"kuras":false,"ts":1760668800000}` | tidak / 0 |
| `…/status` | ESP32 → web | saat tersambung **dan** setiap ada perubahan | lihat di bawah | **ya** / 1 |
| `…/cmd/ch1` `…/cmd/ch2` `…/cmd/ch3` | web → ESP32 | saat pengguna menekan tombol | `{"mode":"MANUAL","on":true}` / `{"mode":"MANUAL","on":false}` / `{"mode":"AUTO"}` | tidak / 1 |
| `…/online` | ESP32 → web | `1` saat tersambung; `0` lewat LWT saat putus | teks `1` / `0` | **ya** / 1 |

### Isi `telemetri`

| Kolom | Arti |
|---|---|
| `v` | tegangan aki (V), 2 desimal |
| `i` | arus aki (A), 2 desimal, **+ mengisi / − terkuras** |
| `p` | `v × i` (W) |
| `limit` | aki penuh & SCC membatasi (bagian 5, ambang 1) |
| `kuras` | `i < −ambang_kuras_a` |
| `ts` | waktu **milidetik Unix** (UTC) dari NTP, mis. `time(nullptr) * 1000LL` |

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

- `<YYYY-MM-DD>` = tanggal **WIB**; `<detik-unix>` = detik Unix (UTC) saat baris ditulis.
- `v, i, p` = **rata-rata 12 pembacaan** 5 detik; `limit, kuras` = nilai terakhir; `ch1..ch3` = relai ON
  (true/false); `m1..m3` = `"AUTO"` / `"MANUAL"`.
- `jenis` kejadian: `AUTO ON`, `AUTO OFF` (kanal `ch1..ch3`), `Proteksi aktif`, `Proteksi selesai` (kanal `semua`).
- Jangan menulis lebih sering dari 60 detik (kuota Firebase gratis; perhitungan di SPEC bagian 9).

### Yang **dibaca** ESP32: `pengaturan`

| Kolom | Contoh | Arti |
|---|---|---|
| `float_v` | 13.6 | tegangan float SCC (V) |
| `ambang_kuras_a` | 0.5 | arus negatif yang dianggap terkuras (A) |
| `v_proteksi` | 11.9 | di bawah/sama dengan ini semua OFF (V) |
| `tunggu_detik` | 600 | jeda antar-keputusan CSTC (s) |
| `jam_mulai`, `jam_selesai` | `"09:00"`, `"15:30"` | jendela operasi CSTC (WIB) |
| `prioritas` | `["ch1","ch2","ch3"]` | urutan kanal (bisa diubah admin) |
| `mode_demo` | false | bila true, waktu tunggu boleh dipercepat untuk demo |
| `tarif_rp_kwh` | 1444.7 | hanya untuk dashboard, abaikan |

Admin bisa mengubah nilai ini kapan saja dari dashboard (nilainya sudah diperiksa sebelum disimpan).
Firmware sebaiknya **mendengarkan perubahan** (stream) atau **membaca ulang tiap ±60 detik**, dan memakai
nilai terakhir yang berhasil dibaca bila internet putus. Simpan juga nilai bawaan di kode (tabel di atas).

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
2. Masih ada sisa (aki tidak terkuras) → tunggu `tunggu_detik`, lalu coba beban berikutnya.
3. Ember mulai berkurang (aki terkuras) → matikan beban terakhir yang dinyalakan.
4. Ember hampir kosong (tegangan aki ≤ `v_proteksi`) → matikan **semua** beban, termasuk yang MANUAL.

Semua hanya berjalan di jendela operasi (`jam_mulai`–`jam_selesai`).

**Catatan purwarupa:** INA226 tidak bisa membaca SoC langsung, jadi "aki penuh" ditebak dari dua tanda:
tegangan aki mencapai tegangan float SCC **dan** arus aki hampir nol (SCC berhenti mengisi). Nama "SoC"
berasal dari konsep sistem rumah (Dess Monitor) yang memang bisa membaca SoC. Akibatnya, saat aki penuh
**besar surplus tidak terukur** (arus ≈ 0), dan itulah alasan usulan aturan "muat" di bawah.

### Ambang

| # | Nama | Kondisi |
|---|---|---|
| 1 | `limit` (aki penuh, SCC membatasi) | `v ≥ float_v − 0,1` **dan** `|i| < 0,15 A` (0,15 A = usulan batas derau sensor; kalibrasi saat instalasi) |
| 2 | `kuras` | `i < −ambang_kuras_a` |
| 3 | proteksi aktif | `v ≤ v_proteksi` |
| 4 | proteksi selesai | `v ≥ v_proteksi + 0,3` (histeresis yang dipakai ESP32 palsu; samakan) |

### Urutan per siklus (tiap 5 detik)

1. **Proteksi** (selalu dicek, menimpa MANUAL): aktif → semua relai OFF, catat `Proteksi aktif`.
   Selesai → catat `Proteksi selesai`, kanal MANUAL kembali ke `want`-nya.
2. Kanal MANUAL: relai = `want`.
3. Bila belum lewat `tunggu_detik` sejak keputusan CSTC terakhir, atau di luar jendela operasi → berhenti.
4. Keputusan untuk kanal **AUTO** (urut `prioritas`):

**Aturan "lama" (berlaku sekarang, SPEC 4):**
- `kuras` → matikan kanal AUTO **prioritas terendah** yang menyala.
- `limit`, **atau** sudah ada kanal AUTO menyala dan `i ≥ 0` → nyalakan kanal AUTO berikutnya yang masih OFF.

**Aturan "muat" (usulan, menunggu keputusan tim, SPEC bagian 9):**
- `kuras` → sama; lalu kanal itu **dan semua kanal yang wattnya sama/lebih besar** tidak dicoba selama 3 × `tunggu_detik`.
- `limit` → nyalakan kanal AUTO OFF yang **wattnya terkecil** (seri → ikut prioritas).
- sudah ada yang menyala dan `i > 0` → nyalakan kanal prioritas tertinggi yang **muat**: `v × i ≥ watt ÷ 0,9`.

Alasan usulan: aturan lama membuat pemanas nyala 10 menit / mati 10 menit terus bila sisa surplus < 25 W.
Bandingkan sendiri: `npm install` lalu `npm run esp32-palsu -- --bandingkan` (tanpa internet, tanpa password).
Buatlah kodenya supaya **aturan mudah diganti** (mis. satu fungsi `putuskanCstc()`).

5. Setiap ON/OFF oleh CSTC → catat kejadian `AUTO ON`/`AUTO OFF` dan kirim `status`. Mulai hitung `tunggu_detik` lagi.

---

## 6. Urutan pengerjaan & cara cek (bisa di meja, tanpa panel/aki)

| # | Bagian | Cara cek berhasil |
|---|---|---|
| 1 | Wi-Fi + NTP | Serial mencetak jam WIB yang benar |
| 2 | INA226 (v, i) | `v` cocok dengan multimeter / catu daya; tanda `i` benar (+ saat mengisi) |
| 3 | MQTT TLS + `telemetri` tiap 5 s | Muncul di MQTTX Web (langganan `lsh/a02-demo/#`) dan angka di https://lsh-a02.vercel.app |
| 4 | `online` + LWT, `status` | Cabut USB → dashboard "Alat terputus" dalam ±20–90 s |
| 5 | `cmd/ch*` → relai + `status` | Tekan MANUAL ON di dashboard → relai "klik", tombol tersorot benar |
| 6 | CSTC + proteksi | Perilaku sama dengan ESP32 palsu untuk kondisi yang sama |
| 7 | Firebase: riwayat 60 s, kejadian, `pengaturan` | Grafik Riwayat Data terisi; ubah ambang di Pengaturan → firmware memakai nilai baru |

Akun dashboard untuk melihat: minta Aisya (akun tamu untuk melihat saja, atau akun anggota untuk mencoba tombol).

---

## 7. Perlu dikonfirmasi Zhafran

- Arduino IDE atau PlatformIO? (struktur folder di `firmware/README.md` mendukung keduanya)
- Library MQTT (PubSubClient / AsyncMqttClient / esp-mqtt) dan Firebase yang dipakai.
- Nilai **float SCC** asli (diukur saat instalasi) → diisi admin di Pengaturan.
- Daya DC asli tiap beban & batas derau arus saat kalibrasi (lihat diskusi threshold di SPEC bagian 9).
- Pilihan aturan CSTC: lama atau muat.
