# SPEC — Dashboard Smart Energy Load Shifter (Capstone A-02)

> **Untuk manusia dan AI yang membaca file ini.** Ini adalah sumber kebenaran tunggal proyek.
> Siapa pun (anggota tim, Claude, Cursor, atau AI lain) yang mulai bekerja di repo ini **wajib
> membaca file ini dulu**, dan **wajib memperbarui** bagian *Status & Progres* serta *Log
> Perubahan* setiap kali ada pekerjaan yang selesai atau ada keputusan baru.
>
> **Jangan pernah menulis password, API key rahasia, atau isi file `.env` di sini.** Repo ini
> bisa dibaca anggota tim dan AI. Cukup tulis *nama* variabelnya.

Terakhir diperbarui: **1 Des 2026**

---

## 1. Identitas proyek

| | |
|---|---|
| Judul | Sistem Load Shifting Otomatis (Smart Energy Load Shifter) |
| Kelompok | A-02 · DTETI FT UGM |
| Anggota | Zhafran (firmware), Heikmal (PCB), Aisya (data + frontend), Ivan (frontend + backend MQTT) |
| Pembimbing | Dr. Rian Fatah Mochamad |
| Tujuan dashboard | Ditampilkan dari **laptop** saat expo (bukan TV, dikonfirmasi Aisya 19 Okt 2026), juga bisa dibuka juri/pengunjung dari HP lewat satu URL |
| Repo | GitHub [`AisyaRahmaNH/dashboard-load-shifting`](https://github.com/AisyaRahmaNH/dashboard-load-shifting) (private), cabang `main` |

## 2. Masalah dan solusi (ringkas)

Produksi PLTS memuncak siang hari, konsumsi rumah memuncak malam. Saat aki sudah penuh siang
hari, charge controller membatasi arus sehingga energi surya **terbuang (curtailment)**. Studi
kasus rumah PLTS hybrid 4,95 kWp: ±7,8 kWh/hari terbuang (±Rp1.352.239/tahun).

> **Koreksi 19 Okt 2026** (`analisis-data-dess.pdf`, data 1 tahun): kurtailmen rumah ini hanya **≤ ±180 kWh/tahun**
> (≤ 0,49 kWh/hari, ≤ 2,3 % produksi), ±5× lebih kecil dari angka di atas, yang diambil dari Juli 2026 (bulan
> atipikal). Angka proposal dan analisis ekonomi perlu dikoreksi tim (bagian 9).

Solusi: ESP32 membaca kondisi aki secara realtime. Saat aki penuh dan ada surplus, relai
menyalakan **beban fleksibel** secara berurutan (kaskade) sesuai prioritas. Ini disebut
**CSTC (Cascaded SoC-Surplus Threshold Control)**. Ada mode AUTO, MANUAL, dan proteksi.

## 3. Hardware purwarupa (PLTS mini 12 V)

| Bagian | Komponen | Catatan penting |
|---|---|---|
| Panel | ST Solar SP050W-36-M, 50 Wp | Vmp 18,24 V, Imp 2,75 A, Voc 21,8 V |
| SCC | Mitsuyama MS-SC30A, 12/24 V 30 A | Terminal LOAD tidak dipakai. Nilai float dicatat untuk firmware |
| Aki | 3 × BAOLE 6-DFM-8 12 V 9 Ah paralel | 27 Ah ≈ 324 Wh. Float ±13,5–13,8 V |
| Inverter | VOZ 300 W modified sine | F3 20 A → jangan dibebani penuh. Pompa bisa berdengung |
| MCU | ESP32 DevKitC (WROOM-32D) di PCB baseboard | Catu PCB LM7805 (5 V) + LM1117 (3,3 V) |
| Sensor DC | INA226 (I²C 0x40) + shunt 50 A/75 mV (0,0015 Ω, dipakai bersama PZEM-015) | R100 bawaan dilepas. Shunt di kabel negatif aki |
| Meter DC (layar) | PZEM-015 | Layar di pintu box, **tidak dibaca ESP32**; sense dari shunt yang sama |
| Sensor sumber (**TIDAK DIPAKAI**, keputusan kelompok 3 Nov 2026) | INA226 #2 (I²C **0x41**) + shunt #2 **10 A/75 mV** | Kabel **+** SCC BAT+ → shunt #2 → F2 → BUS+; ikut mengukur charger expo. Panduan `docs/panduan-sensor-sumber.md` (7.29) |
| Meter AC | **PZEM-004T + CT** (dibaca ESP32, UART2) | CT dijepit di inti **L saja** sebelum percabangan ke relai → total daya AC ketiga beban (V, I, P, kWh, PF, f). L dan N sama-sama masuk CT = terbaca 0 A |
| Relai | SONGLE SRD-05VDC-SL-C 4 kanal | Aktif-LOW, memutus L, pakai terminal NO (fail-safe). **Hanya 3 kanal dipakai** (IN4 tidak dipakai) |
| Beban | CH1 pompa 25 W · CH2 pemanas 25 W · CH3 LED 10 W | Total 60 W > daya panel 50 W |

Pin ESP32 (PCB final, `docs/integrasi-sistem.pdf` Rev 1.0): INA226 SDA GPIO 21 / SCL GPIO 22 lewat **header H5**
(pin 8 3,3 V · 7 GND · 6 SDA · 5 SCL; baris 21/22 di H3 **tidak tersambung**); relai IN1/IN2/IN3 = GPIO 26/25/33
(H2); IN4 (GPIO 32) **tidak dipakai**. ⚠️ **Temuan uji alat 29 Okt 2026 (7.18):** urutan di modul terpasang **terbalik**
(GPIO 26 → CH4, 25 → CH3, 33 → CH2, sehingga 32 → CH1); firmware memakai CH1/CH2/CH3 = GPIO **32/33/25**, CH4 = 26 tidak
dipakai, menunggu konfirmasi uji tiap kanal; PZEM-004T TX → GPIO 16 (RX2), RX ← GPIO 17 (TX2), VCC 3,3 V dari H2 pin 1
(opsi 5 V dari H1 + pembagi 1k/2k di TX), GND di H4. Baris "5V" di H2 **tidak berdaya**. ESP32 dicatu LM1117 ke pin
3V3: **cabut F4 saat upload lewat USB**. Relai saat boot: `digitalWrite(HIGH)` dulu, baru `pinMode` (cegah klik ON).

Fuse: F1 5 A (panel→SCC), F2 10 A (SCC→BUS), F3 20 A (aki→BUS, utama), **F4 2 A** (BUS→PCB),
**F5 1 A** (BUS→INA226/PZEM-015 sense). Jalur & panjang kabel: `docs/panjang-kabel.pdf` Rev 1.2; dudukan tiang:
`docs/gambar-kerja-dudukan-hemat-rev4.pdf` Rev 4.0. Catatan: maket & poster menulis inverter 500 W, yang benar **300 W**.

### 3.1 Nilai kalibrasi alat asli (diisi saat instalasi)

Prosedur: `docs/prosedur-kalibrasi.md`. Sampai diisi, firmware & dashboard memakai nilai bawaan di kolom kanan.

| Besaran | Hasil ukur | Bawaan sementara |
|---|---|---|
| Offset / derau arus INA226 | — | 0 A / ±0,03 A |
| P_idle inverter | — | 4 W |
| Efisiensi inverter η | — | 0,9 |
| Daya AC CH1 / CH2 / CH3 | — | 25 / 25 / 10 W (label) |
| Tegangan float SCC | — | 13,6 V |
| Tegangan float charger expo | — | sama dengan SCC |
| `waitSec` (keputusan tim) | — | 600 s di Firebase; usul integrasi 60 s; **rekomendasi analisis 300 s** (`docs/analisis-waktu-tunggu.md`) |
| Setelan layar PZEM-015 (Aisya, 3 Nov 2026) | arus 50 A · full 12,7 V · cut-off 11,4 V · clear capacity/energy/running time manual | **Tidak dipakai firmware/dashboard** (PZEM-015 tidak dibaca ESP32). Firmware: tegangan penuh = float − 0,1 (13,5 V), lepas beban < 12,7 V, SoC coulomb counting 27 Ah η 0,9 (tanpa Peukert), cadangan tabel VRLA 11,8 V = 0 % … 13,6 V = 100 %. Hanya rentang arus 50 A yang sama (shunt bersama). Clear capacity PZEM-015 saat Serial menulis `SoC = 100%` supaya Ah sebanding dengan `ah_keluar` |
| Tanggal & pengukur | — | — |

## 4. Logika kendali: **CSTC v2** (satu algoritma untuk firmware, ESP32 palsu, dan twin dashboard)

> ⚠️ **Sejak 4 Nov 2026 firmware alat memutuskan berdasarkan SoC** (keputusan Aisya, bagian 7.41): nyala bila SoC ≥
> `socNyala` (95 %) dan arus aki ≥ −0,1 A selama `waitSec`; lepas bila SoC < `socLepas` (80 %) selama `waitSec`; pengaman
> V < 12,0 V selama 6 s; tegangan dipakai hanya sampai SoC terkalibrasi. Tabel di bawah = rancangan CSTC v2 (ESP32 palsu &
> simulator dashboard), **belum** sama dengan firmware.

Disepakati kelompok (`docs/integrasi-sistem.pdf` Rev 1.0 panel G, 19 Okt 2026). Dievaluasi **tiap 2 detik**, urut:

| Langkah | Syarat | Aksi |
|---|---|---|
| 0 · Fail-safe | Tidak ada data INA226 > 10 s | Semua kanal **AUTO** OFF |
| 1 · Proteksi | V ≤ `protV` (11,9 V) **selama 10 s**; lepas saat V ≥ `protV` + 0,5 V | **Semua** kanal OFF, termasuk MANUAL |
| 2 · Di luar jendela | Jam < `jam_mulai` atau ≥ `jam_selesai` | Kanal **AUTO** OFF (cadangan aki untuk malam) |
| 3 · SCC membatasi | `limit` (V ≥ `floatV` − 0,1 **dan** \|I\| ≤ 0,15 A) **bertahan selama `waitSec`** | Nyalakan **1** kanal AUTO berikutnya (urut prioritas, yang tidak terkunci) |
| 4 · Kuras | I < −`kurasA` (0,5 A) **bertahan selama `waitSec`** | Lepas kanal AUTO prioritas **terendah** yang menyala, **kunci 10 menit** |
| 5 · Tahan | Selain di atas | Pertahankan; kirim status |

- Bedanya dengan aturan lama: aturan "I ≥ 0 → coba kanal berikutnya" **dihapus** (beban hanya ditambah selama SCC
  masih membatasi), kanal dilepas dikunci 10 menit, dan di luar jendela kanal AUTO dimatikan. Ini menjawab masalah
  pemanas nyala-mati berulang (bagian 9).
- `waitSec` = lama syarat harus bertahan (usul **60 s**; Firebase `tunggu_detik`). Parameter dari dashboard lewat MQTT
  `config` (5.1) dan disimpan di NVS ESP32; CSTC tetap berjalan saat offline (jam dari NTP + jam internal).
- Prioritas default: CH1 pompa → CH2 pemanas → CH3 LED. MANUAL per kanal: kanal MANUAL tidak diubah CSTC (kecuali proteksi).
- Jendela operasi: **07.30–15.45** = rata-rata setahun data Dess (keputusan Aisya 20 Okt 2026, bagian 8); bisa diubah di
  Pengaturan tanpa flash ulang.
- Tanda arus: **+ mengisi, − terkuras**. Daya `p = v × i`.
- Implementasi acuan: `tools/profil-langit-inti.mjs` (`langkahCstcV2`), dipakai ESP32 palsu dan twin dashboard.
- Uji 20 Okt 2026 (`npm run esp32-palsu -- --bandingkan`, tunggu 600 s): cuaca asli 1–5 Jul 2026 → terbuang 145 (tanpa
  CSTC) / 9 (aturan lama) / 23 (v2) Wh/hari; diambil dari aki 35,4 / 17,9 Wh; relai 21,6 / 10,4 kali/hari. **Catatan untuk
  tim:** dengan `waitSec` 60 s, v2 masih mencoba lagi pemanas ±tiap 20 menit (12 Jul 2026: 42 perpindahan relai/hari,
  vs 10 dengan 600 s), karena kunci 10 menit habis lalu aki cepat penuh lagi. Data setahun (jendela 07.30–15.45, 314 hari): tunggu 600 s → 81 % terselamatkan, 13,9 perpindahan/hari; 60 s → 86 %,
  58,8 perpindahan/hari. Pertimbangkan `waitSec` ≥ 300 s atau
  kunci lebih lama untuk kanal yang berulang kali dilepas.

## 5. Arsitektur software

```
ESP32 ──MQTT (TLS :8883)──► EMQX Cloud ◄──MQTT (WSS :8084/mqtt)──► Dashboard (browser, di Vercel)
  │                                                          │
  └──tiap 1 menit──► Firebase (Auth + Realtime Database) ◄───┘
                     akun, telemetri, log kejadian, pengaturan
Data Excel Dess Monitor → bersihkan_dess.py → CSV di repo → simulator dashboard
```

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | React + Vite + Tailwind CSS v4 + Recharts (dari Figma Make) | Desain sudah jadi |
| Realtime | EMQX Cloud Serverless (gratis, Spend Limit 0), project `capstone-a02`, broker `lsh-a02` | Firmware memakai MQTT. HiveMQ Serverless gratis sudah pensiun (bagian 8) |

**Alamat broker EMQX** (bukan rahasia; username/password MQTT tetap jangan ditulis di sini):

| Dipakai oleh | Alamat |
|---|---|
| ESP32 | host `m77ed2b6.ala.asia-southeast1.emqxsl.com`, port **8883** (MQTT over TLS, wajib SNI) |
| Browser/dashboard | `wss://m77ed2b6.ala.asia-southeast1.emqxsl.com:8084/mqtt` |
| Sertifikat CA (ESP32) | Unduh dari Deployment Overview, atau https://assets.emqx.com/data/emqxsl-ca.crt. Berlaku sampai **10 Nov 2031** |
| Login + data tersimpan | Firebase Auth + **Realtime Database** (paket Spark, Singapore) | Bukan Firestore: batas baca harian Firestore cepat habis untuk grafik 24 jam |
| Data historis | File CSV di repo | Data statis, tidak perlu database |
| Hosting | Vercel paket **Hobby** (gratis), proyek `lsh-a02` → **https://lsh-a02.vercel.app**, deploy otomatis tiap push ke `main` | Rincian 7.5 |

### 5.1 Topik MQTT (prefix `lsh/a02-demo`, masih usulan, samakan dengan firmware)

| Topik | Arah | Payload | Retain / QoS |
|---|---|---|---|
| `lsh/a02-demo/telemetri` | ESP32 → web, **tiap 2 s** | `{"v":13.21,"i":1.20,"p":15.9,"pv_w":51.0,"load_w":35.0,"ac_v":221.0,"ac_w":31.5,"ac_kwh":1.234,"ac_pf":0.97,"limit":false,"kuras":false,"ts":1760870400000}` (`ts` = milidetik Unix). `ac_*` dari PZEM-004T; `load_w` = `ac_w` ÷ 0,9 (efisiensi inverter); `pv_w` = `p` + `load_w` + P_idle inverter (taksiran, batas bawah saat `limit`). Kolom `pv_w`, `load_w`, `ac_*` boleh tidak ada (dashboard menaksir sendiri). **`v_ok:false`** (7.30) bila tegangan bus < 5 V (VBS INA226 tidak tersambung). **Sejak 3 Nov 2026 (7.27):** `soc` (% SoC coulomb counting INA226), `soc_kal` (bool, pernah dikalibrasi 100%), `ah_keluar` (Ah bersih keluar sejak penuh); boleh tidak ada (dashboard menaksir dari tegangan). **Sejak 3 Nov 2026 (7.29):** bila INA226 #2 (0x41) terpasang: `pv_v`, `pv_i`, `pv_w` **terukur** + `"pv_ukur":true`; tanpa sensor `pv_w` tetap taksiran (tanpa `pv_ukur`) dan dashboard tidak menampilkannya | tidak / 0 |
| `lsh/a02-demo/status` | ESP32 → web, saat berubah | `{"ch1":{"mode":"AUTO","on":false},"ch2":{"mode":"MANUAL","on":false,"want":true},"ch3":{...},"proteksi":false}` (`on` = relai aktual; `want` hanya untuk MANUAL = perintah terakhir pengguna, bisa beda dengan `on` saat proteksi) | **ya** / 1 |
| `lsh/a02-demo/cmd/ch1` (ch2, ch3) | web → ESP32 | `{"mode":"MANUAL","on":true}` atau `{"mode":"AUTO"}` | tidak / 1 |
| `lsh/a02-demo/cmd/uji` | web → ESP32, saat pengguna menekan **Nyalakan / Matikan mode uji** (Mode Alat → Simulasi AUTO firmware, sejak 18 Nov 2026, 7.88) | `{"on":true}` / `{"on":false}` = sama dengan perintah Serial `uji on` / `uji off`. Tidak retained, supaya mode uji tetap hilang saat ESP32 restart. Selama mode uji, `telemetri` membawa `"uji":true`, `status` membawa `"uji":true|false` | tidak / 1 |
| `lsh/a02-demo/cmd/soc` | web → ESP32, saat admin menekan **Samakan SoC** (Pengaturan, sejak 3 Nov 2026) | `{"soc":79}` = SoC di layar PZEM-015; ESP32 menyetel hitungan coulomb counting ke nilai ini (`soc_kal` = true, simpan NVS). ESP32 palsu ikut | tidak / 1 |
| `lsh/a02-demo/config` | web → ESP32 — **tidak dikirim lagi sejak 5 Nov 2026 (7.64)**: logika kendali sepenuhnya di firmware; pesan retained lama (bila ada) & nilai NVS tetap dipakai firmware. Dulu: saat admin Simpan (pengaturan atau prioritas) | `{"floatV":13.6,"kurasA":0.5,"protV":11.9,"waitSec":60,"windowStart":"07:30","windowEnd":"15:45","priority":["ch1","ch2","ch3"],"kapasitasAh":27,"socNyala":95,"socLepas":80}` (`kapasitasAh` sejak 3 Nov 2026, 5–60 Ah; `socNyala` 50–100 % & `socLepas` 10 % sampai `socNyala` − 5 sejak 4 Nov 2026, 7.41). ESP32 menyimpan di NVS; nilai yang sama juga disimpan dashboard di Firebase `pengaturan` | **ya** / 1 |
| `lsh/a02-demo/online` | ESP32 → web | `"1"` saat tersambung; LWT `"0"` saat putus | **ya** / 1 |
| `lsh/a02-demo/simulasi` | **khusus ESP32 palsu** → web, tiap 5 s | `{"ts_sim":1782876600000,"percepat":20,"sumber":"profil langit Dess","ts":1760668800000}` (`ts_sim` = jam simulasi, ms Unix; `ts` = jam asli saat dikirim). Dihapus (payload kosong, retain) saat ESP32 palsu berhenti. **Firmware asli tidak mengirim topik ini** | **ya** / 0 |

Dashboard menampilkan badge "SIMULASI · tanggal jam (×percepat)" bila pesan `simulasi` terakhir berumur < 20 s.
`ts` di `telemetri` **selalu jam asli**, termasuk saat simulasi.

Toleransi dashboard (supaya firmware lama tidak langsung rusak): `ts` dalam **detik** diterima (diubah ke ms bila
< 10¹²), `online` `"online"`/`"offline"` diterima sama dengan `"1"`/`"0"`. Yang resmi tetap ms dan `"1"`/`"0"`.
Keputusan 20 Okt 2026 (Aisya): firmware **mengikuti SPEC** ini (bukan kontrak usulan `perintah`/`event` di
integrasi Rev 1.0); firmware **tetap menulis riwayat & kejadian ke Firebase**; pengaturan lewat MQTT `config`.

Panduan untuk firmware: `docs/kontrak-firmware.md`; kode firmware di folder `firmware/` (rahasia di
`firmware/**/rahasia.h`, di-gitignore). **ESP32 asli dan ESP32 palsu tidak boleh jalan bersamaan dengan prefix
yang sama**: telemetri, balasan perintah, dan riwayat Firebase akan tercampur; ESP32 palsu pakai
`MQTT_PREFIX=lsh/a02-palsu` setelah alat asli terpasang.

Contoh perilaku lengkap (acuan untuk firmware): `tools/esp32-palsu.mjs`. Kejadian otomatis yang ditulis
ESP32 ke Firebase `kejadian`: `jenis` = `AUTO ON` / `AUTO OFF` / `Proteksi aktif` / `Proteksi selesai`,
`sumber` = `Otomatis`, `kanal` = `ch1..ch3` atau `semua`. Kejadian dari pengguna ditulis **dashboard** (bukan ESP32)
setelah perintah MQTT terkirim: `jenis` = `MANUAL ON` / `MANUAL OFF` / `Kembali ke AUTO`, `sumber` = `Pengguna`,
`uid` = pengirim. "Alat online/offline" hanya tampil di layar, tidak disimpan.

### 5.2 Struktur Firebase Realtime Database

```
pengguna/<uid>/rumah: "rumah1"
rumah/rumah1/
  nama, anggota/<uid>: {nama, peran: admin|anggota|tamu|perangkat}
  rahasia/mqtt: {url, username, password, prefix}     ← hanya admin/anggota yang bisa baca
  pengaturan: {float_v, ambang_kuras_a, v_proteksi, tunggu_detik, jam_mulai, jam_selesai,
               tarif_rp_kwh, prioritas, mode_demo, kapasitas_ah?, sumber_isi?, soc_nyala?, soc_lepas?}   ← 2 kolom terakhir sejak 3 Nov 2026
  telemetri/<YYYY-MM-DD>/<detik-unix>: {v, i, p, limit, kuras, proteksi, ch1..ch3, m1..m3, soc?, pv_w?, pv_ukur?, ac_w?, ac_v?, ac_kwh?, ac_pf?, on1..on3?, ac_n?, uji?, palsu?}
  (on1..on3 = porsi waktu ON tiap kanal dalam menit itu 0–1, ac_n = jumlah sampel PZEM valid; firmware 14 Nov 2026.
   Dashboard memakai on1..on3 untuk lama menyala sejak 18 Nov 2026. uji: true = menit itu firmware mode uji, 7.88)
  (ac_w di riwayat ditulis lagi oleh firmware sejak 7.74 = rata-rata 1 menit; dipakai energi dialihkan)
  (ac_*: sejak 3 Nov 2026, 7.33: ac_w rata-rata 60 s, ac_v/ac_kwh/ac_pf nilai terakhir; hanya bila PZEM-004T terbaca)
  (pv_w + pv_ukur: true = rata-rata daya sumber INA226 #2, hanya bila sensor terpasang, 7.29)
  kejadian/<push-id>: {ts, kanal, jenis, sumber, uid, palsu?}
  (palsu: true hanya dari ESP32 palsu, sejak 22 Okt 2026; firmware asli TIDAK menulisnya. Data sebelum 23 Okt 2026
   dianggap ESP32 palsu oleh statistik kinerja, lihat 7.13)
```

- Rules: `firebase/database.rules.json` (salinan dari yang di-Publish di console; ubah file ini dulu,
  lalu tempel ulang ke console). Sejak 19 Okt 2026 Rules juga **memvalidasi `pengaturan`** dengan batas yang
  sama dengan halaman Pengaturan (float 12,5–15 V dan > proteksi + 0,5; kuras 0,05–5 A; proteksi 10,5–12,5 V;
  tunggu bilangan bulat 5–3600 s; jam `HH:MM`; tarif > 0; prioritas 3 kanal `ch1..ch3` berbeda; `mode_demo`
  boolean; `kapasitas_ah` 5–60; `sumber_isi` `panel`/`charger`; `soc_nyala` 50–100; `soc_lepas` 10–95; kolom lain ditolak) dan `kejadian` (`ts` angka, `sumber` = `Otomatis`/`Pengguna`).
  Diuji 19 Okt 2026 lewat REST API dengan akun admin: 6 nilai salah ditolak (HTTP 401), nilai benar diizinkan
  (HTTP 200), data server tidak berubah. **Rules Playground di console gagal** ("Failed to parse payload") untuk
  Rules ini walau Publish berhasil, jadi uji lewat REST/dashboard. Ingat: edit langsung di tab **Data** console
  **melewati Rules** (hak pemilik proyek).
- **Hapus oleh admin (7.45)**: admin boleh MENGHAPUS (bukan mengubah) `telemetri/<tanggal>`, `telemetri/<tanggal>/<detik>`, dan
  `kejadian/<id>` (`!newData.exists()`); menulis tetap hanya perangkat / pengguna sendiri. Perlu **Publish** Rules di console.
- Peran **tidak** disimpan di Firebase Authentication, tapi di `rumah/rumah1/anggota/<uid>/peran`.
- Data awal: `firebase/data-awal.template.json` → salin jadi `firebase/data-awal.json` (di-gitignore),
  ganti `UID_*` dengan UID asli, lalu Import JSON. Import **menimpa seluruh database**, cukup sekali.
- **Salinan browser (bukan Firebase, 7.39)**: localStorage `lsh-rekaman-menit-v1` = array baris per menit
  `[ts, v, i, vOk 0/1, pv_w, pvUkur 0/1, load_w, soc|null, relai bit ch1..ch3, AUTO bit ch1..ch3]`, maks 14 hari, hanya
  telemetri ESP32 asli lewat MQTT (bukan palsu, bukan DEMO). Melengkapi menit yang tidak punya baris `telemetri` Firebase.

### 5.3 Data historis Dess Monitor

- Sumber: inverter hybrid rumah **48 V / 5 kVA** (bukan purwarupa), dipakai untuk simulator dan analisis parameter.
- Skrip: `bersihkan_dess.py file.xlsx -o dess-bersih.csv` (butuh `pandas`, `openpyxl`).
- Kolom CSV: `ts, pv_w, pv_v, bat_v, bat_i, soc, load_w, mppt, grid_input`.
- Data yang dipakai (Aisya, 19 Okt 2026): **1 Agu 2025 – 31 Agu 2026**, 13 file Excel bulanan (ZIP di laptop Aisya,
  **jangan masuk repo**: nama file memuat nomor seri inverter), ±97.303 sampel ±5 menit. Analisis lengkap:
  `analisis-data-dess.pdf` (19 Okt 2026). Interval tidak selalu 5 menit, jadi integrasi energi pakai selisih waktu asli.
- **"Battery Capacity (%)" Dess BUKAN SoC**: peta linear tegangan (≈ 10 %/V; 0 % ≈ 45,7 V, 100 % ≈ 55,7 V). Aki LFP
  rumah **penuh di 52,5 V**, yang tampil hanya ±68–71 %. Jadi "SoC maks 69 %" bukan berarti aki tidak penuh.
  Deteksi aki penuh/kurtailmen: tegangan aki ≥ 52,3 V di siang hari.
- Anomali penting: Agu–Sep 2025 hampir tanpa data siang (keluarkan dari statistik); jam inverter bergeser
  ±4,7 menit/bulan (disetel ulang ±Okt 2025 dan ±Jun 2026); sampel saat aki penuh dayanya dibatasi SCC, jadi
  **bukan potensi** PV (keluarkan saat menghitung awan).

**Profil langit untuk simulator (19 Okt 2026).** Data mentah di `C:\capstone\data-dess\` (di luar repo). Urutan:

```
python data/bersihkan_dess.py "C:/capstone/data-dess/Data DESS-monitor terbaru"/*.xlsx -o C:/capstone/data-dess/dess-bersih.csv   # Git Bash
python data/profil_langit.py C:/capstone/data-dess/dess-bersih.csv -o data
python data/bandingkan_satelit.py data/ringkasan-harian.csv <nasa-power-jam.csv> <open-meteo-jam.csv> -o data/pembanding-harian.csv
```

| File (di repo, per kWp, tanpa nomor seri) | Isi |
|---|---|
| `data/profil-langit-bulanan.csv` | bulan, jam (slot 15 menit), `potensi_w_per_kwp` (langit cerah = persentil-90 tanpa sampel aki penuh), `elevasi_deg` (rumus NOAA, kota Yogyakarta −7,80; 110,37), `n_hari` |
| `data/indeks-langit-15menit.csv` | tanggal, jam, `k` = daya ÷ potensi (awan; 1 cerah, < 0,5 mendung), `terbatas` (aki penuh) |
| `data/ringkasan-harian.csv` | tanggal, `lengkap` (≥ 22 jam), `pv_kwh_per_kwp`, `k_harian`, `kategori` (cerah ≥ 0,8 / berawan / mendung < 0,5), `aki_penuh`, `jam_penuh_pertama`, `jam_terbatas` |
| `data/pembanding-harian.csv` | Dess per hari + NASA POWER (CERES SYN1deg: radiasi & rasio terhadap langit cerah; MERRA-2: `nasa_hujan_mm` per hari, hari berkode rusak > 100 mm/jam dibuang, mis. 2 Jul 2026) + Open-Meteo (ERA5: awan siang %, radiasi, lama sinar). Dipakai kartu **Cuaca Setahun** di Riwayat Data |
| `data/dess-demo-5menit.csv` | Hasil `data/hari_dess.py --tanggal 2026-08-29 --nama dess-demo-5menit.csv` (7.56): **satu hari** 29 Agu 2026, 288 × 5 menit `pv`, `beban`, `v` (×100), `aki`; ±5 KB. Dipakai demo **Simulasi Cara Kerja Alat** (tanggal tidak ditampilkan). Tanpa `--tanggal` skrip menulis semua 299 hari lengkap (`dess-harian-5menit.csv`, ±1,4 MB, tidak disimpan di repo) |
| `data/beban-aki-bulanan.csv`, `data/beban-aki-perjam.csv` | Hasil `data/beban_aki_dess.py` (7.40, 7.45: + `tanggal_awal/akhir` per bulan; periode per jam `12` = 12 bulan terakhir yang ada datanya, `semua`, dengan kolom `dari/sampai`): per bulan (hari lengkap ≥ 22 jam) rata-rata harian beban, PV, energi aki masuk/keluar, tegangan aki rata/min/maks, puncak beban; per jam (periode 12 = Sep 2025–Agu 2026, 13 = Agu 2025–Agu 2026) beban W, daya aki W (+ mengisi), tegangan aki. Dipakai kartu **Rata-rata Beban & Aki Rumah Dess** di Riwayat Data |

Hasil cocok dengan `analisis-data-dess.pdf`: 97.303 sampel, 299 hari lengkap, 21,35 kWh/hari (4,31 kWh/kWp),
44 hari penuh, 100 jam terbatas (PDF 99), aki mulai penuh 12.41–16.43 median 14.43. Validasi satelit (hari
lengkap): **k vs rasio cerah NASA r = +0,82**, PV vs radiasi NASA +0,72, PV vs ERA5 +0,62, k vs awan ERA5 −0,61.
Musim terlihat: k rata-rata 0,57–0,62 (Nov–Feb, awan ERA5 86–95 %) vs 0,79–0,83 (Jun–Agu, 36–42 %). NASA belum
merilis Agu 2026 (CERES terbit beberapa bulan kemudian).

**Sumber untuk juri:** elevasi = algoritma NOAA/NREL SPA (cek di NOAA Solar Calculator); musim = BMKG (prakiraan
musim per ZOM) + data per bulan; awan = indeks langit cerah dari data inverter, divalidasi NASA POWER (CERES) dan
ERA5 (Open-Meteo). Pakai koordinat **kota**, bukan alamat rumah.

## 6. Dashboard

### 6.1 Halaman
1. **Beranda**: kartu status (panel, baterai, arus aki, beban dari PZEM-004T), alur energi beranimasi, kartu **Pengukuran Listrik**
   (sisi DC INA226 + sisi AC PZEM-004T), grafik **daya aki vs konsumsi** (tab **Realtime 30 menit** dari telemetri ESP32 / **Hari ini 24 jam**; sejak 3 Nov 2026 tanpa taksiran panel, 7.28),
   ringkasan energi dialihkan & rupiah (kartu Kinerja Load Shifting dihapus 7.62; kartu Filter MA/EMA dihapus 7.64). Tanpa kontrol perangkat
   (sejak 30 Okt 2026, 7.23): nyala/mati beban hanya di Kontrol Beban.
2. **Kontrol Beban** (dulu "Kontrol Manual", nama baru 5 Nov 2026, 7.62): AUTO | MANUAL ON | MANUAL OFF per kanal (konfirmasi
   pemanas dihapus 29 Okt 2026, 7.18), relai ON/OFF, menyala hari ini, perubahan terakhir (angka daya per beban dihapus, 7.63).
3. ~~Status Aki dan Prioritas Beban~~ (dulu "Otomatis") **digabung ke Pengaturan** 5 Nov 2026 (7.63); simulator replay dihapus.
3a. **Simulasi Beban** (sejak 3 Nov 2026, 7.25): demo proteksi beban lebih, beban rumah 4,95 kWp diskalakan 1 : 99; relai nyata
   ikut diputus/dinyalakan. Terpisah dari mode Langsung/History (header).
4. **Riwayat Data**: grafik V & I, gantt kanal, energi teralihkan per hari, log kejadian, unduh CSV (data purwarupa saja;
   kartu rumah Dess pindah ke halaman Rumah, 7.61).
5. **Pengaturan** (dirombak 5 Nov 2026, 7.62–7.64): **Prioritas Kanal** (hanya tampilan, milik firmware, 7.64) · **Tarif Listrik** (Rp/kWh) ·
   **Status Logika (SoC)** (4 langkah firmware) · **Rumus & Perhitungan SoC**. Parameter kendali, koneksi MQTT, Mode DEMO,
   sumber pengisian, PZEM-015, dan sakelar data uji dihapus.
6. **Rumah PLTS 4,95 kWp** (`RumahUser.tsx`, `#rumah`, sejak 5 Nov 2026, 7.61): menu khusus rumah user (data inverter Dess),
   terpisah dari menu purwarupa: kartu identitas rumah, **Rata-rata Beban & Aki Rumah Dess** (`#beban-aki-dess`), **Cuaca
   Setahun** (`#cuaca-setahun`).

**Navigasi atas** (`NavAtas.tsx`, sejak 4 Nov 2026, 7.42; dirombak 5 Nov 2026, 7.62): bilah tipis (identitas
proyek "Load Shifter PLTS 50 Wp · JDSS EMS: Manajemen Energi Sisi Beban PLTS Off-grid · Capstone A-02 DTETI
  UGM" · nama & peran · Keluar · tema) + bilah utama (logo → Beranda, **Beranda ▾ · Kontrol Beban ▾ · Riwayat Data ▾ ·
Simulasi Beban ▾ · Pengaturan ▾** (sejak 7.66; menu Tentang dihapus), garis pemisah, **Rumah 4,95 kWp ▾**, status alat). Tiap menu ▾ = daftar tarik-turun berisi bagian
halaman (jangkar gulir); bagian yang punya anak membuka sub-menu ke kanan (inspirasi situs Padukuhan Blunyah Gede):
- Beranda: Bacaan Sensor ▸ (Baterai, Arus Aki, Beban Saat Ini) · Alur Energi · Ringkasan Hari Ini · Pengisian Aki ·
  Pengukuran Listrik · Data Aki dan Konsumsi.
- Kontrol Beban: CH1 Pompa · CH2 Pemanas · CH3 Lampu LED. Riwayat Data: Tegangan & Arus Aki · Energi Teralihkan · Log Kejadian.
- Simulasi Beban (menu sendiri sejak 7.66): Beban Total vs Batas · Simulasi Cara Kerja Alat · Beban Tambahan · Skala.
- Pengaturan (sejak 7.63): Prioritas Kanal · Tarif Listrik · Status Logika (SoC) · Rumus & Perhitungan SoC.
- Rumah: Rata-rata Beban & Aki · Cuaca Setahun.
Menu atas tampil mulai lebar `lg` (1024 px); di bawahnya tombol **Menu** → panel navy layar penuh (menu + bagian-bagiannya).
Mouse: sorot membuka, klik label membuka halaman; keyboard: Tab/Esc; layar sentuh: ketuk membuka daftar.
**Header** (judul, Langsung/History, badge simulasi, jam) **hanya di Beranda** (sejak 7.63; dulu juga Status Aki) (`HALAMAN_BERHEADER`,
4 Nov 2026, permintaan Aisya: Simulasi Beban hanya memakai data history/profil, jadi tidak perlu header). Status alat,
akun, dan tema tidak diulang di header (ada di navigasi atas). Banner History & bilah Request ikut header.

Keadaan khusus wajib: banner proteksi merah, overlay "Alat terputus", skeleton loading.

### 6.2 Gaya
Navigasi atas putih bergaris tipis (panel HP navy `#0B2545`), konten `#E9EEF5`, kartu putih. **Menu ala Notion/XM/Harvard** (7.42). Aksen: biru
`#1976D2`, hijau `#22C55E`, kuning `#F59E0B`, merah `#EF4444` (palet **tidak diubah**). **Gaya editorial ala situs
BlackRock** (4 Nov 2026, masukan: "UI jangan terlalu Claude, ambil referensi luar"): font **Archivo** variabel (Google Fonts,
lebar 62–125%) menggantikan Plus Jakarta Sans; judul `h1–h3` & angka besar (`.font-display`) **dipadatkan 72%** tebal;
label kartu statistik kapital berjarak (`.eyebrow`); sudut lebih tegas (radius lg 6 px, xl 8 px, 2xl 10 px); bayangan
kartu diganti **garis tipis 1 px**; tombol radius 6 px huruf tebal; header diberi garis bawah. Ukuran dasar ≥ 15 px,
`text-xs` ±12 px, `text-sm` ±14 px. **Kontras ≥ 4,5:1** untuk semua teks: abu-abu digelapkan dan
teks/tombol berwarna memakai nada tua di mode terang (hijau `#15803D`, oranye `#B45309`, merah `#C81E1E`, biru `#1561B8`),
nada terang di mode gelap (`src/index.css`). Ikon lucide.
Target layar laptop (1366×768 s.d. 1920×1080, termasuk skala Windows 125–150% ≈ lebar 1280–1536 px), responsif ke ponsel.
Dicek 19 Okt 2026 di 1366×768 dan 1536×730: tidak ada yang meluber ke samping; Beranda setinggi ±856 px, jadi
perlu sedikit gulir. Saat expo: layar penuh **F11** + zoom browser **90%** (Ctrl −) supaya Beranda muat satu layar. Semua teks Bahasa Indonesia.
**Mode gelap** (28 Okt 2026, 7.15): tombol matahari/bulan di header; latar `#0A0E1A`, kartu `#131826`, warna aksen sama.

### 6.3 Data tiruan
Semua data tiruan dikumpulkan di satu modul layanan (`src/services/`) dengan bentuk data sama
seperti payload MQTT di 5.1, supaya bisa diganti data asli tanpa mengubah komponen.

### 6.4 Menjalankan di laptop
```powershell
cd C:\capstone\dashboard-load-shifting
npm install      # sekali, atau setelah package.json berubah
npm run dev      # buka http://localhost:8443
```
Port 8443 adalah bawaan proyek Figma Make. Tutorial (`docs/tutorial-dari-nol.md` 2.3 dan Titik cek 2)
masih menulis `localhost:5173`; untuk proyek ini **yang benar 8443**. Peringatan
`VITE_CONFIG_NATIVE_IGNORE_WARNING` aman diabaikan.

### 6.5 Variabel lingkungan (`.env`, tidak diunggah ke GitHub)
File `.env.local` di folder paling atas proyek (tutorial 3.8). **Isi nilainya jangan ditulis di file ini.**

| Variabel | Dari `firebaseConfig` |
|---|---|
| `VITE_FB_API_KEY` | `apiKey` |
| `VITE_FB_AUTH_DOMAIN` | `authDomain` |
| `VITE_FB_DATABASE_URL` | `databaseURL` |
| `VITE_FB_PROJECT_ID` | `projectId` |
| `VITE_FB_APP_ID` | `appId` |

Akun MQTT dashboard **tidak** ditaruh di `.env`, tapi di Firebase `rumah/rumah1/rahasia/mqtt`.

## 7. Status & Progres

Acuan langkah: `docs/tutorial-dari-nol.md` (Bagian 1–8).

| Bagian | Isi | Status |
|---|---|---|
| 1 | Akun & alat (GitHub, Firebase, HiveMQ, Vercel, Node, VS Code, Git, Python) | ✅ Selesai |
| 2 | Kode Figma ke laptop & GitHub | 🔄 Berjalan, lihat rincian 7.1 |
| 3 | Firebase (Auth + Realtime Database + Rules) | ✅ Titik cek Rules Playground lulus (tamu baca telemetri Allowed, tamu baca rahasia Denied, admin baca rahasia Allowed). 3.1–3.4 ✅ (proyek `dashboard-load-shifting`, Rules dari `firebase/database.rules.json` sudah Publish). 3.5 ✅ 4 akun dibuat (admin Aisya, anggota Ivan, tamu Juri Expo, perangkat ESP32). 3.6 ✅ `firebase/data-awal.json` di-Import. Paket Spark. 3.7 ✅ web app `dashboard` terdaftar (tanpa Firebase Hosting). 3.8 ✅ `.env.local` dibuat (di-gitignore) |
| 4 | Broker MQTT EMQX (uji tanpa ESP32) | ✅ 17 Okt 2026: broker `lsh-a02` Running, akun `esp32-a02` + `dashboard-a02`, `rahasia/mqtt` di Firebase terisi, uji kirim/terima di MQTTX Web berhasil. Tutorial: `docs/tutorial-bagian-4-emqx.md` |
| 5 | Halaman login | ✅ 17 Okt 2026: 6 uji lulus (password salah, admin, anggota, tamu "Mode lihat saja", akun ESP32 ditolak, sesi tetap setelah tab ditutup). Rincian 7.2 |
| 6 | Ganti data tiruan dengan MQTT/Firebase | ✅ **6A ✅** 18 Okt 2026, diuji Aisya bersama ESP32 palsu: admin realtime MQTT, perintah MANUAL/AUTO + log Pengguna, simpan pengaturan (ESP32 palsu ikut berubah), Alat terputus, tamu via Firebase. **6B ✅** 19 Okt 2026 diuji Aisya: jam WIB + umur data, grafik Beranda & Riwayat Data (hari ini, 7 hari, kustom) dari Firebase, pita jendela ikut Pengaturan, tamu bisa membaca. Rincian 7.3, 7.4 |
| 7 | Firmware ESP32 (Zhafran) | ⏳ |
| 8 | Deploy Vercel | ✅ 19 Okt 2026: https://lsh-a02.vercel.app, diuji Aisya dari HP lewat 4G (login, data realtime, perintah CH3). Rincian 7.5 |

### 7.0 Rencana kerja tanpa ESP32 (mulai 17 Okt 2026)

Hardware dan pertemuan tim belum bisa dalam waktu dekat. Semua di bawah ini bisa dikerjakan Aisya
sendiri; "ESP32 palsu" (MQTTX Web atau skrip simulator di laptop) menggantikan alat sungguhan.

| Urutan | Pekerjaan | Butuh ESP32? |
|---|---|---|
| 1 | Bagian 5: halaman login Firebase + peran (admin/anggota/tamu) | Tidak |
| 2 | Skrip **ESP32 palsu** di laptop: kirim telemetri MQTT tiap 5 s, balas perintah `cmd/ch*` dengan `status`, LWT `online`, tulis riwayat ke Firebase tiap 60 s dengan akun perangkat. ✅ 18 Okt 2026 uji online lulus (Firebase OK, MQTT OK, riwayat tersimpan, CSTC, proteksi, LWT). `.env.esp32` sudah dibuat di laptop Aisya. Sekarang juga mengikuti perubahan `pengaturan` tanpa restart | Tidak |
| 3 | Bagian 6: ganti `MockTransport` di `src/services/dataService.ts` dengan transport MQTT (EMQX) + Firebase (riwayat, kejadian, pengaturan). Mode DEMO tetap memakai mock. ✅ 19 Okt 2026 (rincian 7.3, 7.4) | Tidak |
| 4 | Bagian 8: deploy Vercel lebih awal, supaya tim bisa mencoba dari HP. ✅ 19 Okt 2026 | Tidak |
| 5 | Simulator Dess Monitor: butuh CSV hasil `bersihkan_dess.py` dari file Excel | Tidak (butuh file Excel) |
| — | Lewat chat (tanpa bertemu): undang Zhafran ke repo (2.8), lalu kirim lewat chat pribadi password `esp32-a02` (MQTT), password akun perangkat Firebase, `apiKey` + `databaseURL`. Panduan: `docs/kontrak-firmware.md` ✅ dibuat 19 Okt 2026 | — |

Catatan kode (untuk Bagian 6): `dataService.ts` sudah punya antarmuka `Transport` (`connect`,
`publish`, `configure`), jadi cukup menambah transport baru. Nama kunci `Settings` di kode
(`floatV`, `kurasA`, ...) berbeda dengan Firebase `pengaturan` (`float_v`, `ambang_kuras_a`, ...),
perlu pemetaan. `Telemetry` di kode mewajibkan `pv_w`/`load_w`, padahal ESP32 belum mengukurnya
(bagian 9).

### 7.1 Rincian Bagian 2

| Langkah | Isi | Status |
|---|---|---|
| 2.1–2.2 | Unduh kode Figma Make, ekstrak ke `C:\capstone\dashboard-load-shifting` | ✅ |
| 2.3 | `npm install` + `npm run dev` | ✅ Dashboard tampil di **http://localhost:8443** |
| 2.4 | `.gitignore` | ✅ Dirapikan (node_modules, dist, `.env*`, file internal Figma/AI) |
| 2.5 | Repo GitHub | ✅ `AisyaRahmaNH/dashboard-load-shifting`, private |
| 2.6 | Commit & push pertama | ✅ Commit `a1214c2` "Kode awal dari Figma Make" sudah di GitHub |
| 2.7 | Kebiasaan commit harian | ✅ `SPEC.md`, `docs/` (tanpa `Progress.pdf`), `data/`, `CLAUDE.md`/`AGENTS.md` di-commit & push 13 Okt 2026 |
| 2.8 | Undang tim (Ivan, Zhafran, Heikmal) sebagai collaborator | 🔄 19 Okt 2026 undangan terkirim ke ketiganya, menunggu diterima |

### 7.2 Rincian Bagian 5 (login)

| File | Isi |
|---|---|
| `src/lib/firebase.ts` | Inisialisasi Firebase dari `VITE_FB_*`; `firebaseSiap` = false kalau `.env.local` belum ada |
| `src/services/sesi.tsx` | `SesiProvider` (onAuthStateChanged → baca `pengguna/{uid}/rumah` lalu `rumah/{id}/anggota/{uid}`), `useRumah()`, `useAkses()` (`bisaKontrol` = admin/anggota, `bisaAtur` = admin), `masuk()`, `lupaPassword()`, `keluar()`, pesan galat Bahasa Indonesia |
| `src/pages/Login.tsx` | Layar memuat, "konfigurasi belum ada", "akun ditolak" (bukan anggota / peran perangkat), dan form masuk + lupa password |
| `src/App.tsx` | `App` → `SesiProvider` → `Gerbang`: dashboard hanya tampil kalau status `masuk`; perintah kanal diabaikan untuk tamu |
| `Header`, `KontrolManual`, `Otomatis` (prioritas), `Pengaturan` | Nama + peran + tombol Keluar; tamu "Mode lihat saja"; prioritas & pengaturan hanya admin |

Paket baru: `firebase@^13`. `npm audit` melaporkan 4 high di `@grpc/grpc-js` (bagian Firestore untuk server
Node), tidak dipakai di browser maupun oleh proyek ini. **Jangan** `npm audit fix --force` (menurunkan
firebase ke 9.x). Dev server bisa dijalankan dari `.claude/launch.json` (nama `dashboard`).

Batasan saat ini: kontrol dan pengaturan masih memakai data tiruan (`MockTransport`); pengaturan
belum tersimpan ke Firebase. Itu dikerjakan di Bagian 6.

### 7.3 Rincian Bagian 6 (data asli)

| File | Isi |
|---|---|
| `src/services/sumberAsli.ts` | `MqttTransport` (admin/anggota, akun dari `rahasia/mqtt`), `FirebaseTransport` (tamu: baris telemetri terbaru, ±60 s, tanpa kontrol), baca/tulis `pengaturan` & `prioritas`, `dengarKejadian` (200 terakhir), `catatPerintah`, `ringkasanHariIni` |
| `src/services/dataService.ts` | `mulaiData()` dipanggil `App.tsx` setelah login; `pasangTransport()` memilih DEMO / MQTT / Firebase; `SystemState.sumber`; `saveSettings` kini async + simpan ke Firebase |
| Halaman | Pengaturan: broker & prefix hanya-baca (dari `rahasia/mqtt`), isian angka menerima koma/titik, nilai diperiksa sebelum disimpan (float 12,5–15 V, proteksi 10,5–12,5 V dan < float − 0,5, kuras 0,05–5 A, tunggu 5–3600 s, tarif > 0, jam mulai < selesai). Beranda: label "taksiran". Riwayat: mode asli hanya log asli, grafik masih contoh |

Aturan yang dipakai:
- **Mode DEMO** = data tiruan, disimpan per browser (`localStorage` `lsh-demo`), **bukan** `pengaturan/mode_demo`
  (itu untuk firmware `DEMO 1`). Bawaan: mati (data asli). Waktu tunggu tiruan dibatasi maks 15 s.
- **Online** (MQTT) = browser tersambung + `online` = `"1"` + telemetri < 20 s. Tamu: baris riwayat < 150 s.
- **Taksiran**: `load_w` = jumlah rating kanal yang menyala; `pv_w` = `p + load_w` (bagian 9).
- **Energi dialihkan** = rating kanal yang menyala dalam mode AUTO × durasi. Hari ini = baris
  `telemetri/<tanggal WIB>` (60 s/baris) + tambahan realtime sejak halaman dibuka.
- "Keputusan berikutnya" (halaman Otomatis) ditaksir dari perubahan relai terakhir + `tunggu_detik`.
- Tamu: ESP32 menulis baris riwayat pertama 60 s setelah menyala, jadi layar tamu "Alat terputus" ±1 menit pertama.

### 7.4 Rincian Bagian 6B (grafik & jam)

| File | Isi |
|---|---|
| `src/services/jam.ts` | `sekarang()` = jam perangkat + `.info/serverTimeOffset`; `useJam()` satu detak per detik (selaras awal detik) untuk header & hitung mundur; `bagianWIB`, `awalHariWIB`, `jamDesimalWIB` |
| `src/services/riwayat.ts` | `useHariIni` (onValue `telemetri/<hari ini>`), `useRiwayat` (unduh per tanggal, hari lampau disimpan di memori, hari ini dimuat ulang tiap 60 s; kejadian per rentang), `kurvaHarian`, `susunRiwayat` |
| `EnergyChart` (Beranda) | Sumbu 00–24 WIB, rata-rata 15 menit, slot tanpa data kosong, garis "Sekarang", pita jendela dari Pengaturan, keterangan taksiran |
| `RiwayatData` | V & I rata-rata 5 menit (1 hari) / 30 menit (≤ 7 hari) / 2 jam; timeline kanal dipotong bila jeda > 3 menit; batang Wh per hari (≥ 7 hari); log kejadian rentang dari Firebase + "Alat online/offline" lokal |
| `Header` | Jam `HH:MM:SS WIB` + tanggal, "data X dtk lalu" |

- Semua format jam/tanggal (`fmtClock`, `fmtDate`, ...) memakai WIB, bukan zona waktu perangkat.
- Kejadian per rentang dipotong lewat kunci push-id (8 huruf awal = waktu dibuat), jadi **tidak perlu `.indexOn`**.
- Kuota: satu hari riwayat ±200 KB; rentang Kustom data asli dibatasi 31 hari.
- Mode DEMO tetap memakai `buildDayCurve()` / `buildHistory()` dengan label "data contoh".
- Riwayat 1 baris/menit merekam keadaan relai **saat baris ditulis**, jadi nyala < 1 menit (mis. pemanas yang
  nyala-mati tiap ±15 s di ESP32 palsu) bisa tidak tampil di timeline; tetap tercatat lengkap di log kejadian.
- **Zoom grafik Riwayat** (19 Okt 2026): seret di grafik V & I, atau tombol Fokus ke data / Perbesar / Perkecil /
  Tampilkan semua; timeline kanal ikut; data asli dihitung ulang lebih rapat (`sampelVI`, ±300 titik, slot ≥ 2 menit);
  sumbu menyesuaikan (5 menit–6 jam / 1 jam–10 hari). Zoom kembali ke semua saat rentang diganti.
- ESP32 palsu memakai jam simulasi (mulai 10.30, ×20), tapi riwayatnya disimpan dengan jam asli. Jadi bentuk
  "matahari" di grafik tidak cocok dengan jam asli saat menguji dengan ESP32 palsu. Itu wajar, lihat rencana simulator di bagian 9.

### 7.5 Rincian Bagian 8 (Vercel)

| Hal | Isi |
|---|---|
| Akun | Vercel paket Hobby milik Aisya (nama tampilan "Aisya's Projects"). **Jangan** pilih Pro / Pro Trial (berbayar) |
| Proyek | `lsh-a02`, impor dari GitHub `AisyaRahmaNH/dashboard-load-shifting` cabang `main`, preset Vite, `npm run build` → `dist` |
| Environment Variables | 5 `VITE_FB_*` (sama dengan `.env.local`, bagian 6.5). Diubah di Vercel → Settings → Environment Variables, lalu **Redeploy** |
| Firebase | `lsh-a02.vercel.app` ditambahkan di Authentication → Settings → Authorized domains |
| Lain | `pnpm-lock.yaml` dihapus (Vercel memakai npm). Judul tab & bahasa diatur di `.figma/make/site.json`; `robots.txt` melarang indeks mesin pencari |

Build gagal → situs tetap memakai versi terakhir yang berhasil. Cek log di Vercel → Deployments.

### 7.6 Persiapan expo (laptop)

- Checklist hari-H: `docs/checklist-expo.md` (internet lewat **hotspot HP** untuk laptop + ESP32 karena captive
  portal acara tidak bisa dipakai ESP32; urutan nyala; F11 + zoom 90%; urutan presentasi; tabel masalah).
- **Layar tetap menyala** (`src/services/layar.ts`, Screen Wake Lock API): sakelar di Pengaturan → "Layar Perangkat
  Ini", per browser (`localStorage` `lsh-layar-menyala`), boleh untuk semua peran. Kunci diminta ulang tiap tab
  terlihat lagi. Status tampil: Aktif / Menunggu / **Ditolak browser** (panel browser tertanam aplikasi Claude
  menolak; Chrome/Edge biasa mengizinkan tanpa pertanyaan). Diuji 19 Okt 2026: panel tertanam → ditolak;
  **Chrome laptop Aisya di lsh-a02.vercel.app → Aktif** ✅.

### 7.7 Simulator matahari, musim, awan (ESP32 palsu `SIMULASI=profil`, 19 Okt 2026)

| Bagian | Isi |
|---|---|
| `tools/profil-langit.mjs` | Muat `data/profil-langit-bulanan.csv` + `data/indeks-langit-15menit.csv`; daya panel = `PANEL_WP` × potensi bulan itu (W/kWp) × indeks langit hari itu, diinterpolasi antar-slot 15 menit; elevasi matahari rumus NOAA. Bulan tanpa profil lengkap (Sep) = rata-rata Agu & Okt; tanggal tanpa data = hari terdekat di bulan sama/terdekat; tahun di luar data = tanggal sama di tahun data |
| `tools/esp32-palsu.mjs` | **Bawaan sejak 4 Nov 2026: TIDAK menyimpan** (riwayat & kejadian Firebase serta CSV dimatikan; data hanya lewat MQTT ke dashboard, permintaan Aisya); `--simpan` = perilaku lama. `--uji --nyata` (4 Nov 2026): tanpa internet, ×1, 1 langkah tiap 2 detik sampai q/Ctrl+C; mode online kecepatan nyata = `PERCEPAT=1` + `JAM_SIMULASI=` kosong. `.env.esp32`: `SIMULASI=profil`, `TANGGAL_SIMULASI` (bawaan 2026-07-01), `JAM_SIMULASI` (bawaan 8,5), `PERCEPAT`, `PANEL_WP` (50). Riwayat tiap langkah & kejadian → `hasil-simulasi/riwayat-sim<tanggal>_<jam nyata>.csv` dan `kejadian-…csv` (di-gitignore); **Firebase telemetri/kejadian tidak ditulis** (pengaturan tetap dibaca). Topik `simulasi` tiap 5 s, dihapus saat keluar; ringkasan energi dicetak saat keluar. `--bandingkan` + `SIMULASI=profil` = 5 hari cuaca asli mulai `TANGGAL_SIMULASI` |
| Dashboard | `Header` → badge kuning "SIMULASI · ×20 / tanggal jam" (jam simulasi diteruskan sendiri di antara pesan), hilang bila pesan > 20 s. Hanya admin/anggota (MQTT); tamu (Firebase) tidak melihat badge |

Uji 19 Okt 2026: panel 50 Wp ±220 Wh/hari (cocok 4,3 kWh/kWp × 0,05); elevasi Juli maks ±59–60°, 19 Okt maks 88,1°
pukul 11.23 WIB (tengah hari matahari Yogyakarta ±11.22–11.52 WIB sepanjang tahun); badge tampil di dashboard.
`--bandingkan` cuaca asli 1–5 Jul 2026: terbuang 145 → lama 9 / muat 17 Wh/hari, dari aki 34,8 / 16,9 Wh, relai 21,2 / 15,6×.
Catatan: saat simulasi, grafik Beranda & Riwayat (Firebase) tidak berisi data simulasi; hasil lengkap ada di CSV.

### 7.8 Satu pilihan waktu: Langsung / Historis (20 Okt 2026)

Dulu ada dua "simulasi" yang tidak berhubungan: jam ESP32 palsu (badge ×20) dan replay "digital twin" di halaman
Otomatis (data contoh 6 Okt, kecepatan putar 4×). Sekarang satu pilihan waktu di header (`src/services/tampilan.ts`):

| Mode | Grafik (Beranda, Riwayat, replay Otomatis) | Kartu, kontrol, relai |
|---|---|---|
| **Langsung** (bawaan, juga setelah muat ulang) | Hari ini menurut **jam alat**: jam asli; jam simulasi bila ESP32 palsu simulasi (badge) | Kondisi alat sekarang |
| **Historis** + tanggal (≥ 1 Agu 2025) | Tanggal pilihan; spanduk biru "Mode historis…" + tombol Kembali ke Langsung | **Tetap** kondisi alat sekarang, kontrol tetap aktif (keputusan Aisya). Tidak ada yang dikirim ke alat |

- **Sumber per tanggal** (keputusan Aisya): riwayat alat (Firebase) bila ada; bila kosong dan (Historis, atau ESP32 palsu
  `SIMULASI=profil` sedang jalan), **simulasi purwarupa 50 Wp dari cuaca asli Dess** tanggal itu. Sumber selalu
  ditulis di keterangan grafik. Langsung tanpa simulasi tetap hanya riwayat alat. Jam yang belum terjadi dipotong.
- Simulasi Dess memakai **inti yang sama dengan ESP32 palsu**: `tools/profil-langit-inti.mjs` (murni, + tipe
  `.d.mts`); `tools/profil-langit.mjs` = pembungkus Node; `src/services/hariDess.ts` = pemuat di browser (CSV via
  `?raw`, dimuat saat dibutuhkan, chunk ±61 KB gzip). `simulasikanHari()` = fisika aki + CSTC aturan "lama", per menit,
  SoC awal 80 % pukul 00.00, tanpa angka acak, memakai pengaturan aktif (float, kuras, proteksi, tunggu, jendela, prioritas).
- Replay Otomatis: data contoh 6 Okt diganti cuaca asli Dess untuk tanggal tampilan (Unggah CSV tetap ada); diberi
  catatan "tidak terhubung ke alat"; "Kecepatan" → "Kecepatan putar" (bukan ×20 ESP32).
- **Percepatan hanya ada di ESP32 palsu.** ESP32 asli memakai jam NTP sungguhan.
- Diuji 20 Okt 2026 di panel browser: Langsung (20 Okt, riwayat alat), Historis 12 Jul 2026 (simulasi Dess, spanduk,
  replay & Riwayat ikut), Kembali ke Langsung; `--bandingkan` tetap sama; build lulus.

### 7.9 Sinkronisasi dengan dokumen kelompok (20 Okt 2026)

Dokumen yang disepakati (`docs/integrasi-sistem.pdf` Rev 1.0, `panjang-kabel.pdf` Rev 1.2, dudukan Rev 4.0, `maket/`)
dibandingkan dengan SPEC; koreksi Aisya: inverter **300 W**, relai **3 kanal** (IN4 tidak dipakai), daya AC dari
**PZEM-004T + CT** (PZEM-015 tetap layar DC), F4 2 A / F5 1 A. Yang dikerjakan:

| Bagian | Perubahan |
|---|---|
| SPEC | Bagian 3 (pin PCB final, PZEM-004T, fuse), 4 (**CSTC v2**), 5.1 (telemetri 2 s + kolom AC, topik `config`, toleransi `ts` detik & `online`/`offline`) |
| Dashboard | Terima `pv_w`/`load_w`/`ac_*` dari firmware (kartu Beban menulis "AC … W (PZEM-004T)"); kirim `config` retained saat admin Simpan pengaturan/prioritas; label "SCC PWM"; judul "Load Shifter PLTS 50 Wp"; teks langkah CSTC v2 di halaman Otomatis |
| Twin (Otomatis, Historis) | `runTwin` lama (bawaan Figma) dihapus; replay & grafik historis memakai `simulasikanDeret`/`langkahCstcV2` di `tools/profil-langit-inti.mjs` (juga untuk CSV unggahan) |
| ESP32 palsu | Telemetri tiap 2 s + PZEM-004T tiruan; dengar `config`; `ATURAN=v2` (bawaan) / `lama` (pembanding); "muat" dihapus; `KUNCI_DETIK` |
| `docs/kontrak-firmware.md` | Pin PCB final, PZEM-004T, catu & upload, boot relai, telemetri 2 s, `config` + NVS, tabel CSTC v2 |

Diuji 20 Okt 2026: `tsc` & build lulus; `--bandingkan` (5.1 di atas, bagian 4); replay Otomatis CSTC v2 di panel
browser (20 Okt 2025: terbuang 0,179 → 0,030 kWh). **Uji `config` ✅ (Aisya, 20 Okt 2026)** dengan ESP32 palsu: Simpan
pengaturan → `⟳ config MQTT`; ubah prioritas → terkirim; ESP32 palsu dijalankan ulang → config retained langsung
diterima. Catatan: tab dashboard yang dibuka sebelum deploy harus dimuat ulang (**Ctrl+Shift+R**) supaya memakai kode
terbaru. Belum diuji: firmware asli.

### 7.10 Jendela rata-rata setahun & kartu Pengukuran Listrik (20 Okt 2026)

- **Jendela 07.30–15.45** (bagian 8) dipasang sebagai bawaan di dashboard (`dataService.ts`), inti simulasi
  (`profil-langit-inti.mjs`), ESP32 palsu, `firebase/data-awal.template.json`, dan `docs/kontrak-firmware.md`.
  **Nilai di Firebase yang sedang dipakai tidak berubah sendiri**: admin perlu membuka Pengaturan → isi 07:30 dan
  15:45 → Simpan (sekaligus terkirim ke ESP32 lewat `config`).
- **Kartu Pengukuran Listrik** di Beranda (`src/components/PengukuranListrik.tsx`): kiri sisi DC aki (INA226: V, I, P;
  layar PZEM-015 disebut sebagai pembanding di alat), kanan sisi AC beban (PZEM-004T: V, arus = W ÷ (V × PF), W, kWh,
  PF). Tanpa `ac_*` → "—" + keterangan (inverter mati / firmware belum mengirim). Mode DEMO kini juga mengirim `ac_*`
  tiruan. Diuji: `tsc` & build lulus, tampilan DEMO di panel browser (1280 px).
- **Garis kursor grafik Produksi & Konsumsi** (`EnergyChart.tsx`): garis putus-putus mengikuti mouse/jari dengan label
  jam:menit WIB + "Di dalam/luar jendela"; menempel (oranye) ke batas jendela bila ≤ 5 px dan menulis "Mulai/Selesai
  jendela load shifting"; selama kursor di grafik, arsiran jendela dipertegas dan diberi label "mulai 07.30" /
  "selesai 15.45". Posisi diukur dari garis sumbu X (tepat sejajar arsiran). Tooltip nilai per 15 menit tetap ada.
  Diuji di panel browser 1280 px & 375 px: 06.00, 12.00, 21.15 tepat; batas menempel; label tidak keluar layar.

### 7.11 Kartu Cuaca Setahun di Riwayat Data (20 Okt 2026)

Unduhan NASA POWER per jam dari Aisya (1 Agu 2025 – 31 Agu 2026, LST; ALLSKY/CLRSKY, KT, T2M, PRECTOTCORR; disimpan di
`C:\capstone\data-dess\pembanding\nasa-power-jam-lengkap.csv`, luar repo) identik dengan unduhan lama untuk radiasi
(selisih 0). Radiasi CERES tersedia s.d. **30 Jul 2026**; MERRA-2 (suhu, hujan) s.d. 31 Agu 2026. `bandingkan_satelit.py`
kini menambah kolom hujan. Kartu baru `src/components/CuacaSetahun.tsx` (bawah Riwayat Data, statis dari CSV):
(1) kecerahan langit per bulan, indeks k Dess vs rasio cerah NASA (bulan dengan < 10 hari lengkap Dess tidak digambar);
(2) curah hujan per bulan; (3) sebaran harian k vs rasio NASA + garis y = x, **r = 0,82 dihitung langsung di browser**
(korelasi Pearson, 267 hari lengkap). Temuan: suhu siang tidak berpengaruh pada PV/GHI (r = 0,01) → tidak dipakai di
simulator; performance ratio rumah Dess ±0,88 kWh/kWp per kWh/m². Diuji: `tsc` & build lulus, tampilan 1280 px.

### 7.12 Penanda perubahan kanal (22 Okt 2026)

Temuan gladi ESP32 palsu: CH2 hanya menyala ±15 s (waktu tunggu uji) lalu dilepas karena kuras, sehingga perubahan tidak
terlihat di Beranda. Ditambahkan (berlaku di semua sumber data, termasuk DEMO):
- **Keterangan per kanal** di Kontrol Perangkat: `AUTO ON · 15:21:04 · SCC membatasi, aki penuh` (jenis · jam · alasan).
  Alasan disimpulkan dashboard saat status berubah (`jelaskan()` di `dataService.ts`): AUTO ON = SCC membatasi / ada
  surplus; AUTO OFF = di luar jendela (jam alat, bukan DEMO) / aki terkuras (dikunci 10 menit); proteksi; MANUAL = pengguna.
  Saat layar baru dibuka, keterangan diisi dari log kejadian Firebase (tanpa alasan).
- **Sorot ±5 detik** (bingkai biru + denyut, mati bila pengguna memilih kurangi animasi) pada kanal yang baru berubah.
- **Notifikasi pojok kanan atas** (sejak 30 Okt 2026; semula kanan bawah) (`src/components/Notifikasi.tsx`, semua halaman), maks 3, hilang sendiri ±6 detik:
  `CSTC: CH2 Pemanas Akuarium dinyalakan` + alasan. Notifikasi proteksi aki **dimatikan** sejak 30 Okt 2026 (7.24).
Diuji di halaman uji sementara dengan simulator DEMO: MANUAL ON, kembali ke AUTO, keputusan CSTC, proteksi aktif/selesai;
notifikasi hilang < 7 s; `tsc` & build lulus. Belum diuji dengan ESP32 palsu + login admin.

### 7.13 Kartu Kinerja Load Shifting di Beranda (22 Okt 2026)

Permintaan Aisya: rata-rata energi dialihkan & perpindahan relai **selama alat menyala saja**, untuk sesi ini dan sejak
pertama dipasang, untuk ditunjukkan saat expo. `src/services/kinerja.ts` + `src/components/KinerjaLoadShifting.tsx`:
- **Lama menyala** = jumlah baris riwayat Firebase × 60 s; **energi dialihkan** = rating kanal AUTO yang menyala ×
  lama (taksiran, sama dengan Riwayat Data); **perpindahan** = kejadian `AUTO ON`/`AUTO OFF` sumber Otomatis.
- Rata-rata **dibagi lama menyala saja** (Wh/jam, kali/jam), plus Wh per hari menyala (sejak pertama).
- **Sesi** = blok riwayat hari ini tanpa jeda > 3 menit ("Sesi ini" bila baris terakhir ≤ 3 menit lalu).
- **Alat asli vs uji ESP32 palsu** dipisah (tombol di kartu): ESP32 palsu kini menulis `palsu: true` di baris riwayat,
  kejadian, dan telemetri MQTT; semua data sebelum `AWAL_TANDA_PALSU` = **2026-10-23** dianggap palsu (belum ada firmware).
- Ringkasan hari yang sudah lewat disimpan di localStorage browser (`lsh-kinerja-1/…`), hari ini dimuat ulang tiap 60 s.
- Tidak tercatat: mode DEMO dan ESP32 palsu `SIMULASI=profil` (tidak menulis Firebase).
Diuji: perhitungan dengan data buatan (asli 600 s/2,5 Wh/2 kali, palsu terpisah, MANUAL tidak dihitung, potong sesi
setelah jeda), tampilan contoh 1280 px & 375 px; `tsc` & build lulus. Belum diuji dengan data Firebase asli (butuh login).

### 7.14 Grafik riwayat hanya data alat asli (28 Okt 2026)

Permintaan Aisya: setelah ESP32 asli tersambung, grafik histori hanya menampilkan data asli. Dikerjakan **tanpa menghapus
data** (`src/services/dataUji.ts`):
- Pilihan per browser **Pengaturan → Layar Perangkat Ini → "Tampilkan data uji & simulasi"**, bawaan **mati**
  (localStorage `lsh-tampilkan-uji`). Mati: grafik Beranda & Riwayat Data, log kejadian Riwayat, dan ringkasan
  hari ini **membuang baris/kejadian ESP32 palsu** (`palsu: true` atau tanggal < `AWAL_TANDA_PALSU` 2026-10-23), dan
  **hari tanpa data alat tidak diisi simulasi Dess** (dibiarkan kosong + keterangan). Nyala: perilaku lama (7.8).
- Replay di halaman Otomatis dan kartu Cuaca Setahun tetap simulasi/olahan Dess (memang bukan riwayat alat).
  Kartu Kinerja tetap memisahkan alat asli vs uji lewat tombolnya sendiri (7.13).
- Cache ringkasan Kinerja di browser dibuang otomatis bila tanggal riwayat pertama di Firebase berubah (dicek sekali
  per pemuatan halaman), sehingga penghapusan riwayat di Firebase tidak meninggalkan angka lama.
- **Membersihkan Firebase (opsional, dikerjakan Aisya sendiri, permanen):** tepat sebelum ESP32 asli pertama kali
  menyala → Firebase Console → Realtime Database → `rumah/rumah1` → ⋮ **Export JSON** (cadangan) → hapus **hanya**
  `telemetri` dan `kejadian`. **Jangan** hapus `pengaturan`, `rahasia`, `anggota`, `nama`, `pengguna`.
Diuji: aturan `dataPalsu`/`kejadianKeLog`/`jenisData` di browser (bertanda, lama tanpa tanda, asli baru, batas tanggal),
bawaan mati, halaman dimuat tanpa galat; `tsc` & build lulus. Belum diuji dengan login & data Firebase asli.

### 7.15 Mode terang/gelap & replay bergaya dashboard kelompok (28 Okt 2026)

Permintaan kelompok (contoh: 3 file HTML `dashboard_plts_*.html` di laptop Aisya, tidak masuk repo): dashboard bisa
**terang & gelap**, dan grafik **berjalan & bisa dipercepat**, **tanpa prediksi beban** (tim tidak memakai forecasting).
- **Mode gelap:** `src/services/tema.ts` (kelas `gelap` di `<html>`, pilihan per browser `lsh-tema`, tanpa pilihan
  mengikuti sistem) + skrip kecil di `index.html` (tidak berkedip terang) + aturan di akhir `src/index.css` yang
  memetakan ulang warna netral (slate, putih, canvas, teks gelap, garis SVG Recharts). Tombol di header (`TombolTema`).
- **Replay Otomatis** dipindah ke `src/components/ReplaySimulator.tsx`: jam simulasi besar, jalur waktu yang bisa
  **digeser saat dijeda** (titik oranye, juga panah kiri/kanan), Putar/Jeda, Ulang, kecepatan **1×/2×/4×/8×/16×**
  (1× = langkah 10 menit tiap 4 detik, sama dengan contoh kelompok). Grafik daya (panel & beban CSTC) **tanpa sumbu
  ganda**; SoC di grafik kecil terpisah; garis "sekarang" + titik berjalan di grafik dan jalur CH1–CH3; angka waktu,
  panel, beban, surplus/defisit, SoC.
- **Tidak diambil dari contoh:** prediksi beban (MA + AR), prediksi SoC (ARIMA), PV "forecast", 4 relai/beban rumah
  (350–1.500 W, "ATLSC"), broker publik HiveMQ, dan **replay yang mengirim perintah ON/OFF ke relai fisik** (bertentangan
  dengan keputusan simulasi tidak menyentuh relai). Daya panel tetap dari cuaca terukur Dess, keputusan oleh CSTC v2.
Diuji di halaman uji sementara (data DEMO): terang & gelap di Beranda, Otomatis, login; replay 16× 4 detik → 05.00 ke
07.36; geser ke tengah → 11.58; 375 px tanpa gulir samping; `tsc` & build lulus.
**Revisi 28 Okt 2026 (permintaan Aisya, mengikuti contoh kelompok):** replay kini **satu hari penuh 00.00–24.00**
(`twinDess` 00.00–23.50, sumbu tiap 3 jam), **langsung berjalan** saat halaman dibuka, **berulang** setiap hari selesai
("siklus ke-N"), kecepatan bawaan **1×**; maju menurut waktu nyata yang berlalu (`performance.now`), bukan jumlah ketukan,
sehingga 16× tetap tepat saat browser sibuk. Diuji: 15 s di 16× = 10 jam simulasi; setelah ±36 s kembali ke 00.00 siklus ke-2.
Catatan: laporan "relai bergantian & Mode Otomatis tidak bisa ditekan" kemungkinan berasal dari halaman uji sementara
(mode DEMO tanpa login) yang terbuka di panel browser, bukan dari fitur ini.

### 7.16 Mode Langsung | Request (28 Okt 2026)

Permintaan Aisya/kelompok: dua mode tampilan, **Langsung** (data alat sekarang) dan **Request** (bisa dipercepat 1×–16×),
dengan mode AUTO/MANUAL alat tetap bisa dipakai. Jawaban Aisya: 1× = **langkah 5 menit** (seperti data inverter asli)
diputar cepat (satu langkah tiap 4 detik → 1 hari ±19 menit; 16× → ±72 detik); melewati tengah malam **lanjut ke hari
berikutnya**; **seluruh dashboard** ikut simulasi.
- `src/services/replay.ts`: satu mesin replay global. Mulai tanggal pilihan pukul 06.00, SoC awal 80 %, hari berikutnya
  memakai SoC akhir hari sebelumnya; `simulasikanHari` (CSTC v2, parameter Pengaturan aktif) diambil tiap 5 menit;
  maju menurut waktu nyata (`performance.now`), layar diperbarui ±4×/detik; hari berikutnya dihitung lebih awal.
- Header: tombol **Langsung | Request** (menggantikan Historis). ⚠️ Sejak 3 Nov 2026 tombol Request di header diganti
  **History** (7.26); Request hanya dari tombol Simulator di halaman Otomatis. `src/components/ReplayBar.tsx`: tanggal panjang + jam
  simulasi + "hari ke-N", jalur 00.00–24.00 (geser saat jeda), Putar/Jeda, Ulang, 1×–16×, **Tanggal mulai**, Kembali ke
  Langsung.
- Saat Request, `App.tsx` memberi halaman `sysReplay(sys)`: kartu Beranda, alur energi (berlabel "Simulasi"), pengukuran
  listrik (AC tiruan dari beban), ringkasan hari ini, lampu Status Logika, grafik Produksi & Konsumsi (baris replay), dan
  Simulator Otomatis (`ReplaySimulator.tsx`, kini mengikuti mesin ini) memakai simulasi. **Kontrol Perangkat (Beranda,
  label ALAT ASLI), halaman Kontrol Manual, Riwayat Data, Pengaturan, header Online/Offline tetap alat asli.** Replay
  tidak mengirim apa pun ke MQTT/relai. Unggah CSV di Simulator dihapus.
Diuji di halaman uji (DEMO): Request dari header & tombol Simulator; 16× 10 s → 06.05 ke 09.25; 23.55 → Kamis 29 Okt
01.16 "hari ke-2"; Kontrol Perangkat berlabel ALAT ASLI; `tsc` & build lulus. Belum diuji sambil login.

### 7.17 Favicon logo A-02 (29 Okt 2026)

Logo pilihan **chip ESP32** (`docs/logo/pilihan-2-esp32*.svg`) dipakai sebagai favicon lsh-a02.vercel.app, mengikuti mode:
`public/favicon-terang.svg` (logo navy, latar transparan) dan `public/favicon-gelap.svg` (kotak navy membulat, logo putih),
keduanya persegi (logo di tengah). `index.html` memasang `<link id="favicon">` + pilihan awal sebelum halaman digambar;
`src/services/tema.ts` mengganti `href` saat tombol tema ditekan. `public/apple-touch-icon.png` (180×180, versi gelap)
untuk ikon layar utama iPhone/iPad. Diuji: berganti terang ↔ gelap, ketiga berkas 200 OK, ikut ke `dist/` saat build.
Logo yang sama (`favicon-gelap.svg`) menggantikan ikon matahari di **sidebar** dan **halaman login** (latar navy di kedua mode).

### 7.18 Uji alat: kanal relai tertukar & peringatan pemanas (29 Okt 2026)

Laporan uji firmware asli (logika berbasis tegangan dari tim): menyalakan beban 1 → relai **CH4** menyala, beban 2 → CH3,
beban 3 → CH2. **Penyebab di firmware, bukan dashboard:** dashboard hanya mengirim `cmd/ch1..ch3` (nama kanal); pin
ditentukan `RELAY_PINS` di firmware (`{26, 25, 33}` sesuai PCB Rev 1.0), sedangkan urutan IN di modul yang terpasang
terbalik. **Perbaikan firmware:** `RELAY_PINS = {32, 33, 25}` (CH1 pompa, CH2 pemanas, CH3 LED), `RELAY_IN4_PIN = 26`
(CH4 tidak dipakai, dijaga OFF). Mode AUTO memakai larik yang sama, jadi ikut benar (tidak ada perubahan telemetri).
GPIO 32 → CH1 disimpulkan dari tiga pengamatan lain; **perlu dikonfirmasi** dengan MANUAL ON tiap kanal.
Dashboard: dialog konfirmasi "Nyalakan pemanas akuarium?" saat MANUAL ON CH2 **dihapus** (permintaan tim; mengganggu).
Catatan untuk tim (belum diubah): firmware ini memakai logika tegangan (penuh ≥ floatV − 0,1 V selama waitSec; lepas bila
< 12,7 V selama 6 s; jeda 10 menit), **bukan CSTC v2** (SPEC 4: limit = V & |I| ≤ 0,15 A, kuras = I < −0,5 A, proteksi
≤ 11,9 V termasuk MANUAL, jendela jam); `proteksi` selalu false dan kanal MANUAL tidak pernah dilepas saat aki rendah.
Firebase dilewati selama `FB_API_KEY`/`FB_DATABASE_URL` kosong (Riwayat & Kinerja tidak terisi).

### 7.19 Daya beban dari PZEM-004T (29 Okt 2026)

Permintaan Aisya: semua angka beban di Alur Energi dan Kontrol Perangkat diambil dari PZEM. `dayaBeban(t, s)` di
`dataService.ts`: **total = `ac_w` PZEM-004T**; per kanal: kanal mati 0 W, satu kanal menyala = total PZEM (tepat),
lebih dari satu = total dibagi menurut rating (PZEM hanya satu CT sebelum percabangan relai, SPEC 3) dan diberi tanda
"≈ PZEM" / "dibagi menurut rating". Tanpa `ac_w` (firmware belum mengirim / PZEM tidak terbaca) → kembali ke rating dengan
label "taksiran rating". Dipakai di: Alur Energi (Beban Rumah + garis ke beban), Kontrol Perangkat Beranda, kartu
"Beban Saat Ini" (nilai = PZEM; keterangan "dari aki ≈ `load_w`"), halaman Kontrol Manual ("Daya terukur (PZEM)" +
nominal). Diuji: 23,4 W satu kanal → 23,4; 33,6 W pompa+LED → 24 + 9,6; tanpa PZEM → rating; DEMO: kartu, PZEM, Beban
Rumah sama 34,0 W; `tsc` & build lulus.

### 7.20 Firmware tim masuk repo (29 Okt 2026)

Kode firmware logika tegangan dari tim disimpan di `firmware/lsh_a02/lsh_a02.ino` (Arduino IDE). Bagian akun diganti
`#include "rahasia.h"`; password Wi-Fi/MQTT/Firebase hanya di `firmware/lsh_a02/rahasia.h` di laptop Aisya
(`.gitignore: firmware/**/rahasia.h`, sudah dicek tidak terlacak Git). Pin relai memakai perbaikan 7.18
(`{32, 33, 25}`, CH4 = GPIO 26); sisa kode sama persis dengan kiriman tim. `FB_API_KEY`/`FB_DATABASE_URL` masih kosong.

### 7.21 Kartu Kinerja hanya alat asli (29 Okt 2026)

Permintaan Aisya: pilihan "Uji ESP32 palsu" di kartu Kinerja Load Shifting dihapus. Kartu kini selalu menampilkan **data
alat asli** (label ALAT ASLI); "Sesi ini" juga hanya dari baris & kejadian alat asli (`kinerja.ts`, filter `jenisData`).
Data uji tetap tersimpan di Firebase dan tetap bisa dilihat di grafik lewat Pengaturan → Tampilkan data uji (7.14).

### 7.22 Kontras & font, beban tanpa PZEM (29 Okt 2026)

- **Kontras & font** (permintaan Aisya): lihat 6.2. Diukur: abu muda 2,56 → 5,44:1, hijau 2,28 → 5,02:1, tombol berteks
  putih ≥ 4,6:1, mode gelap 6,4–10,6:1; layar 1366×768 tanpa gulir samping.
- **Uji ESP32 asli 29 Okt:** dashboard sudah realtime dari ESP32 (data 1 detik lalu), tetapi telemetri **tanpa `ac_*`**
  (firmware hanya mengirimnya bila PZEM terbaca, `acValid`). Arus aki hanya −0,6 A (±7 W) walau 3 beban MANUAL ON (60 W
  rating) → kemungkinan **inverter mati/beban tidak mendapat AC**, sehingga PZEM-004T (diberi daya dari sisi AC) tidak menjawab.
  Cek: inverter menyala, L–N ke terminal tegangan PZEM, CT di kabel L, TX PZEM → GPIO 16, RX ← GPIO 17, VCC (PZEM v3 sering
  butuh 5 V, SPEC 3: opsi 5 V dari H1 + pembagi di TX). Firmware hanya mencetak galat PZEM setelah pernah valid.
- **Dashboard tidak lagi menampilkan angka rating** saat PZEM tidak terbaca: Beban Saat Ini, Beban Rumah, Kontrol Perangkat,
  Kontrol Manual menulis "—" + "PZEM-004T belum terbaca" (`teksDaya`); kanal mati tetap 0 W.

### 7.23 Notifikasi di atas, grafik realtime ESP32, Kontrol Perangkat dihapus (30 Okt 2026)

Permintaan Aisya:
- **Notifikasi peralihan beban** pindah ke **pojok kanan atas** (`fixed top-4 right-4`), tidak lagi di bawah layar.
- **Grafik realtime** di kartu Produksi & Konsumsi Energi (Beranda), tab bawaan **Realtime (30 menit)**; tab **Hari ini
  (24 jam)** tetap ada. Tab realtime hanya muncul di mode Langsung (bukan Request/tanggal lampau). Sumber: setiap pesan
  `telemetri` MQTT (±2 detik) disimpan di memori browser ±2 jam (`ambilTitikLangsung()` di `dataService.ts`, dikosongkan saat
  ganti sumber data). Produksi = `pv_w`, konsumsi = `ac_w` PZEM-004T; **tanpa taksiran rating**: bila `ac_w` tidak ada,
  titik kosong dan grafik menulis "PZEM-004T belum terbaca". Rentang mengikuti lama data (min 2 menit, maks 30 menit),
  data hanya sejak halaman dibuka (tidak dari Firebase).
- **Kontrol Perangkat dihapus dari Beranda**; nyala/mati beban hanya di **Kontrol Manual**. `DeviceControl.tsx` dihapus;
  grafik kini selebar penuh (tinggi tetap `h-72`).
- Diuji: `tsc` & build lulus; halaman uji DEMO 1366×768: 2 garis tergambar, notifikasi muncul 15 px dari atas.
  Belum diuji dengan ESP32 asli (garis baru muncul bila PZEM terbaca, lihat 7.22).

### 7.24 Notifikasi proteksi aki dimatikan (30 Okt 2026)

Permintaan Aisya. Saat proteksi aki aktif atau selesai, dashboard **tidak memunculkan notifikasi apa pun** (tidak ada
"Proteksi aki aktif/selesai", juga tidak ada notifikasi kanal yang dimatikan/dipulihkan oleh proteksi). Notifikasi CSTC dan
pengguna tetap. Peringatan lain tetap tampil: banner/teks "Beban diputus oleh proteksi aki" di Beranda, log kejadian
Riwayat Data. Diuji di halaman uji DEMO (skenario proteksi): proteksi aktif, tidak ada notifikasi; `tsc` & build lulus.

### 7.25 Menu Simulasi Beban Rumah: demo proteksi beban lebih (3 Nov 2026)

Masukan dosen: demo sistem proteksi, beban besar ditambahkan → beban lain otomatis terputus, dalam skala rumah.
- **Skala 1 : 99** (4.950 Wp ÷ 50 Wp), dipakai untuk daya & energi. Rumah percontohan (asumsi, bukan data ukur):
  konsumsi ±15 kWh/hari (rata-rata 0,63 kW → 6,3 W purwarupa). Aki 12 V 27 Ah = 324 Wh ≙ ±32 kWh rumah (±16 kWh terpakai,
  aki timbal ±50%), lebih besar dari baterai rumah biasa (5–10 kWh). Relai CH1/CH2/CH3 25/25/10 W ≙ 2,5/2,5/1 kW.
- **Profil beban harian menurut jam** (permintaan Aisya, 3 Nov 2026): bentuk kurva dari grafik beban sistem 2014 kiriman
  Aisya (MW, skala jaringan; Hari kerja 21 Okt, Tahun Baru, HUT RI 17 Ags, Idul Fitri 28 Jul, Idul Adha 5 Okt; kurva Natal
  dihapus 3 Nov 2026 karena pemilik rumah belum tentu merayakan),
  dibaca per jam xx.30 (±200 MW) → `PROFIL` di `simulasiBeban.ts`. Beban profil = konsumsi rumah (bawaan 15 kWh/hari,
  slider 5–60) ÷ 24 × (kurva jam itu ÷ rata-rata kurva). Jam simulasi: slider 00.00–23.30 atau Putar (30 menit tiap 2 s).
  Hari kerja 15 kWh: 0,55 kW pukul 03.30 (5,5 W) s.d. 0,71 kW pukul 18.30 (7,2 W). **Kurva sistem datar** (puncak ±14% di
  atas rata-rata), jadi profil hanya menggeser total beberapa watt; demo memutus relai paling jelas dengan jam puncak +
  beban tambahan. ⚠️ Sumber asli grafik perlu dicantumkan Aisya di laporan.
- **Beban tambahan (alat besar)**, angka saja: rice cooker 400 W, mesin cuci 500, AC 1 PK 800, setrika 1.000, microwave
  1.200, pemanas air 2.500 W (÷ 99) + beban lain bebas; skenario cepat Masak / AC + setrika / Beban besar. Kulkas & TV
  tidak ada di daftar karena sudah termasuk profil.
- **Aturan proteksi** (`src/services/simulasiBeban.ts`): total = beban relai (PZEM `ac_w`, atau rating bila PZEM belum
  terbaca) + profil + beban tambahan. Total > batas selama 2 s → kanal **prioritas terendah** yang menyala MANUAL OFF; jeda 4 s
  antar-perintah. Pulih: kanal yang diputus, prioritas tertinggi yang muat, dinyalakan lagi bila total + rating ≤ 90% batas
  selama 10 s. **Batas bawaan 5,5 kW (55,6 W)**, slider 2–8 kW langkah 100 W: 5 kW (50,5 W) terlalu mepet CH1+CH2 = 50 W.
- **Mulai simulasi** = semua kanal MANUAL (CSTC dijeda); **Selesai** = semua kanal AUTO. Saklar relai di menu ini aktif
  selama simulasi. Banner kuning di halaman lain saat simulasi aktif; menutup tab meminta konfirmasi; keluar akun
  menghentikan simulasi. Notifikasi `Simulasi: CH3 Lampu LED MANUAL OFF` + alasan. Hanya admin/anggota.
- Firebase `kejadian` mencatat perintahnya sebagai `Pengguna` (aturan database hanya menerima Otomatis/Pengguna).
- Keterbatasan: proteksi hanya berjalan selama dashboard admin terbuka. Proteksi yang tetap bekerja tanpa dashboard
  perlu di firmware (tahap lanjut: dashboard kirim beban virtual lewat MQTT, ESP32 yang memutus).
- Diuji di halaman uji DEMO: 3 kanal ON (59,6 W) → CH3 diputus; + AC → CH2 diputus; AC mati → CH3 pulih; Selesai →
  AUTO; profil Hari kerja + CH1+CH2: pukul 03.30 54,1 W aman, pukul 18.30 56,5 W → CH2 diputus; 375 px tanpa gulir
  samping; `tsc` & build lulus. Belum diuji dengan ESP32 asli dan sambil login.

### 7.26 Header: Request diganti History (3 Nov 2026)

Permintaan Aisya: karena sudah ada menu Simulasi Beban, tombol **Request** di header tidak perlu; diganti **History**.
- Header **Langsung | History**. History = mode historis lama (`tampilan.ts`, SPEC 7.8): grafik menampilkan riwayat
  Firebase tanggal pilihan (bawaan **kemarin**); kartu, kontrol, dan relai tetap kondisi alat sekarang.
- Bilah biru di bawah header: pemilih tanggal (`input date`, maks hari ini) + tombol hari sebelumnya/berikutnya + Kembali
  ke Langsung. Tab Realtime grafik Beranda disembunyikan di History.
- Replay **Request** (7.16) tidak dihapus: masih bisa dimulai dari Simulator digital twin di halaman Otomatis; bilah
  Request punya tombol Kembali ke Langsung.
- Diuji di halaman uji DEMO: tombol History aktif, judul grafik 2 Nov 2026, tab Realtime hilang. Grafik riwayat belum
  diuji sambil login (halaman uji tanpa Firebase); jalur baca riwayat sama dengan yang diuji Aisya di 6B.

### 7.27 SoC/SoH aki dan demo charging expo (3 Nov 2026)

Masukan pembimbing: (1) tampilkan SoC/SoH yang akurat dari alat asli; (2) tunjukkan proses charging saat expo (aki diisi
charger, bukan matahari, karena stan di dalam gedung).
- **Firmware** (`firmware/lsh_a02/lsh_a02.ino`, belum dikompilasi/di-upload, perlu tim): SoC **coulomb counting** dari
  arus INA226 tiap 2 s (Ah masuk × 0,9, Ah keluar penuh) terhadap `kapasitasAh` (bawaan 27, dari `config`, NVS).
  Kalibrasi 100%: V ≥ float − 0,1 dan |I| < 0,3 A selama 5 menit. Nilai awal tanpa NVS = taksiran tegangan
  (`soc_kal` false). NVS ditulis tiap 10 menit & saat penuh. Telemetri: `soc`, `soc_kal`, `ah_keluar`; riwayat Firebase:
  `soc`. Serial mencetak `SoC xx%`.
- **ESP32 palsu**: kirim `soc` (dari model aki), `soc_kal: true`, `ah_keluar`; riwayat `soc`.
- **Dashboard**: kartu **Baterai (SoC)** di Beranda = SoC % (sumber: "coulomb counting ESP32" / "belum kalibrasi
  penuh" / "perkiraan dari tegangan" bila firmware lama) + tegangan + SoH. **Pengaturan → Aki & Pengisian**: kapasitas
  aki terukur (Ah, ikut `config` ke ESP32), SoH = kapasitas ÷ 27 Ah, langkah uji kapasitas + `ah_keluar` langsung,
  **hambatan dalam** (median −ΔV/ΔI saat relai berpindah, |ΔI| ≥ 0,5 A, ≤ 6 s; selama halaman terbuka), dan **Sumber
  pengisian: Panel surya / Charger aki**. Charger → kartu "Charger Aki" & simpul alur energi "Charger Aki".
- **Kartu Pengisian Aki** (Beranda, `src/components/PengisianAki.tsx`): tahap *Mengisi (bulk) → Absorpsi → Penuh
  (float)*, atau *Mengosongkan/Diam* (dari V & I: I > 0,3 A mengisi; V ≥ float − 0,1 → absorpsi/penuh), arus & daya aki,
  SoC, sesi pengisian (Ah & Wh masuk sejak arus > 0,3 A, selesai bila tidak mengisi > 60 s; SoC awal → sekarang), grafik
  tegangan (kiri) & arus (kanan) sampai 30 menit.
- **Rules Firebase** (`firebase/database.rules.json`) menerima `kapasitas_ah` & `sumber_isi`. ⚠️ **Aisya perlu menempel
  ulang Rules ke Firebase Console** (Realtime Database → Rules → Publish). Sebelum itu, kedua nilai ditolak; pengaturan
  lain tetap tersimpan (disimpan terpisah) dan muncul pesan.
- **Samakan dengan layar PZEM-015** (permintaan Aisya, 3 Nov 2026; foto layar: 13,1 V, 524 mA, 6,86 W, 4,71 Ah,
  EXT RESISTANCE 25,0 Ω, SoC 79%, 005:43). Pengaturan → Aki & Pengisian: tabel pembanding layar PZEM-015 vs INA226
  sekarang (V, arus mA/A + arah, W, Ah, SoC, EXT RESISTANCE) + isian **SoC di layar PZEM-015** + tombol **Samakan SoC**
  → MQTT `cmd/soc` → ESP32 melanjutkan coulomb counting dari angka itu (tetap disetel 100% saat penuh). Catatan:
  EXT RESISTANCE = V ÷ I beban (13,1 ÷ 0,524 = 25 Ω), **bukan** hambatan dalam aki; CAPACITY = Ah terhitung sejak meter
  direset (RUNNING TIME), bisa beda dengan `ah_keluar`; PZEM-015 tidak memberi tanda +/− arus. Layar PZEM-015 tetap tidak
  dibaca ESP32 (tidak ada jalur data). Diuji DEMO: 86% → 79% setelah Samakan.
- Diuji: halaman uji DEMO (kartu SoC 86% "coulomb counting", Pengisian Aki tahap Mengisi + grafik V/I, Pengaturan
  Aki & Pengisian), `esp32-palsu --uji` jalan, `tsc` & build lulus. **Belum diuji**: firmware di alat, label Charger Aki
  sambil login, Rules baru.

### 7.28 Alur Energi tanpa angka panel "gaib" (3 Nov 2026)

Pertanyaan Aisya: "panel dibaca dari mana?" Jawab: **tidak diukur**. Tidak ada sensor di sisi panel/masukan SCC; `pv_w` =
taksiran `p + load_w + P_idle` (firmware) atau `p + beban rating` (dashboard), dan "SCC PWM" = `pv_w × 0,97`. Atas
permintaan Aisya angka itu dihapus dari **Alur Energi**: simpul sumber jadi **Panel + SCC** (atau **Charger Aki**) tanpa
watt, dengan status dari INA226 (MENGISI bila I > 0,08 A, MEMBATASI (aki penuh) bila `limit`, selain itu TIDAK MENGISI);
garis "Mengisi Baterai" ke aki, garis "Baterai Menyuplai" ke beban saat arus aki negatif. Baterai (INA226) dan beban
(PZEM-004T) tetap angka terukur. **Lanjutan (Aisya: "hapus semua")**: kartu **Panel Surya/Charger Aki** di Beranda
dihapus (kartu atas tinggal 3: Baterai (SoC), Arus Aki, Beban); grafik Beranda jadi **"Daya Aki & Konsumsi"**: garis
Produksi (`pv_w`) diganti **daya aki = v × i INA226** (+ mengisi, − menyuplai, garis nol; realtime & 24 jam; riwayat =
rata-rata v × i per 15 menit; DEMO `DAY_CURVE.aki`); Simulasi Beban menulis "Daya aki sekarang" bukan "Panel sekarang".
`pv_w` tetap dikirim firmware/ESP32 palsu (kontrak 5.1) tetapi tidak ditampilkan. Yang masih memakai daya panel: hanya
Simulator digital twin (Otomatis, mode Request) karena itu simulasi cuaca Dess berlabel SIMULASI. Diuji DEMO, `tsc` &
build lulus.

### 7.29 Rencana sensor daya sumber + maket 3D Rev 4.1 (3 Nov 2026)

> ⚠️ **Keputusan kelompok (3 Nov 2026): INA226 #2 + shunt #2 TIDAK dipakai.** Daya panel/charger tidak diukur; dashboard
> tetap tanpa angka sumber (7.28). Kode firmware/dashboard INA226 #2 bersifat opsional (tanpa sensor → tidak tampil,
> CSTC tetap jalan). Dokumen di bawah, `docs/panduan-sensor-sumber.md`, dan dua file 3D sensor jadi **arsip**.
> Charger expo tetap dipakai sesuai strategi A (bagian 8): + ke BUS +, − ke BUS −, arus terbaca INA226 #1.

Pertanyaan Aisya: bisakah membaca watt panel → SCC, sensor apa dan di mana, tambahkan ke 3D + langkahnya.
- **Rekomendasi: 1 sensor** = INA226 #2 (alamat **0x41**: A0 → VS) + **shunt #2 10 A/75 mV** di kabel **+** antara
  SCC BAT+ dan F2 (sisi tinggi; R100 modul dilepas; VBS → IN−; I²C paralel INA226 #1 di H5, 3,3 V). Alasan: SCC PWM →
  arus keluar ≈ arus panel; aman (±13 V, negatif bersama); ikut mengukur **charger expo** (+ lewat fuse inline 5 A ke
  baut masuk shunt #2, − ke BUS−). Sensor di kabel panel (opsi B) tidak dipilih: tegangan PWM berdenyut, SCC bisa memutus
  sisi negatif, dan 0 W saat expo.
- **Maket 3D baru** `docs/maket/maket-load-shifter-rev4-1-sensor.html` (salinan Rev 4.0, yang asli tidak diubah):
  shunt #2 (label 17) di bawah terminal BAT SCC, INA226 #2 (label 16) di kanan INA226 #1, kabel sense dipilin + I²C,
  tombol **Charger expo** (charger di lantai, label 18, kabel ke grommet DC, fuse inline, aliran energi, simulasi sumber
  36 W), info komponen, inverter dikoreksi **300 W**. `.glb` **tidak** diperbarui (tidak ada pengekspor di halaman).
- **Panduan** `docs/panduan-sensor-sumber.md`: daftar belanja, urutan matikan (F1 → F2 → F3 → F4) & nyalakan
  (F3 → F2 → F4 → F1), pasang shunt/sense/I²C/charger, uji (A = mV ÷ 7,5; I²C 0x40 & 0x41), masalah umum.
- **Firmware siap (Aisya: "Ya, siapkan", 3 Nov 2026)**, belum dikompilasi/di-upload: `INA226_WE inaSumber(0x41)`,
  `R_SHUNT2_OHM` 0,0075, rata-rata 512 × 1,1 ms (±1 s, karena SCC PWM), **opsional** (tidak ada → coba ulang tiap 30 s,
  CSTC tetap jalan), arus < 0,02 A = 0. Telemetri `pv_v`, `pv_i`, `pv_w`, `pv_ukur:true`; riwayat Firebase `pv_w`
  (rata-rata) + `pv_ukur`; Serial "Sumber x V x A x W". Tanpa sensor: `pv_w` taksiran lama tanpa `pv_ukur`.
- **ESP32 palsu & DEMO** mengirim sumber tiruan `pv_v`, `pv_i`, `pv_ukur:true` (riwayat palsu juga).
- **Dashboard** (`sumberTerukur(t)` = `pv_w` hanya bila `pv_ukur`): kartu **Panel Surya/Charger Aki** muncul lagi
  ("terukur INA226 #2 · V × A", grid 4 kartu) hanya bila terukur, selain itu tetap 3 kartu; simpul Panel + SCC di Alur
  Energi menampilkan watt bila terukur; grafik Beranda: garis **Sumber (INA226 #2)** oranye di Realtime & 24 jam (24 jam
  = rata-rata hanya baris `pv_ukur`); riwayat Firebase meneruskan `pv_w` hanya bila `pv_ukur`. Diuji DEMO: 4 kartu
  (Panel Surya 44,1 W, 13,25 V × 3,33 A), Alur Energi 44 W, 3 garis realtime, 3 area 24 jam; `tsc` & build lulus.
- **Panduan wiring 3D langkah demi langkah** (Aisya: "buatkan seperti ini" dengan contoh `papan-uji-3d-offline.html`
  kelompok, 15 langkah): `docs/maket/papan-uji-sensor-sumber-3d.html`, papan uji yang sama, **8 langkah**: 1 siapkan
  INA226 #2 (R100, A0 → VS), 2 matikan (urutan cabut fuse), 3 W8a1/W8a2 SCC BAT+ → shunt #2 → F2 (W8a lama dilepas),
  4 W21 sense dipilin + W22 VBS → IN−, 5 W23 I²C paralel, 6 W24 charger expo (F6 inline 5 A, + ke baut kanan shunt #2,
  − ke BUS − ATAS j3), 7 pasang fuse (F3 → F2 → F4/F5 → F1 → F6), 8 uji (mV ÷ 7,5, Serial 0x41, dashboard). Kabel papan
  uji lama tampil samar, kabel baru terang; mode Bertahap/Langkah ini/Semua. Diuji: tanpa galat konsol, langkah 3–6 dicek.
- **Belum**: pembelian & pemasangan (tim hardware), kompilasi/upload firmware & uji di alat (I²C 0x40 + 0x41).
  Diuji maket: terbuka tanpa galat konsol, tampilan isi box & charger dicek di browser.

### 7.30 Tegangan aki 0 V = VBS INA226 tidak tersambung (3 Nov 2026)

Temuan uji alat Aisya (15:19): dashboard **0,00 V**, SoC 0%, arus +0,06 A, relai AUTO tidak pernah menyala; layar
PZEM-015 di saat yang sama **12,9 V, 104 mA, 1,34 W**. PZEM-015 slot 1 dan VBS INA226 sama-sama dari **F5**, jadi F5 baik;
yang putus/longgar **kabel W12b (F5 → VBS) atau pin VBS INA226**. INA226 tetap membaca arus (IN+/IN−), jadi telemetri
masih jalan. Firmware lama menganggap 0 V sebagai aki terkuras (< 12,7 V) → semua relai AUTO dilepas dan tidak pernah
menyala lagi. PZEM-004T **tidak** memengaruhi relai.
- **Firmware**: `TEGANGAN_SENSOR_MIN` 5 V; `teganganOk = bus_V ≥ 5`. Bila tidak: Serial
  `[INA226] Tegangan aki terbaca x V: pin VBS tidak mendapat tegangan. Cek F5 -> VBS (W12b)` (tiap 30 s), CSTC fail-safe
  (AUTO OFF, pesan "Tegangan aki tidak terbaca (VBS)"), `kuras` tidak dinyalakan, SoC tidak ditaksir dari 0 V,
  telemetri menambah **`"v_ok":false`**.
- **Dashboard** (`teganganValid(t)` = `v_ok !== false && v ≥ 5`, juga untuk firmware lama): banner merah di atas halaman
  (cek F5 & W12b, relai AUTO tidak akan menyala); kartu Baterai "—" + petunjuk (bukan SoC 0%); Alur Energi baterai
  "— W · V TIDAK TERBACA"; Pengukuran Listrik & Pengisian Aki tegangan/daya "—"; grafik tidak menggambar titik < 5 V.
- **Arah arus pita mati ±0,1 A** (`arahArus`): kartu Arus Aki & Alur Energi menulis Mengisi / Menyuplai beban /
  **Diam (±0,1 A)**; kartu Arus Aki 2 desimal. Catatan: INA226 +0,06 A sedangkan PZEM-015 104 mA (keluar) → setelah VBS
  diperbaiki, uji dengan beban MANUAL ON: bila INA226 positif saat aki menyuplai, tukar IN+/IN− (atau
  `ARUS_CHARGING_POSITIF`), lalu isi `OFFSET_ARUS_A` (SPEC 3.1).
- Diuji: halaman uji DEMO `?vnol=1` (tiruan 0 V), `tsc` & build lulus. Firmware belum dikompilasi/di-upload.

### 7.31 Perkiraan SoC dari tegangan = rumus PZEM-015 (3 Nov 2026) · **DIBATALKAN**

> ⚠️ **Dibatalkan Aisya (3 Nov 2026): SoC dashboard kembali mengikuti firmware, bukan PZEM-015.** `batteryPct` memakai lagi
> tabel VRLA yang sama dengan `socDariTegangan()` firmware (11,8 V = 0% … 13,6 V = 100%), label "perkiraan dari tegangan
> (tabel firmware)"; bila firmware mengirim `soc` (coulomb counting) itu yang dipakai. Layar PZEM-015 boleh berbeda.

Temuan Aisya: dashboard 90% sementara layar PZEM-015 77% pada tegangan yang sama (±13,05 V). Sebab: dashboard memakai
tabel aki VRLA (12,8 V = 85%, 13,2 V = 93%), PZEM-015 tampaknya garis lurus ±10 V = 0% → 14 V = 100% (dua foto: 13,1 V = 79%,
12,9 V = 74%; pengaturan meter belum dicek). Keduanya tebakan dari tegangan, bukan SoC sebenarnya.
**Keputusan Aisya (opsi B):** perkiraan tegangan di dashboard (`batteryPct`, dipakai `socAki` bila firmware belum
mengirim `soc`) disamakan: **linear 10–14 V** (`SOC_LINEAR_V`), label "perkiraan dari tegangan (rumus PZEM-015)". Selisih
sisa ±1–2% karena layar PZEM membulatkan tegangan ke 0,1 V. Kurang tepat untuk VRLA (12,9 V diam ≈ hampir penuh, rumus ini
73%). SoC coulomb counting firmware (7.27) **tidak berubah** dan tetap diutamakan; nilai awal firmware dari tegangan tetap
tabel VRLA. `tsc` & build lulus.

### 7.33 Unduh CSV data sensor asli (3 Nov 2026)

Permintaan Aisya: daya aki & konsumsi bisa di-log ke CSV, semua data asli yang bisa diambil (PZEM & INA).
- **Dashboard merekam setiap telemetri ESP32** (±2 s) selama halaman terbuka, maks 24 jam (43.200 baris), hilang bila
  halaman dimuat ulang (`ambilRekaman`, `csvRekaman` di `dataService.ts`; `src/services/unduh.ts`).
- Tombol **Unduh CSV (n baris sejak hh:mm)** di bawah grafik Realtime Beranda dan di Riwayat Data → Log Kejadian (tombol
  lama jadi "Unduh log kejadian"). Nama file `data-lsh-a02-<tanggal>-<jammenit>.csv`.
- Kolom (hanya nilai terukur/dilaporkan alat, **tanpa taksiran** `pv_w` lama & `load_w`): `waktu_wib, ts_ms, aki_v,
  aki_a, aki_w` (INA226), `soc_pct, soc_kalibrasi, ah_keluar`, `ac_v, ac_w, ac_kwh, ac_pf` (PZEM-004T), `sumber_v,
  sumber_a, sumber_w` (INA226 #2, kosong bila tidak terpasang), `limit, kuras, proteksi, ch1..ch3 (0/1) + mode,
  sumber_data` (mqtt/demo/firebase). Pemisah koma, desimal titik.
- **Firmware** (belum di-upload): riwayat Firebase tiap 60 s kini ikut `ac_w` (rata-rata), `ac_v`, `ac_kwh`, `ac_pf`
  (nilai terakhir) bila PZEM terbaca; ESP32 palsu juga. Riwayat Firebase hanya tertulis bila kunci Firebase di
  `rahasia.h` terisi.
- Diuji DEMO: CSV 25 kolom berisi data INA226, SoC, PZEM tiruan, status relai; `tsc` & build lulus.

### 7.32 Grafik Riwayat Data kosong: penyebab & perbaikan (3 Nov 2026)

Aisya: grafik "Tegangan & Arus Aki", timeline CH1–CH3, dan "Energi Teralihkan per Kanal" kosong.
- **Penyebab**: grafik itu membaca riwayat Firebase `telemetri/<tanggal>`, tetapi firmware **tidak pernah menulis ke
  Firebase** karena `FB_API_KEY` dan `FB_DATABASE_URL` di `firmware/lsh_a02/rahasia.h` kosong (cek 3 Nov:
  `FB_DATABASE_URL` berisi `""` + komentar). Akun perangkat (`FB_EMAIL`/`FB_PASSWORD`) sudah terisi, sama dengan ESP32
  palsu.
- **Perbaikan 1 (firmware)**: kedua nilai disalin dari `.env.local` (`VITE_FB_API_KEY`, `VITE_FB_DATABASE_URL`) ke
  `rahasia.h` (lokal, di-gitignore, **nilai tidak ditulis di repo/SPEC**). Perlu **upload ulang firmware**; setelah itu
  Serial menulis `[FB] Riwayat tersimpan.` tiap 60 s dan kejadian AUTO ON/OFF ikut tercatat.
- **Perbaikan 2 (dashboard)**: Riwayat Data menggabungkan **rekaman langsung sejak halaman dibuka** (7.33), diringkas
  per menit (`barisDariRekaman` di `riwayat.ts`: rata-rata V & I, status relai terakhir), setelah baris Firebase
  terakhir. Grafik V & I, timeline kanal, dan energi teralihkan langsung terisi selama halaman terbuka; keterangan
  halaman menyebut jumlah menit data langsung. Telemetri ESP32 palsu bertanda `palsu` disembunyikan bila "data uji" mati.
- Energi teralihkan hanya menghitung kanal **AUTO** yang menyala (rating × menit); kanal MANUAL tidak dihitung.
- Diuji: fungsi gabung dengan rekaman DEMO (6 telemetri → 1 baris/menit; sampel V & I, segmen CH1–CH3 terisi); `tsc` &
  build lulus. Belum diuji dengan ESP32 asli (perlu upload firmware) dan sambil login.

### 7.34 SoH dihapus (3 Nov 2026)

Permintaan Aisya ("kurang paham"): SoH dihapus dari dashboard. Hilang: teks "SoH x%" di kartu Baterai (Beranda); di
Pengaturan → Aki & Pengisian: kotak SoH, hambatan dalam aki (ΔV/ΔI saat relai berpindah, kodenya ikut dihapus dari
`dataService.ts`), dan langkah uji kapasitas. **Tetap**: isian **Kapasitas aki** (27 Ah, dipakai firmware untuk SoC),
SoC coulomb counting, tabel pembanding PZEM-015 + Samakan SoC. Firmware tetap mengirim `ah_keluar` (tidak ditampilkan
selain baris CAPACITY di tabel pembanding). Bagian 7.27 tentang SoH/hambatan dalam tidak berlaku lagi. `tsc` & build lulus.

### 7.35 Rencana uji alat 1 hari, 4 Nov 2026

Rencana: `docs/rencana-uji-4-nov-2026.md` (cara kerja alat aktual, peran, alat, persiapan malam 3 Nov, keadaan aki
sepanjang hari, jadwal 07.30–16.30 dengan kolom **Kondisi** & **Cara menilai**, tabel catatan, rumus, ukuran lulus,
risiko). Uji hanya **sistem & beban**; akurasi sensor **tidak diulang** (sudah diuji, keputusan Aisya 3 Nov).
- **Disesuaikan dengan hardware & firmware terpasang** (revisi atas pertanyaan Aisya "bukankah aki penuh dari awal?"):
  aki penuh pagi (charger semalaman), sedikit turun saat S2/T3, **penuh lagi di Blok A**, jadi Blok B & C dimulai dari
  aki penuh. Firmware: menyala bila V ≥ float − 0,1 V selama waktu tunggu 60 s (1 kanal per kali), lepas bila V < 12,7 V
  selama 6 s (prioritas terendah), kunci 10 menit; MANUAL → AUTO tidak mengubah relai (trik "nyalakan lalu AUTO" untuk
  S2/S5). Charger ±36 W kemungkinan hanya menahan CH1; berhenti menambah beban saat V turun = perilaku benar.
- **Tanpa sensor sumber**: **T3a** profil daya sistem (charger dicabut, `aki_w` untuk semua OFF/CH1/CH1+2/CH1+2+3; inverter
  sendiri ±10 W, data 3 Nov 20,6 W AC ↔ 31,5 W dari aki) dan **T3b** P_tersedia = P_sistem(semua ON) + `aki_w` (charger
  dicolok, beban > charger). Menggantikan asumsi η 0,9 + 4 W.
- **Baseline dihitung** = laju terbuang Blok A (aki penuh, semua MANUAL OFF: P_tersedia − `aki_w` − P_dasar) × lama
  Blok B; **dengan otomatis diukur** (Blok B, P_terbuang = max(0, P_tersedia − `aki_w` − P_sistem)). Blok C cabut 10 /
  colok 15 menit ×3. Persiapan baru: charger harus di **BUS** (P2), float charger dibaca pagi (P4) → Pengaturan.
- **Revisi inisialisasi (charger Aisya 2 A 13,8 V)**: dokumen ditulis ulang dalam bahasa runtut dengan tabel **Kondisi
  setiap komponen** (panel **dilepas lewat fuse F1**; SCC tetap; **ketiga aki 9 Ah tersambung**, selisih tegangan ≤ 0,1 V;
  charger di BUS lewat stopkontak bersaklar; inverter menyala terus; pompa & pemanas **terendam air**; F4/F5 terpasang;
  dashboard tab tidak ditutup), **Pengaturan** (float 13,8 V → penuh 13,7 V, waktu tunggu 60 s, sumber Charger aki,
  27 Ah, prioritas Pompa → Pemanas → LED), **Langkah inisialisasi I-1…I-10**, **Kapan charger dicolok/dicabut per uji**,
  **Tugas tim** (operator alat, operator dashboard: Unduh CSV & log, pencatat: lembar, tangkapan layar, foto/video relai).
- **Perkiraan dengan charger 2 A (±27 W)**: inverter + PCB ±10 W, aki penuh menyerap ±4 W → **±13 W terbuang** di Blok A;
  di Blok B **pompa (±38 W) menyala** dan menghabiskan surplus (terbuang ≈ 0) tetapi **aki menutup ±11 W** (SoC turun
  ±6–7 % dalam 2 jam); pemanas & LED kemungkinan tidak ikut menyala (tegangan turun di bawah 13,7 V). Target SoC Blok B
  diganti menjadi **"dicatat dan dijelaskan"** (temuan: firmware berbasis tegangan menyalakan beban lebih besar dari surplus).
- Target: pengurangan energi terbuang ≥ 50 %, V min ≥ 12,0 V, S1–S6 lulus. Hasil: **belum ada**.

### 7.36 Simulasi Beban: Sekarang vs Hari history, tanpa jam masa depan (4 Nov 2026)

Permintaan Aisya: bisa memilih hari dari data history; history di Beranda (rekaman apa yang terjadi) berbeda dengan history
di Simulasi Beban (menambah beban sewaktu-waktu dan melihat apa yang terjadi hari itu seandainya beban rumah ditambah,
sesuai profil & skala 1 : 99). Alat tidak bisa memprediksi masa depan, hanya sekarang dan sebelumnya.
- Halaman Simulasi Beban punya pilihan **Sekarang | Hari history** (kanan atas).
- **Sekarang**: seperti 7.25 (relai nyata ikut diputus/dipulihkan, tombol Mulai/Selesai), tetapi jam profil = **jam asli
  WIB** (`menitSekarang()`); tombol Putar & slider jam dihapus (tidak ada jam ke depan).
- **Hari history** (`src/components/SimulasiHistory.tsx`, `src/services/simulasiHistory.ts`): pilih tanggal (maks hari ini;
  hari ini hanya sampai jam sekarang) → rekaman alat Firebase hari itu (`useHariGrafik`, hanya data alat, tanpa isian
  Dess; DEMO memakai hari tiruan Dess berlabel). Per slot 5 menit: relai yang menyala menurut rekaman + profil rumah
  (pilihan kurva, kWh/hari) + **beban tambahan dengan jam mulai–selesai** (daftar alat atau "beban lain", tombol Contoh:
  AC 13–15, setrika 18–19, rice cooker 17.00–17.45). Aturan proteksi sama (total > batas → prioritas terendah diputus;
  pulih bila total + rating ≤ 90% batas). Hasil: ringkasan (menit beban lebih, kali relai diputus, energi tambahan,
  SoC terendah), grafik bertumpuk relai-seandainya/profil/tambahan + garis relai asli + batas, grafik SoC rekaman
  (tabel firmware dari tegangan) vs seandainya (beban di luar rekaman diambil dari aki lewat inverter η 0,9 — perkiraan
  terburuk), daftar kejadian. **Tidak mengirim perintah ke relai.**
- Diuji DEMO: 3 Nov, contoh beban → 15× relai diputus, energi tambahan 181 Wh (≈ 17,9 kWh rumah), SoC terendah 44%
  (rekaman 68%); 375 px tanpa gulir samping; `tsc` & build lulus. Belum diuji dengan rekaman Firebase asli (perlu login).

### 7.37 Profil beban rumah dari data Dess (4 Nov 2026)

Pertanyaan Aisya: apakah kurva profil rumah sudah memakai rata-rata data Dess? Jawab: belum (bentuk PLN 2014 × asumsi 15
kWh/hari). Dihitung dari `load_w` `C:\capstone\data-dess\dess-bersih.csv` (di luar repo; 97.303 sampel, integrasi pakai
selisih waktu asli, celah > 30 menit dilewati): **299 hari lengkap (≥ 22 jam data), rata-rata 21,6 kWh/hari** (median 21,4;
7,9–38,2), beban rata-rata 895 W. Rata-rata per jam (W, jam 00…23): 1146, 1014, 908, 843, 808, 762, 886, 1068, **1295**,
1230, 937, 777, 702, 660, 623, 589, **571**, 582, 708, 818, 981, 1127, 1226, 1220 → puncak pagi 08–09 dan malam 22–24,
terendah sore 16–17 (berbeda jauh dari kurva sistem PLN yang puncak 18.30).
- **Keputusan Aisya:** kurva **"Rumah Dess"** ditambahkan dan jadi **bawaan**; konsumsi bawaan **21,6 kWh/hari** (slider
  langkah 0,1). Kurva PLN (Hari kerja, Tahun Baru, HUT RI, Idul Fitri, Idul Adha) tetap sebagai pembanding.
- Catatan: Agu–Sep 2025 hampir tanpa data siang (5.3); `load_w` = beban yang dilayani inverter (beban langsung PLN tanpa
  inverter tidak tercatat).
- Dengan bawaan baru: pukul 08.30 profil ±1,3 kW rumah = ±13 W purwarupa (sebelumnya puncak 709 W = 7,2 W).
- Diuji DEMO (Simulasi Beban, mode Sekarang), `tsc` & build lulus.

### 7.38 Keterangan grafik profil beban diringkas (4 Nov 2026)

Permintaan Aisya: keterangan panjang di bawah grafik "Profil beban harian rumah" (Simulasi Beban, mode Sekarang) dihapus,
diganti satu kalimat: "Data dari grafik rata-rata beban harian Indonesia yang sudah dibandingkan dengan grafik penggunaan
beban rumah tangga user sampel PLTS atap 4,95 kW (Dess)." Rincian sumber & rumus tetap di SPEC 7.25 dan 7.37.

Hardware (per 22 Sep 2026): pengadaan 98%, perakitan mengikuti Panduan Instalasi C-501 Rev 1.0, PCB oleh Heikmal.

### 7.39 Riwayat dengan ESP32 asli + unduh di Beranda History (4 Nov 2026)

Aisya (uji ESP32 asli 4 Nov): grafik Tegangan & Arus, timeline CH1–CH3, dan Energi Teralihkan di Riwayat Data kosong,
padahal "Unduh CSV" berisi 1.430 baris sejak 07.44; data hari sebelumnya juga kosong. Screenshot: sumbu Y hilang dan
"Fokus ke data" mati, artinya tidak ada satu pun baris di rentang grafik.
- **Penyebab yang diketahui**: (1) firmware yang terpasang saat uji belum berisi kunci Firebase (7.32), jadi riwayat
  `telemetri` & `kejadian` Firebase kosong. Kunci di `rahasia.h` sekarang terisi (dicek tanpa menampilkan nilai);
  **firmware perlu di-upload ulang**. (2) Penggabungan lama (7.32) hanya menambah data langsung **setelah baris Firebase
  terakhir**; satu baris Firebase berwaktu rusak/masa depan (atau `ts` bukan angka) membuat semua data langsung terbuang.
  (3) Data langsung hilang saat halaman dimuat ulang. (4) VBS INA226 0 V (7.30) tergambar sebagai 0 V. Penyebab
  pasti nomor 2 belum bisa dipastikan (dashboard lokal tidak login); perbaikan menutup semua kemungkinan itu.
- **Perbaikan**:
  - `src/services/rekamanLokal.ts` (baru): telemetri ESP32 asli via MQTT diringkas **per menit** (rata-rata V dari
    sampel bertegangan terbaca, rata-rata I, status relai terakhir) dan disimpan di **localStorage browser, maks 14 hari**
    (bentuk di 5.2). Tidak hilang saat halaman dimuat ulang. Data ESP32 palsu & DEMO **tidak** disimpan (keputusan 3 Nov).
    Jam alat yang beda > 10 menit dari jam browser diabaikan.
  - `gabungLokal` (riwayat.ts): per menit; menit yang punya baris Firebase (± 1 menit) memakai Firebase, menit lain diisi
    salinan browser. Baris Firebase berwaktu rusak/masa depan dibuang. Dipakai Beranda (grafik harian, `useHariGrafik`),
    Riwayat Data (`useRiwayat`, termasuk saat diperbesar), dan Simulasi Beban mode History. Gagal baca Firebase
    (izin/koneksi) tidak lagi membuat grafik "Memuat…" selamanya.
  - Baris punya `vOk` (tegangan ≥ 5 V); bila VBS 0 V, **garis tegangan & daya aki tidak digambar** (arus tetap). Ingat:
    selama VBS 0 V firmware tidak menyalakan relai AUTO, jadi timeline kanal & energi teralihkan memang 0.
  - **Beranda mode History**: banner punya tombol **Data (CSV, N menit)** dan **Log kejadian (CSV)** untuk tanggal
    pilihan, plus **"Buka di Riwayat Data →"**. `UnduhHari.tsx` (baru), `useKejadian` (log Firebase per rentang).
  - **Riwayat Data**: tombol **"Unduh data rentang (N menit)"** (Firebase + salinan browser, termasuk hari-hari
    sebelumnya, tanpa simulasi Dess); log kejadian diunduh dengan waktu **WIB** (sebelumnya UTC ISO); strip tautan
    **"Buka di Beranda (History)"** (tanggal akhir rentang) / "Kembali ke Beranda" + "Kembali ke hari ini" bila datang
    dari History. Kolom CSV data: `waktu_wib, ts_ms, aki_v, aki_a, aki_w, tegangan_terbaca, soc_pct, sumber_w_terukur,
    beban_w, ch1..ch3 + mode, asal (firebase/browser), data_uji`.
  - `barisDariRekaman` dihapus (diganti salinan per menit). `SesiContext` diekspor (untuk harness uji).
- Batasan: salinan browser hanya ada di **perangkat yang membuka dashboard saat ESP32 online**; hari saat tidak ada
  dashboard terbuka hanya bisa dari Firebase (perlu firmware dengan kunci Firebase).
- Diuji di harness `hasil-simulasi/uji/uji-riwayat.html` (sesi tiruan tanpa izin Firebase = jalur gagal baca): hari ini
  07.44–08.40 VBS 0 V → arus tergambar, tegangan hanya 08.00–08.20; 7 hari → data kemarin + timeline CH1 + energi 25 Wh;
  tombol Beranda History "Data (56 menit)" & tautan dua arah jalan; CSV & gabung Firebase (menit tertutup ± 1, baris NaN/
  masa depan dibuang) dicek; `tsc` & build lulus. **Belum diuji dengan login + ESP32 asli.**

### 7.40 Grafik rata-rata beban & aki rumah Dess setahun / 13 bulan (4 Nov 2026)

Permintaan Aisya: grafik rata-rata beban dan baterai dari data Dess 1 tahun sampai 13 bulan.
- Skrip baru `data/beban_aki_dess.py dess-bersih.csv -o data` → `data/beban-aki-bulanan.csv` & `data/beban-aki-perjam.csv`
  (tanpa nomor seri). Energi = daya × selisih waktu asli (celah > 30 menit dilewati); arus aki Dess + = mengisi.
- Hasil (299 hari lengkap): beban **21,6 kWh/hari** (sama dengan 7.37), PV 21,4 kWh/hari, aki **mengisi 11,9 / menyuplai
  10,8 kWh/hari**, tegangan aki rata-rata 49,2 V (rata-rata terendah harian 48,0 V, tertinggi 50,9 V), puncak beban harian
  rata-rata ±2,5 kW. Per bulan beban 17,2 (Jul 26) – 24,5 kWh/hari (Des 25). Per jam: aki menyuplai sejak ±16.00 sampai
  ±06.00 (puncak −1,1 kW pukul 22), mengisi 07–15 (puncak +2,1 kW pukul 11). Agu & Sep 2025 hanya 1 hari lengkap.
- Kartu **Rata-rata Beban & Aki Rumah Dess** (`src/components/BebanAkiDess.tsx`) di Riwayat Data, di bawah Cuaca Setahun:
  pilihan **1 tahun** (Sep 2025–Agu 2026, bawaan) / **13 bulan** (Agu 2025–Agu 2026); 4 angka ringkas; 4 grafik satu
  satuan per grafik (tanpa sumbu ganda): energi per hari tiap bulan (beban, aki mengisi, aki menyuplai; bulan < 10 hari
  lengkap pucat), daya rata-rata per jam (beban & daya aki), tegangan aki per bulan (rata, terendah & tertinggi harian),
  tegangan aki per jam; tabel per bulan bisa dibuka. Warna divalidasi skrip dataviz (biru `#1E88E5`, hijau `#15803D`,
  jingga `#F59E0B`: lolos buta warna; jingga kontras rendah → ada tabel). Yang ditampilkan tegangan, bukan "Battery
  Capacity" Dess (bukan SoC, 5.3).
- Diuji di harness Riwayat (1 tahun & 13 bulan, tabel, lebar 375 px tanpa gulir samping); `tsc` & build lulus.

### 7.41 Keputusan firmware berbasis SoC (4 Nov 2026)

Permintaan Aisya: "ganti kode ke SoC untuk keputusannya". Yang diubah **firmware** (keputusan dijalankan ESP32 tiap 2 s,
juga saat offline); dashboard hanya mengirim ambang & menampilkan dasar keputusan.
- **Firmware** (`jalankanLoadShifting`, belum dikompilasi/di-upload): bila SoC **terkalibrasi** (`socKal`: pernah penuh
  atau disamakan PZEM-015): **nyala** 1 kanal AUTO berikutnya bila SoC ≥ `socNyala` (bawaan 95 %) **dan** arus aki
  ≥ −0,1 A (sumber masih menutup beban; mencegah beban ditumpuk melebihi surplus) bertahan `waitSec`; **lepas** kanal
  prioritas terendah bila SoC < `socLepas` (bawaan 80 %) bertahan `waitSec` (bukan 6 s: SoC tidak naik seketika setelah
  dilepas, jadi pelepasan tidak beruntun); **pengaman** V < 12,0 V selama 6 s tetap melepas; kunci 10 menit tetap.
  **Belum terkalibrasi** → logika tegangan lama (V ≥ float − 0,1 / V < 12,7 V). Kalibrasi 100 % tetap V ≥ float − 0,1 dan
  |I| < 0,3 A selama 5 menit. Ambang via MQTT `config` (`socNyala`, `socLepas`), NVS `socOn`/`socOff`. Telemetri
  `dasar` = `soc` | `tegangan`; Serial `dasar SoC/tegangan` dan alasan tiap keputusan.
- **Dashboard**: Pengaturan → Parameter Logika: **SoC nyalakan beban** & **SoC lepas beban** (validasi 50–100 % dan ≥ 5 %
  di bawahnya) + keterangan "Dasar keputusan alat sekarang". Firebase `soc_nyala`/`soc_lepas` disimpan bersama kapasitas aki
  (terpisah; **Rules baru perlu di-Publish**, `firebase/database.rules.json`). ESP32 palsu & simulator tetap CSTC v2.
- **Akibat untuk uji 4 Nov** (`docs/rencana-uji-4-nov-2026.md`, dokumen bersama): bila firmware ini diunggah sebelum uji,
  S1 = pompa menyala saat SoC ≥ 95 % dan arus ≥ −0,1 A (charger 2 A: kemungkinan hanya pompa; beban berikutnya tidak
  ditambah karena aki lalu menyuplai); S2 = pelepasan baru saat SoC < 80 % (charger dicabut, ±70 W → ±1 jam) → untuk uji
  singkat naikkan sementara SoC lepas (mis. 97 %) lalu kembalikan. Bila firmware lama tetap dipakai, rencana uji berlaku apa adanya.
- Diuji: `tsc` & build lulus, isian & keterangan tampil di halaman uji tanpa galat konsol. Firmware **belum dikompilasi**
  (tidak ada arduino-cli) dan belum diuji di alat.

### 7.42 Navigasi atas dengan menu berkolom, sidebar dihapus (4 Nov 2026)

Permintaan Aisya: "buat tampilan UI berbeda lagi dan jangan terlihat seperti buatan AI", dengan 3 referensi: menu
Resources **Notion** (kolom pertama huruf besar tebal), menu Penelusuran **XM** (judul kolom kapital abu, garis pemisah
kolom, bilah atas tipis), panel **Harvard** "Browse by Subject Area" (navy layar penuh, ikon, tombol X). Palet tetap.
- `src/components/NavAtas.tsx` (baru) menggantikan `Sidebar.tsx` (dihapus) — bentuk menu di 6.1. Menu terbuka saat
  disorot mouse atau diklik (klik setelah sorot menahan menu terbuka), Esc/klik di luar menutup, tanda aktif = garis
  bawah biru pada menu grupnya. `PageKey`, `HALAMAN_BERHEADER` pindah ke `NavAtas.tsx`.
- Kesan "templat AI" dikurangi: tanpa sidebar gradien + tombol aktif bercahaya, tanpa bilah ikon bawah di HP; header
  datar (label eyebrow + judul padat, Langsung/History jadi kontrol tersegmen bergaris, jam dipisah garis), badge
  simulasi bergaris kiri. Status/akun/tema tidak lagi diulang di header.
- `App.tsx`: `pindah(halaman, jangkar)` menggulir ke bagian tujuan; Riwayat Data diberi id `cuaca-setahun` &
  `beban-aki-dess`. Notifikasi melayang turun ke bawah navigasi (`top-20`/`md:top-28`).
- Diuji di harness `uji-tema` (DEMO): laptop 1024 px panel Pantau & Kendali, mode gelap, HP 375 px (menu navy, tanpa
  gulir samping); `tsc` & build lulus. Belum dilihat sambil login (nama & Keluar di bilah atas).

### 7.43 Draf 2 poster A3 pendukung X-Banner (4 Nov 2026)

Permintaan Aisya: 2 poster A3 untuk isi yang belum masuk banner `X-Banner_A-02_CETAK_60x160cm`. Folder `docs/poster/`:
`poster.css` (gaya bersama, warna & font banner), `poster-1-cara-kerja.html/.pdf` (integrasi HW–SW, flowchart firmware
SoC, 6 lapis filter + grafik EMA & histeresis dari rumus, 12 kartu rumus), `poster-2-bukti-dampak.html/.pdf` (jadwal uji
4 Nov, angka terukur dari banner + isian uji, tabel S1–S6/C, evaluasi waktu tunggu digital twin, profil per jam rumah
Dess dari `data/beban-aki-perjam.csv`, testimoni, pelajaran & langkah lanjut). `aset/` = logo UGM/DTETI, foto, dan latar
header yang diambil dari PDF banner. PDF dibuat dengan Edge headless (`--print-to-pdf`), 1 halaman 297 × 420 mm.
- **Tempat isian (kotak oranye putus-putus)**: hasil uji 4 Nov (3 angka, tabel, Gbr 1 rekaman CSV), testimoni profesor
  (nama, bidang, kasus, kutipan yang disetujui beliau), QR dashboard & video demo.
- Angka filter Poster 1 (AVERAGE_256, EMA α 0,3/0,1, histeresis 13,5/13,35 V) dari lampiran Aisya, **belum** sama
  dengan firmware di repo (bagian 9). Grafik waktu tunggu = simulasi CSTC v2 (ditulis di keterangan), bukan logika SoC.
- Warna grafik divalidasi skrip dataviz: biru `#1f6fb2` + oranye `#d9661f` lolos buta warna; hijau–merah/oranye tidak
  dipakai berpasangan di grafik.

### 7.44 Simulasi Beban: jam dipercepat 1–16× + kurva rumah tangga Indonesia (4 Nov 2026)

Permintaan Aisya: Simulasi Beban bisa dipercepat 1×, 2×, 4×, 8×, 16×, dan memakai kurva rata-rata pemakaian beban (beban
puncak) rumah tangga Indonesia sesuai gambar kiriman (Load in MW, 0–24 jam).
- **Kurva baru "Rumah tangga Indonesia" jadi bawaan** (menggantikan "Rumah Dess" sebagai bawaan 7.37; Dess & kurva PLN
  2014 tetap bisa dipilih). Dibaca tiap jam xx.30 (MW ×1000, ±0,2): 1,10 · 1,10 · 1,25 · 1,80 · 2,40 · 3,20 · 4,00 ·
  **4,30 (07.30)** · 3,90 · 2,90 · 2,20 · 2,30 · 3,60 · 3,95 · 3,80 · 3,80 · 4,40 · 5,60 · **5,80 (18.30)** · 3,40 · 3,00 ·
  2,60 · 1,90 · 1,00. Dinormalkan seperti kurva lain; dengan 21,6 kWh/hari puncak ±1,7 kW rumah (±17 W purwarupa) pukul 18.30.
- **Kecepatan jam profil 1× / 2× / 4× / 8× / 16×** (mode Sekarang, kartu Profil beban harian). Bawaan 1× = jam asli WIB.
  Memilih kecepatan lain membuat **jam simulasi** yang lanjut dari menit saat itu (tidak meloncat); 16× → satu hari profil
  = 90 menit asli. Ditandai "Jam simulasi … ×N" di kartu profil & meter beban; tombol **Kembali ke jam sekarang**; setiap
  ganti kecepatan dicatat di log simulasi. **Yang dipercepat hanya kurva beban rumah tiruan**; data alat (aki, panel, relai,
  PZEM) tetap data sekarang, jadi tidak bertentangan dengan keputusan 7.36 (alat tidak meramal masa depan). Mesin proteksi
  (2 s lebih → putus, 10 s aman → pulih) tetap memakai detik asli. Mode Hari history tidak berubah.
- Kode: `KECEPATAN`, `aturKecepatan`, `keJamAsli`, `KeadaanSim.percepat/jam` di `simulasiBeban.ts`; kontrol tersegmen di
  `SimulasiBeban.tsx`. Diuji di harness `uji-tema?hal=simulasi`: 16× maju ±2 menit profil dalam 8 detik, kembali ke jam
  asli benar; `tsc` & build lulus.

### 7.45 Energi per beban sama di Ringkasan & Riwayat, rentang data Dess, hapus data (4 Nov 2026)

Permintaan Aisya (dengan screenshot: grafik Energi Teralihkan 4 Nov = 1 Wh, Ringkasan Hari Ini = 2 Wh):
1. **Berapa kali tiap beban menyala & berapa Wh per beban per hari, jumlahnya harus sama dengan Ringkasan Hari Ini.**
   - Penyebab beda: Ringkasan memakai hitungan sendiri di `dataService` (baris Firebase saat halaman dibuka + integrasi
     telemetri langsung, dibulatkan 0 desimal), grafik memakai baris per menit (dibulatkan per kanal).
   - Sekarang **satu rumus** `ringkasEnergi` (`riwayat.ts`) untuk keduanya, dari baris yang sama (Firebase + salinan
     browser, 7.39): Wh = rating × menit menyala mode AUTO (0,1 Wh per kanal); total = jumlah ketiga kanal yang sudah
     dibulatkan; **"× nyala"** = perubahan mati → menyala (baris pertama hari itu yang menyala = 1); menit = lama menyala
     semua mode. Kartu Ringkasan Beranda (`RingkasanHari.tsx`, judul ikut tanggal History) menampilkan per beban
     "n× · lama · Wh". Riwayat Data: tooltip batang + tabel **Rincian per beban per hari** (`RincianEnergi.tsx`).
     Diuji: 3 Nov (CH1 AUTO 1 jam) → tabel & Ringkasan sama-sama 25,0 Wh, 1×, 1 j. Mode DEMO tetap angka tiruan lama.
2. **Asal 4 grafik Dess**: semuanya **rata-rata data terukur** inverter Dess (bukan prediksi/forecast, tidak ada yang
   dihapus). Per bulan = rata-rata hari lengkap (≥ 22 jam) tiap bulan; per jam = rata-rata semua sampel ±5 menit pada
   jam itu. Rentang tertulis di kartu: **1 September 2025 – 31 Agustus 2026** (12 bulan terakhir, 298 hari lengkap) atau
   29 Agustus 2025 – 31 Agustus 2026 (semua, 299 hari). Expo November 2026: September–Oktober 2026 **belum ada ekspor
   Dess**; kartu menampilkan keterangan kuning otomatis (bulan penuh yang sudah lewat tanpa data) dan **tidak mengisinya
   dengan tebakan**. Cara melengkapi: unduh ekspor Excel bulan itu dari Dess Monitor → `bersihkan_dess.py` →
   `beban_aki_dess.py`; "12 bulan terakhir" bergeser sendiri (mis. jadi Nov 2025 – Okt 2026). Label sumbu bulan tidak
   lagi bertumpuk (`preserveStartEnd`).
3. **Hapus data (admin)**: kartu **Hapus Data** di Riwayat Data (`HapusData.tsx`, `services/hapusData.ts`): tanggal +
   seluruh hari / rentang jam + pilih jenis (riwayat Firebase, log kejadian Firebase, salinan browser) → **Periksa dulu**
   (jumlah yang akan terhapus) → **Hapus…** → jendela konfirmasi **"Tidak" / "Ya, hapus"**. Setelah hapus, simpanan
   tanggal itu dilupakan dan grafik dimuat ulang (`segarkanRiwayat`). Rules: lihat 5.2 (perlu Publish). Diuji di
   harness (salinan browser 3 Nov 11.00–11.30 → 30 menit terhapus, CH1 25,0 → 12,5 Wh); jalur Firebase belum diuji
   sambil login.

`tsc` & build lulus.

### 7.46 Menu "Status Aki dan Prioritas Beban", logika SoC + rumus, SoC bukan dari PZEM-015 (4 Nov 2026)

Permintaan Aisya: (1) ganti nama menu "Otomatis" menjadi **"Status Aki dan Prioritas Beban"**; karena memakai coulomb
counting, status logika aki memakai **SoC**, bukan tegangan; beri rumus & perhitungannya di halaman itu (Kendali).
(2) Pengaturan → Aki & Pengisian: SoC utama dari **ESP32 + INA226**, bukan PZEM-015 (PZEM-015 tidak mengukur SoC, angka di
layarnya fiktif); hapus keterangan di bawah pilihan Panel surya / Charger aki.
- **Nama menu** di navigasi atas & menu HP + judul halaman (kunci halaman tetap `otomatis`).
- **Status Logika (SoC)**, 4 langkah = firmware `jalankanLoadShifting`: (1) SoC ≥ `socNyala` (95 %) dan arus aki ≥ −0,1 A
  selama `waitSec` → nyalakan 1 kanal AUTO berikutnya, tidak dalam 10 menit setelah pelepasan; (2) Tahan: `socLepas` ≤ SoC
  < `socNyala` atau aki menyuplai; (3) SoC < `socLepas` (80 %) selama `waitSec` → lepas kanal prioritas terendah, tunda
  10 menit; (4) pengaman: V < 12,0 V selama 6 s, atau tegangan/INA226 tidak terbaca → lepas / semua AUTO OFF. Langkah aktif
  dihitung dari telemetri (`soc`, `i`, `v`). Lampu & kartu lama berbasis tegangan/`limit`/`kuras`/proteksi diganti; jendela
  jam tidak tampil (firmware tidak memakainya). Simulator digital twin di bawahnya tetap CSTC v2 (tegangan).
- **Kartu Rumus & Perhitungan SoC**: SoC = Ah_tersimpan ÷ Kapasitas × 100 %; Ah baru = Ah lama + ΔAh; ΔAh = I × Δt × 0,90
  (mengisi) atau I × Δt (menyuplai); Δt = 2 s; kalibrasi 100 % otomatis (V ≥ float − 0,1 dan |I| < 0,3 A selama 5 menit);
  nilai awal sekali dari tabel tegangan VRLA. Kolom kanan memakai angka alat sekarang: Ah tersimpan, ΔAh tiap 2 s, Ah &
  % per jam, Ah keluar sejak penuh, perkiraan waktu sampai ambang SoC berikutnya.
- **Firmware**: `pakaiSoc = !isnan(socAh)` (sebelumnya `socKal && …`): keputusan memakai SoC begitu nilainya ada,
  terkalibrasi atau belum; tegangan hanya bila SoC belum ada sama sekali. Belum dikompilasi/di-upload.
- **Pengaturan**: input "SoC di layar PZEM-015" + tombol **Samakan SoC** dan baris SOC di tabel PZEM-015 dihapus (catatan:
  angka SoC PZEM-015 tidak dipakai); kotak "SoC sekarang … dihitung ESP32 dari arus INA226 …" di Aki & Pengisian; keterangan
  "Dasar keputusan" disesuaikan; keterangan di bawah Panel surya / Charger aki dihapus. Perintah MQTT `cmd/soc` di firmware
  dibiarkan (tidak dipakai dashboard).
- Diuji di harness DEMO (`uji-tema?hal=otomatis`, `?hal=pengaturan`): langkah 2 aktif pada SoC 86 %, perhitungan cocok
  (9 % × 27 Ah ÷ 0,324 Ah/jam ≈ 7 j 30 m); `tsc` & build lulus.

### 7.47 Notifikasi perpindahan relai dihapus (4 Nov 2026)

Permintaan Aisya: hapus notifikasi pojok layar yang muncul tiap relai berpindah, karena belum bisa dibedakan apakah
perpindahan itu otomatis (firmware) atau input pengguna. Pemanggil `beriNotifikasi` di `onStatus` (`dataService.ts`)
dihapus beserta fungsi `beriNotifikasi` dan tabel kata `KATA`; tidak ada lagi notifikasi pojok layar (notifikasi
proteksi sudah dimatikan sejak 7.24). `DaftarNotifikasi` & `tutupNotifikasi` dibiarkan (kosong). Perubahan relai tetap
tercatat (`today.perubahan`, Log Kejadian, Ringkasan). Diuji DEMO: 40 detik, relai berpindah 3×, notifikasi 0; `tsc` &
build lulus.

### 7.48 Grafik "Produksi PV, Beban & Baterai Rumah Dess" di Simulasi Beban (4 Nov 2026)

Permintaan Aisya: grafik seperti dashboard ARIMA kiriman (`dashboard_plts_arima_v3.html`, milik/rujukan luar repo: PV 5 kW,
beban rumah, load shifting oranye putus-putus di atas beban, baterai aktual, prediksi SoC ARIMA, garis waktu), tetapi
dengan telemetri terbaru. **Keputusan Aisya**: sumber = **data Dess terbaru** (31 Agu 2026, bisa pilih tanggal) dan
**tanpa prediksi** (garis ARIMA tidak dibuat).
- `GrafikHarianDess.tsx` (Simulasi Beban, mode Sekarang, di bawah Profil beban harian). Garis **terukur**: Produksi PV,
  Beban rumah (AC output), tegangan aki. **Dihitung**: potensi PV (titik-titik) = potensi langit cerah bulan itu × indeks
  awan hari itu (`dayaPanel`, sama dengan simulator purwarupa; jam aki penuh diisi dari jam sekitarnya), PV terbuang =
  potensi − PV terukur saat **aki penuh** (V ≥ 52,3 V & PV > 50 W, SPEC 5.3), dan **Load shifting** = simulasi beban
  fleksibel LSH skala rumah (rating × 99: Pompa 2,5 kW, Pemanas 2,5 kW, LED 1,0 kW, urut prioritas Pengaturan): tiap
  10 menit nyalakan beban prioritas tertinggi yang masih muat di PV terbuang (yang terlalu besar dilewati), lepas 1 bila
  tidak muat / aki tidak penuh; jeda 20 menit per beban. Arsir hijau = aki penuh.
- **Tanpa sumbu ganda** (aturan dataviz): daya (W, 0–5.000) dan tegangan aki (V, 46–54, garis penuh 52,5 V) di dua grafik
  dengan sumbu waktu sejajar. Baterai = tegangan, karena Dess tidak mengukur SoC ("Battery Capacity" = peta tegangan).
- Garis tegak = **jam profil Simulasi Beban** (ikut kecepatan 1–16×, 7.44); bilah bawah: Waktu, PV, Beban rumah, Load
  shifting, Surplus (PV − beban), Aki V & W pada jam itu; ringkasan harian kWh PV, beban, jam aki penuh + PV terbuang,
  diserap load shifting (% dari terbuang). Pilihan tanggal (‹ ›, daftar diberi tanda "aki penuh").
- Data terbaru (31 Agu 2026) **aki tidak penuh** → tidak ada PV terbuang, load shifting 0; grafik memberi keterangan kuning
  + tombol ke hari aki penuh terakhir (29 Agu 2026: aki penuh 3,8 jam, PV terbuang ±3,2 kWh, diserap ±1,5 kWh = 46 %).
- Diuji di harness `uji-tema?hal=simulasi` (laptop & 375 px tanpa gulir samping); `tsc` & build lulus.

### 7.49 Profil beban harian = data Dess Agustus 2026, kurva lain dihapus (4 Nov 2026)

Permintaan Aisya: grafik Profil beban harian rumah disamakan dengan ekspor Excel inverter Dess Agustus 2026 (untuk
menunjukkan gambaran beban rumah yang sebenarnya); hapus pilihan Rumah tangga Indonesia, Rumah Dess (setahun), Hari kerja,
Tahun Baru, HUT RI, Idul Fitri, Idul Adha. `PROFIL` kini satu kurva **"Rumah Dess · Agustus 2026"**: rata-rata `AC Output
Active Power` per 30 menit, 31 hari lengkap 1–31 Agu 2026 (8.967 sampel; rata 919 W, 22,0 kWh/hari; tertinggi ±1,34 kW
pukul 08.30–09.00, ±1,29 kW pukul 22.00; terendah ±0,64 kW pukul 16.30). Nama file Excel memuat nomor seri inverter, jadi
file tidak masuk repo. `nilaiKurva` mendukung n titik per hari (48 = tiap 30 menit). Tombol pilihan kurva di mode Sekarang &
Hari history dihapus; keterangan grafik diganti sumber data ini. Diuji di harness; `tsc` & build lulus.

### 7.50 Grafik Dess dalam skala purwarupa; grafik profil beban harian dihapus (4 Nov 2026)

Permintaan Aisya (lanjutan 7.49): "buat dalam skala prototipe saja, hapus grafik profil beban harian rumah".
- **Grafik Produksi PV, Beban & Baterai** (7.48) kini dalam **skala purwarupa**: semua daya rumah ÷ 99 (sumbu 0–50 W); load
  shifting memakai rating relai asli (Pompa 25 W, Pemanas 25 W, LED 10 W); grafik bawah = **daya aki (W, + mengisi /
  − menyuplai)** karena Dess tidak mengukur SoC; arsir aki penuh tetap dari tegangan aki rumah ≥ 52,3 V (tampil di tooltip).
  Ringkasan harian dalam Wh (29 Agu 2026: PV 217 Wh, beban 185 Wh, PV terbuang ±32 Wh, diserap 15 Wh = 46 %).
- **Kartu "Profil beban harian rumah" dihapus** dari mode Sekarang. Kontrol **kecepatan jam 1–16×** pindah ke kartu grafik Dess.
  Beban rumah di **meter beban** kini = **beban rumah terukur hari Dess yang dipilih** di grafik itu pada jam simulasi
  (`KeadaanSim.kurvaHari`, `aturKurvaHari`; cadangan = kurva profil 7.49 bila data belum dimuat). Tabel skala "Konsumsi
  harian" = kWh hari itu. Kurva profil "Rumah Dess · Agustus 2026" (7.49) tetap dipakai mode **Hari history**.
- Diuji di harness `uji-tema?hal=simulasi`: tidak ada kartu profil, meter "Beban rumah 5,0 W · beban rumah Dess 29-08-2026",
  konsumsi 18,3 kWh ↔ 185 Wh; `tsc` & build lulus.

### 7.51 Tanpa kata "prediksi"; isian Pengaturan yang tidak dipakai ESP32 asli dihapus (4 Nov 2026)

Permintaan Aisya: (1) hilangkan kurva beban harian rumah (sudah di 7.50: kartu Profil beban harian dihapus, grafik Dess
skala 1 : 99; screenshot Aisya masih versi lama sebelum Vercel memperbarui); kurva potensi PV sudah benar tetapi **jangan
disebut prediksi atau sejenisnya** karena algoritma LSH tidak memakai prediksi. (2) Hapus pengaturan yang tidak dipakai
ESP32 asli (hanya untuk ESP32 palsu), supaya tidak tampil saat expo.
- **Grafik Dess** (`GrafikHarianDess.tsx`): legenda "Potensi PV (langit cerah × indeks awan)"; tooltip "PV terbuang"; teks
  "Data terukur …"; keterangan: potensi PV = daya langit cerah bulan itu dari data Dess × indeks awan hari itu, PV terbuang
  = potensi − PV terukur saat aki penuh. Kata prediksi / perkiraan / ramalan / "±" dihapus dari layar. Mode Hari history
  (`SimulasiHistory.tsx`): "bukan prediksi" dihapus, "perkiraan terburuk" → "kemungkinan terburuk".
- **Pengaturan → Parameter Logika**: isian **Ambang kuras**, **Tegangan proteksi**, dan **Jendela operasi** dihapus dari layar
  beserta validasinya. Nilainya tetap ada di pengaturan (bawaan / tersimpan Firebase), tetap dipakai ESP32 palsu & simulator
  dashboard, dan tetap ikut dikirim di `config` (firmware asli mengabaikannya). Yang tampil: SoC nyalakan, SoC lepas, tegangan
  float, waktu tunggu (keterangan baru: syarat SoC harus bertahan selama ini), tarif listrik.
- Diuji di harness (`?hal=pengaturan`, `?hal=simulasi`: tidak ada kata terlarang, kartu profil tidak ada); `tsc` & build lulus.

### 7.52 Firmware diganti versi Aisya "SoC coulomb counting" (4 Nov 2026)

Permintaan Aisya: perbarui folder firmware dengan `lsh_a02.ino` kiriman (Downloads). File aslinya berisi password WiFi,
MQTT, dan akun Firebase langsung di kode → **tidak disalin**: blok AKUN & JARINGAN diganti `#include "rahasia.h"` (nilai
di file kiriman sama dengan `rahasia.h`; `rahasia.h` lebih lengkap karena FB_API_KEY/FB_DATABASE_URL di file kiriman masih
kosong, jadi riwayat Firebase tetap jalan). Selain itu kode **sama persis** dengan kiriman. Perlu **upload** dari Arduino IDE.
Perbedaan dengan firmware repo sebelumnya (7.41/7.46):
- **Keputusan beban**: NYALA 1 kanal AUTO bila aki berstatus **PENUH** (sinkron: V ≥ float − 0,1 V dan |I| ≤ 2 % C = 0,54 A
  selama 3 menit) **dan** V ≥ float − 0,1 V bertahan `waitSec` (bawaan 60 s); LEPAS kanal prioritas terendah bila
  **SoC < 90 %** atau **V < 12,7 V** selama 6 s; tunda penambahan 10 menit setelah lepas; data INA226 hilang > 10 s → semua
  AUTO OFF. Ambang `socNyala`/`socLepas` dari dashboard **tidak dipakai**; tidak ada cek VBS 0 V (`v_ok`).
- **SoC**: coulomb counting dengan selang waktu nyata (`millis`), mengisi × efisiensi 0,90, membuang dikoreksi **Peukert
  k = 1,15** bila arus > C/20 (1,35 A), deadband 0,05 A, hasil dibatasi 99,5 % sebelum sinkron penuh (status PENUH lepas
  bila SoC < 98 %), disimpan NVS; nilai awal dari tabel OCV setelah aki istirahat 30 menit (|I| ≤ 0,81 A, V < 13,0 V) atau
  100 % saat sinkron penuh pertama. **Kapasitas tetap 27 Ah** (konstanta, `kapasitasAh` dari dashboard tidak dipakai).
  Perintah Serial Monitor: `soc`, `soc 85`, `soc reset`. Perintah MQTT `cmd/soc` tidak ada lagi.
- **Config dari dashboard** yang dipakai: `floatV`, `waitSec`, `priority` saja.
- **Telemetri**: `v, i, p, limit` (= syarat tambah beban), `kuras` (= syarat lepas), `ts`, `soc`, PZEM `ac_*`, `load_w`, `pv_w`
  Opsional `uji: true` selama mode uji Serial `uji on` (SPEC 7.67; menggantikan `MODE_UJI` 7.65).
  (taksiran, tanpa `pv_ukur` → tidak ditampilkan dashboard). Tidak dikirim lagi: `soc_kal`, `ah_keluar`, `dasar`, `v_ok`,
  INA226 #2 (`pv_v/pv_i/pv_ukur`). Riwayat Firebase tiap 60 s menyertakan `soc`, tanpa `ac_*`.
- **INA226** dirata-rata 256 × 4,156 ms ≈ 2,13 s (= selang sampel).
- **Pin relai** `RELAY_PINS = {27, 26, 25}`, `RELAY_IN4_PIN = 33` (sebelumnya `{32, 33, 25}` / 26 hasil uji 29 Okt 2026,
  7.18); komentar wiring di kepala file masih menulis IN1 GPIO26, IN2 GPIO25, IN3 GPIO33. **Cek ulang di alat** sebelum expo.
- **Dampak ke dashboard** (diselesaikan di 7.53; catatan asli): halaman Status Aki dan Prioritas Beban masih menampilkan aturan 7.46 (SoC ≥ 95 % /
  < 80 %, kalibrasi 0,3 A 5 menit, efisiensi 0,90 tanpa Peukert); Pengaturan masih menampilkan SoC nyalakan/lepas & kapasitas
  aki yang tidak dipakai firmware ini; "Dasar keputusan" akan tampil "firmware lama" karena `dasar` tidak dikirim.
  `docs/kontrak-firmware.md` masih menulis `cmd/soc`, `v_ok`, `soc_kal`, `ah_keluar`, `dasar`.

### 7.53 Dashboard disesuaikan dengan firmware 4 Nov 2026 (7.52)

Permintaan Aisya: "Ya, sesuaikan".
- **Status Aki dan Prioritas Beban** (`Otomatis.tsx`): 4 langkah = aturan firmware: (1) aki PENUH (sinkron) & V ≥ float − 0,1
  bertahan `waitSec` → nyalakan 1 kanal AUTO, tidak dalam 10 menit setelah lepas; (2) Tahan; (3) SoC < 90 % atau V < 12,7 V
  selama 6 s → lepas prioritas terendah, tunda 10 menit; (4) data aki hilang > 10 s → semua AUTO OFF. Langkah aktif dari
  telemetri firmware: `kuras` → 3, `limit` → 1, offline → 4, selain itu 2 (dashboard tidak menebak sendiri). Kartu **Rumus &
  Perhitungan SoC**: SoC = Ah tersisa ÷ 27 Ah; mengisi × 0,90; membuang ≤ 1,35 A apa adanya, > 1,35 A dikoreksi Peukert
  1,35 × (|I| ÷ 1,35)^1,15; deadband 0,05 A; Δt ≈ 2,13 s nyata; sinkron PENUH (V ≥ float − 0,1, |I| ≤ 0,54 A, 3 menit), batas
  99,5 % sebelum sinkron, PENUH lepas < 98 %, nilai awal OCV setelah istirahat 30 menit; perhitungan langsung (Ah tersisa,
  ΔAh per sampel termasuk Peukert, per jam, waktu sampai 99,5 % saat mengisi / sampai 90 % saat membuang).
- **Pengaturan**: isian **SoC nyalakan / SoC lepas**, kotak "Dasar keputusan", dan isian **kapasitas aki** dihapus (kapasitas
  tampil tetap 27 Ah "tetap di firmware"); kotak "Aturan alat" baru; keterangan tegangan float & waktu tunggu disesuaikan; baris
  CAPACITY (Ah) di tabel PZEM-015 dihapus (`ah_keluar` tidak dikirim lagi). Nilai lama tetap di pengaturan & `config`
  (diabaikan firmware, dipakai ESP32 palsu).
- **Beranda & Pengisian Aki**: keterangan SoC "coulomb counting ESP32" tanpa "belum terkalibrasi" (`soc_kal` tidak dikirim).
- **`docs/kontrak-firmware.md`**: contoh telemetri, arti `limit` / `kuras` / `soc`, `config` yang dipakai (floatV, waitSec,
  priority), daftar kolom & `cmd/soc` yang tidak dikirim lagi.
- Diuji di harness (`?hal=otomatis`: langkah Tahan aktif pada SoC 86 %, perhitungan ±18 j 44 m sampai 99,5 % cocok;
  `?hal=pengaturan`: isian SoC/kapasitas tidak ada); `tsc` & build lulus. Belum diuji dengan firmware baru di alat.

### 7.54 Tanpa keterangan kuning, simulasi sampai 100×, Kontrol Manual tanpa batasan aki (4 Nov 2026)

Permintaan Aisya: (1) hilangkan komentar kuning; (2) simulasi lebih cepat (×32, ×64, ×100); (3) Kontrol Manual jangan diberi
batasan aki, semua tergantung pengguna.
- **Grafik Dess** (Simulasi Beban): kotak kuning "aki rumah tidak sampai penuh … Lihat hari aki penuh terakhir" dihapus; tanda
  "· aki penuh" di daftar tanggal tetap.
- **Kecepatan jam simulasi**: `KECEPATAN = [1, 2, 4, 8, 16, 32, 64, 100]` (`simulasiBeban.ts`); 100× → 1 hari simulasi = 14,4
  menit asli. Hanya jam simulasi yang dipercepat; mesin proteksi beban lebih tetap memakai detik asli. Replay Request
  (`replay.ts`) tetap 1–16×.
- **Kontrol Manual**: catatan kuning "Mode manual … Hanya proteksi aki (≤ protV) yang tetap bisa mematikannya" dan tanda relai
  "ditimpa proteksi" (`blocked`) dihapus; kanal MANUAL sepenuhnya keputusan pengguna. Sesuai firmware 7.52 yang tidak
  menimpa kanal MANUAL. Catatan: ESP32 palsu / simulator CSTC v2 masih mematikan semua kanal saat proteksi (hanya simulasi).
- Diuji di harness (`?hal=simulasi`: 100× maju 10 menit dalam 6 detik, kotak kuning tidak ada; `?hal=manual`: CH1 MANUAL ON
  tanpa catatan); `tsc` & build lulus.

### 7.55 Demo "Simulasi Cara Kerja Alat": logika firmware + relai nyata lewat MQTT (4 Nov 2026)

Permintaan Aisya: grafik Dess di Simulasi Beban dipakai untuk menunjukkan ke klien cara alat bekerja: pakai logika firmware,
dan saat syarat terpenuhi relai CH1–CH3 dinyalakan bergantian lewat MQTT; jam 00.00 → 23.59 tanpa mengikuti jam asli; data
bergerak per 5 menit seperti dashboard HTML rujukan (`dashboard_plts_arima_v3.html`: 1 langkah tiap 4 detik di 1×, hari
berulang, perintah MQTT hanya saat diputar, jeda anti-kedip).
- **Data**: `data/dess-harian-5menit.csv` (288 × 5 menit, `data/hari_dess.py`; versi 10 menit dihapus). Slot kosong diisi
  interpolasi tetangga (`isiKosong`).
- **Mesin** `src/services/demoFirmware.ts` (`simulasikanHari`): tiap 5 menit, PV & beban rumah ÷ 99; PV yang dipakai
  purwarupa = PV terukur, atau potensi PV saat aki Dess penuh (PV Dess dibatasi). Aki 12 V 27 Ah: rumus SoC firmware
  (mengisi × 0,90; membuang Peukert 1,15 bila > 1,35 A; batas 99,5 % sebelum sinkron; surplus saat penuh → tegangan float &
  arus ekor ≤ 0,3 A → **PENUH**, SoC 100 %; lepas PENUH < 98 %). Tegangan: mengisi = OCV + 0,45 V (≤ float), membuang = OCV −
  0,05 Ω × I (tabel OCV firmware). Keputusan = `jalankanLoadShifting` firmware: tambah 1 kanal (prioritas) bila PENUH & V ≥
  float − 0,1 bertahan `waitSec`, tidak dalam 10 menit setelah lepas; lepas prioritas terendah bila SoC < 90 % atau V < 12,7 V.
  SoC 00.00 dicari supaya hari berulang (25 iterasi, seperti HTML).
- **Pemutar**: Putar/Jeda, ke 00.00, geser jam (saat jeda), kecepatan 1–100× (1× = 5 menit tiap 4 detik; 100× = 1 hari
  ±11,5 detik), hari berulang ("hari ke-n"). Jam demo juga dipakai meter beban (`aturJamDemo`, menggantikan jam asli).
- **Kendalikan relai nyata** (admin/anggota, alat online via MQTT): Simulasi Beban (proteksi) dihentikan, semua kanal MANUAL,
  lalu relai nyata disamakan dengan relai simulasi lewat `cmd/chN` MANUAL ON/OFF, **bergantian** (1 kanal per panggilan, paling
  cepat 1 perintah per kanal tiap 1,5 detik, penjaga tiap 0,5 detik). "Hentikan & kembali AUTO" / meninggalkan halaman →
  semua AUTO. Tombol "Mulai simulasi" dikunci selama demo mengendalikan relai. Tiap perintah diberi alasan (`tandaiPerintah`).
- **Tampilan**: tanggal bawaan = hari terbaru yang di simulasi menyalakan relai (29 Agu 2026); grafik daya (sumbu ≥ 50 W,
  naik bila beban + relai lebih besar) + grafik SoC (garis 90 %), arsir PENUH, bilah nilai jam itu (PV, beban, load shifting,
  SoC/V/A, relai simulasi & relai nyata), ringkasan Wh, daftar 6 keputusan relai terakhir beserta alasannya.
- **Temuan** (29 Agu 2026, 1 hari): PENUH 4,9 jam, relai menyala 15×, 50 Wh dialihkan. Saat surplus < beban berikutnya
  (mis. Pemanas 25 W), firmware menyalakannya, tegangan turun < 12,7 V, lalu melepasnya → **nyala-mati tiap 10–15 menit**.
  Ini perilaku logika firmware sekarang (tidak ada cek "surplus cukup" sebelum menambah beban); bahan diskusi tim.
- Diuji di harness (`uji-tema?hal=simulasi`, sesi admin tiruan, DEMO): demo 100× + relai nyata ikut (selisih ±1–2 detik),
  hentikan → AUTO,AUTO,AUTO; 375 px tanpa gulir samping; `tsc` & build lulus. Belum diuji dengan ESP32 asli.

### 7.56 Demo memakai satu hari tanpa tanggal; kenapa relai nyala-mati (4 Nov 2026)

Permintaan Aisya: (1) kenapa relai nyala-mati, bukankah baru mati saat SoC < 90 %? (2) jangan tampilkan tanggal; 29 Agustus dipilih
karena grafiknya paling tepat, tujuannya simulasi umum; (3) hilangkan keterangan "Relai nyata mengikuti simulasi …".
- **Jawaban (1)**: syarat lepas firmware (7.52) adalah **SoC < 90 % ATAU tegangan < 12,7 V** (6 detik). Di demo, setiap relai OFF
  beralasan "tegangan 12,6x V < 12,7 V" saat SoC ±99 %: begitu beban relai melebihi surplus PV, aki ikut menyuplai; tegangan aki
  timbal mendekati penuh menurut tabel OCV firmware ±12,73 V, dikurangi I × R (simulasi 0,05 Ω) → di bawah 12,7 V → lepas; 10
  menit kemudian aki masih PENUH dan tegangan kembali ke float 13,6 V saat surplus → nyala lagi → berulang tiap 10–15 menit.
  Penyebabnya syarat tegangan 12,7 V (cadangan) yang sangat dekat dengan tegangan aki penuh saat berbeban, bukan SoC. Catatan:
  aki asli sesaat setelah diisi masih ber-"surface charge" (±12,9–13,0 V), jadi di alat bisa lebih jarang, tetapi pola yang sama
  mungkin terjadi saat sore. Pilihan perbaikan (belum diputuskan): firmware lepas beban hanya bila SoC < 90 % dengan pengaman
  tegangan lebih rendah (mis. 12,0 V), dan/atau cek surplus sebelum menambah beban.
- **(2)** Demo dikunci ke 29 Agu 2026 (`TANGGAL_DEMO`), pilihan tanggal & teks tanggal dihapus (judul: "Satu hari data terukur
  inverter rumah PLTS atap 4,95 kWp"); meter & tabel skala Simulasi Beban menulis "beban rumah Dess (hari simulasi)". Data cukup
  satu hari: `data/dess-demo-5menit.csv` (±5 KB) menggantikan `dess-harian-5menit.csv` (±1,4 MB, dihapus).
- **(3)** Kotak keterangan relai nyata dihapus; tombol **Kendalikan relai nyata** / **Hentikan & kembali AUTO** pindah ke baris
  pemutar (cara kerja tidak berubah: MQTT bergantian, 1,5 s per kanal).
- Diuji di harness (`?hal=simulasi`: tidak ada tanggal, pilihan tanggal, maupun kotak keterangan; PENUH 4,9 jam, 15× relai
  menyala); `tsc` & build lulus.

### 7.57 Pengaman tegangan 12,7 → 12,0 V: relai bertahan sampai SoC < 90 % (4 Nov 2026)

> **Dibatalkan sebagian di 7.59**: firmware & teks kembali 12,7 V; hanya demo yang tidak memakai batas tegangan.

Permintaan Aisya: di rentang aki penuh, selama SoC belum < 90 % relai tetap hidup (tidak nyala-mati), dan garis merah load
shifting mengikuti nyala relai. Aisya: "siang hari tegangan mengikuti charge SCC, float 13,5 V, tidak kurang dari itu".
- **Penjelasan**: float 13,5 V adalah batas ATAS yang ditahan SCC hanya saat daya panel ≥ beban. Saat firmware menambah beban
  yang lebih besar dari surplus (contoh 12.30: PV 36,6 W, Pompa + Pemanas + inverter 54 W) atau sore saat panel melemah, aki
  ikut menyuplai dan tegangannya turun ke ±12,6 V (aki timbal hampir penuh dibebani 1–2 A) → syarat cadangan V < 12,7 V memutus
  beban walau SoC ±99 % → 10 menit kemudian aki float lagi → nyala lagi. Cara membuktikan di alat: Serial Monitor menulis
  `[AUTO] Tegangan 12,6x V < 12,70 V -> lepas …`.
- **Perubahan** (demo + firmware supaya sama): `TEGANGAN_AMAN` firmware **12,0 V** (komentar & penjelasan di kepala file),
  `FW.teganganAman` demo 12,0, teks Status Aki / Pengaturan / `docs/kontrak-firmware.md` (`kuras`). Firmware **perlu di-upload**.
- **Hasil demo**: relai CH1 Pompa ON 15.05 (aki PENUH & 13,60 V), bertahan, OFF 16.50 karena SoC 89,6 % < 90 %; tidak ada lagi
  nyala-mati; garis merah tinggi selama relai hidup; SoC ±90 % pukul 17.00. Rentang PENUH kini ±15.00 (bukan 13.15) karena
  beban yang bertahan lebih lama menguras aki lebih banyak, sehingga SoC awal hari (dicari supaya hari berulang) lebih rendah.
  Dicoba SoC awal 80/90/100 % → urutan relai acak, jadi tetap SoC awal "hari berulang".
- `tsc` & build lulus; diuji di harness `uji-tema?hal=simulasi`.

### 7.58 Demo: aki purwarupa mengikuti aki rumah Dess, beban langsung menyala saat PV dipangkas (4 Nov 2026)

Masukan Aisya (dengan grafik aplikasi Dess: PV1 Input Power turun tajam ±13.30 saat Battery Voltage datar 52,5 V, beban AC
±0,1 kW): saat aki penuh, inverter otomatis memangkas PV; begitu ada beban, PV terlihat naik lagi. Fungsi alat = memakai energi
yang terbuang saat jeda pengisian itu dengan menyalakan beban fleksibel (pompa, pemanas air, charger kendaraan listrik). Di
demo, saat PV turun karena aki penuh, beban harus langsung menyala tanpa jeda.
- **Penyebab jeda**: aki purwarupa sebelumnya disimulasikan mandiri (SoC awal "hari berulang", ikut menyuplai beban rumah ÷ 99),
  sehingga baru penuh ±15.00, padahal aki rumah Dess sudah penuh 13.15.
- **Model baru** (`simulasikanHari`, `demoFirmware.ts`): daya aki purwarupa = **daya aki rumah terukur ÷ 99** (kolom `aki`
  data Dess) − beban relai yang tidak tertutup PV terbuang (+ sisa PV terbuang untuk mengisi aki yang belum penuh). PV terbuang =
  potensi PV − PV terukur saat aki rumah penuh (V ≥ 52,3 V). SoC 00.00 dihitung **mundur** dari saat pertama aki rumah penuh
  (SoC 100 %) dengan rumus SoC firmware (29 Agu: 91,2 %), jadi aki purwarupa PENUH tepat saat aki rumah penuh. Setelah dikuras
  relai, PENUH lagi hanya bila kekurangannya sudah terisi (SoC ≥ 99,5 %) dan tegangan float tertahan. Penambahan beban: tiap
  waitSec selama float tertahan; berhenti begitu beban melebihi PV terbuang (aki ikut menyuplai). Lepas: SoC < 90 % (pengaman
  12,0 V, 7.57).
- **Hasil 29 Agu**: CH1 Pompa ON **13.15** (aki PENUH, PV dipangkas), bertahan, OFF **16.05** (SoC 89,5 % < 90 %); SoC 17.00
  ±89,7 %; 71 Wh dialihkan ke relai, sisa PV terbuang 0 Wh; garis merah tinggi terus selama relai hidup. Catatan: di akhir hari
  SoC ±74,5 % (lebih rendah dari 00.00 karena relai ikut menguras), jadi saat hari berulang SoC kembali ke 91,2 %.
- `tsc` & build lulus; diuji di harness `uji-tema?hal=simulasi` (dan perhitungan terpisah Node).

### 7.59 Firmware tetap 12,7 V; demo melepas beban hanya saat SoC < 90 % (4 Nov 2026)

Permintaan Aisya: "jangan ubah 12,7 V menjadi 12,0 V"; area merah diperpanjang, relai baru mati saat aki < 90 %.
- **Firmware** `TEGANGAN_AMAN` kembali **12,7 V** (komentar asli), begitu pula halaman Status Aki (`Otomatis.tsx`), Pengaturan
  (Aturan alat), dan `docs/kontrak-firmware.md` (`kuras`).
- **Konflik yang dijelaskan ke Aisya** (hitungan data demo): dengan firmware 12,7 V relai lepas 13.50 pada SoC 99,6 % (12,69 V,
  aki ikut menyuplai) lalu nyala-mati; ON sejak SoC > 90 % membuat nyala-mati di sekitar 90 %; ON saat PENUH + OFF hanya SoC < 90 %
  memberi area merah utuh. Menurut tabel OCV firmware, aki ±97 % pun sudah < 12,7 V bila menyuplai beban.
- **Keputusan Aisya**: demo = **ON saat aki PENUH, OFF hanya saat SoC < 90 %** (`demoFirmware.ts`: syarat lepas tanpa tegangan;
  `FW.teganganAman` 12,7 hanya untuk teks), dengan catatan di grafik: "di alat, batas cadangan firmware tegangan < 12,7 V bisa
  melepas beban lebih awal saat aki ikut menyuplai beban". Hasil: Pompa ON 13.15 → OFF 16.05 (SoC 89,5 %), area merah utuh.
- `tsc` & build lulus; diuji di harness `uji-tema?hal=simulasi`.

### 7.60 Simulasi Beban: pilihan "Hari history" dihapus; satu panel "Beban tambahan" 30 W (5 Nov 2026)

Permintaan Aisya: (1) opsi history di Simulasi Beban dihapus karena sudah ada di Beranda; (2) beban tambahan cukup 1 panel bernama
"Beban tambahan" (rencana, belum pasti: kipas angin 30 W sebagai beban rumah).
- **(1)** Tombol "Sekarang | Hari history" dihapus; halaman langsung mode Sekarang. `src/components/SimulasiHistory.tsx` dan
  `src/services/simulasiHistory.ts` (mode seandainya pada hari lewat, 7.36) **dihapus**. Riwayat hari lalu tetap di Beranda mode
  History & Riwayat Data.
- **(2)** `ALAT` = satu item **"Beban tambahan"** 30 W di purwarupa (= 30 × 99 ≈ 3,0 kW rumah, keterangan "rencana: kipas angin
  30 W"); daftar rice cooker / mesin cuci / AC / setrika / microwave / pemanas air, tombol skenario (Masak, AC + setrika, Beban
  besar, Kosongkan), dan isian "Beban lain" dihapus (`SKENARIO`, `pakaiSkenario`, `aturLain` dihapus). Saat menyala, meter beban
  bertambah 30 W (relai + beban rumah + 30 W bisa melewati batas 55,6 W → proteksi beban lebih bekerja).
- Diuji di harness (`?hal=simulasi`: tidak ada "Hari history", panel tunggal, meter "Tambahan 30,0 W"); `tsc` & build lulus.

### 7.61 Menu khusus rumah user (PLTS 4,95 kWp), terpisah dari menu purwarupa (5 Nov 2026)

Permintaan Aisya: "buat menu khusus rumah user (4,95kw), jangan dicampur dengan menu menu milik prototipe", contohnya Riwayat
Data tidak boleh berisi Cuaca Setahun dan Rata-rata Beban & Aki Rumah Dess.
- Halaman baru `src/pages/RumahUser.tsx` (kunci halaman `rumah`, URL `#rumah`): kartu identitas rumah (panel 4,95 kWp, inverter
  hybrid 48 V / 5 kVA, aki LFP 48 V, Yogyakarta, sumber data ekspor Dess Monitor) + `BebanAkiDess` + `CuacaSetahun` (komponen
  tidak diubah, hanya dipindah).
- `RiwayatData.tsx`: kedua kartu Dess dihapus → Riwayat Data hanya data purwarupa.
- `NavAtas.tsx`: `PageKey` + `"rumah"`; menu atas diberi garis pemisah lalu tautan **Rumah 4,95 kWp**; kolom "Data rumah Dess"
  di panel Pantau dihapus (panel jadi 2 kolom); menu HP diberi kelompok **Rumah user**. `App.tsx`: rute `rumah`.
- Kartu demo "Simulasi Cara Kerja Alat" tetap di Simulasi Beban karena isinya purwarupa (data Dess sudah diskalakan 1 : 99).
- Diuji di harness (`?hal=rumah`, `?hal=riwayat`, panel Pantau, menu HP); `tsc` & build lulus.

### 7.62 Rombak Pengaturan & menu atas bertingkat; kartu Filter MA vs EMA (5 Nov 2026)

Permintaan Aisya: (1) Pengaturan hanya berisi yang dipakai perhitungan dashboard (contoh tarif listrik); PZEM-015, tegangan float,
pilihan sumber pengisian, dan menu lain dihapus. (2) Menu Pantau & Kendali diganti berurutan Beranda, Kontrol Beban, Riwayat Data,
Tentang (berisi Status Aki dan Prioritas Beban), Pengaturan. (3) Tiap menu diberi daftar tarik-turun ke bagian halaman (gulir),
dengan sub-menu seperti situs Padukuhan Blunyah Gede; Kinerja Load Shifting diganti Filter (MA atau EMA, masih didiskusikan).
- **Pengaturan** (`Pengaturan.tsx` ditulis ulang): kartu **Tarif Listrik** (dipakai Ringkasan Hari Ini & Simulator) + kartu **Data
  yang Ikut Dihitung** (sakelar data uji & simulasi, per browser). Dihapus: tegangan float, waktu tunggu, Mode DEMO & Skenario
  Demo, kartu Koneksi, kartu Aki & Pengisian (kapasitas, sumber panel/charger), tabel PZEM-015, "Layar tetap menyala"
  (`services/layar.ts` dihapus). Nilai float/waktu tunggu terakhir tetap tersimpan di Firebase dan dikirim apa adanya.
- **Mode DEMO** tidak bisa dipilih lagi: kunci browser lama `lsh-demo` diabaikan (browser yang dulu DEMO kembali ke data asli);
  harness uji lokal memakai kunci `lsh-demo-uji`.
- **Sumber pengisian** selalu panel surya: label charger di Beranda, Alur Energi, dan Pengisian Aki dihapus (`sumberIsi` dibiarkan
  di data Firebase, tidak dibaca).
- **Filter** (`FilterSinyal.tsx`, Beranda `#filter`): pilih sinyal (arus aki / tegangan aki / beban PZEM-004T) dan N = 5/10/30
  sampel; grafik mentah (abu) vs Moving Average (biru) vs EMA (oranye, α = 2/(N+1)) dari data langsung ESP32 sampai 30 menit,
  angka sekarang, penurunan fluktuasi (rata-rata |Δ| antar sampel), rumus. Belum dipakai firmware/logika. Kartu Kinerja Load
  Shifting dilepas dari Beranda (berkas `KinerjaLoadShifting.tsx` & `kinerja.ts` dibiarkan, dipakai harness `uji-kinerja`).
- **Menu** (`NavAtas.tsx` ditulis ulang, data menu `MENU` + `MENU_RUMAH`): lihat 6.1. "Kontrol Manual" berganti nama
  **Kontrol Beban**. Pilihan cepat tanggal History di menu Pantau dihapus (tetap di header Langsung/History). `Card` & `StatCard`
  menerima `id` (jangkar + `scroll-mt-28`); id dipasang di Beranda, Kontrol Beban (`kanal-ch1..3`), Riwayat Data, Status Aki,
  Simulasi Beban.
- Diuji di harness (sorot Beranda → Bacaan Sensor ▸, Tentang → Simulasi Beban ▸ → gulir ke bagian, Pengaturan, Filter, menu HP);
  `tsc` & build lulus.

### 7.63 Status Aki digabung ke Pengaturan; simulator replay, sakelar data uji & daya per beban dihapus (5 Nov 2026)

Permintaan Aisya: (1) "Data yang Ikut Dihitung" dihapus; (2) angka "Daya (PZEM belum terbaca)" tiap beban dihapus karena
perhitungannya hanya membagi daya menurut watt, bukan durasi menyala; (3) Status Aki dan Prioritas Beban digabung ke Pengaturan
(urutan: Prioritas Kanal, Tarif Listrik, Status Logika (SoC), Rumus & Perhitungan SoC); Simulator – Replay Data Dess dihapus.
- `dataUji.ts`: `getTampilkanUji`/`useTampilkanUji` selalu `false` (kunci browser lama diabaikan) → grafik, ringkasan, log, CSV
  hanya data alat asli.
- `KontrolManual.tsx`: kolom daya dihapus; tersisa Menyala hari ini & Perubahan terakhir.
- `src/pages/Otomatis.tsx` → `src/components/StatusAki.tsx` (ekspor `PriorityCard`, `StatusLogika`, `RumusSoc`); `Pengaturan.tsx`
  menyusunnya. `ReplaySimulator.tsx` dihapus (mode Request tidak bisa dimulai dari layar; `replay.ts`, `ReplayBar.tsx` dibiarkan).
- Rute `otomatis` dihapus dari `PageKey`; tautan lama `#otomatis` membuka Pengaturan. Header Langsung/History hanya di Beranda.
  Menu Pengaturan ▾ berisi 4 bagian; Tentang ▾ tinggal Simulasi Beban.
- Diuji di harness (`?hal=pengaturan` 4 kartu urut, tanpa Simulator/data uji; `?hal=manual` tanpa daya; daftar menu); `tsc` &
  build lulus.

### 7.64 Logika kendali sepenuhnya di firmware; kartu Filter dihapus (5 Nov 2026)

Catatan yang ditempel Aisya: "Logika bergantung pada kode firmware, sehingga selain kontrol manual & simulasi dari riwayat data,
logika pengontrolan dari dashboard diserahkan pada firmware saja agar tidak redundan" dan "kolom filter (MA dan EMA) dihapuskan".
- **Dashboard tidak lagi mengirim MQTT `config`** (`kirimConfig` dihapus dari `dataService.ts`/`sumberAsli.ts`). Sebelumnya tombol
  Simpan tarif ikut mengirim float, waktu tunggu & prioritas (retained) ke ESP32. Firmware tetap memakai nilai di NVS-nya
  (terakhir yang pernah dikirim dashboard) atau bawaan kode; pesan retained lama di broker (bila ada) tidak dihapus.
- **Prioritas Kanal hanya ditampilkan** ("diatur di firmware"); seret/naik-turun & `setPriority`/`simpanPrioritas` dihapus. Urutan
  yang tampil = urutan terakhir yang tercatat di Firebase (firmware belum melaporkan urutannya lewat telemetri).
- **Hitung mundur "Keputusan berikutnya"** di Status Logika dihapus (itu tebakan dashboard dari waitSec); langkah aktif tetap
  dibaca dari bendera firmware `limit`/`kuras`.
- Tetap dari dashboard: **Kontrol Beban** (MANUAL/AUTO per kanal) dan **simulasi dari riwayat data** (Simulasi Beban, demo cara
  kerja alat; keduanya boleh menggerakkan relai lewat perintah MANUAL lalu mengembalikan ke AUTO).
- **Kartu Filter** (`FilterSinyal.tsx`) dan menu Beranda → Filter dihapus.
- Diuji di harness (Pengaturan: prioritas tanpa seret, tanpa hitung mundur; Beranda tanpa Filter, menu 6 bagian); `tsc` & build lulus.

### 7.65 MODE_UJI firmware: uji mode otomatis saat aki tidak penuh (5 Nov 2026)

Permintaan Aisya: mensimulasikan mode otomatis di alat asli saat aki tidak penuh (cuaca mendung). Mengubah SoC saja tidak cukup:
syarat menyala butuh status PENUH **dan** V ≥ 13,5 V (tidak tercapai saat mendung). Keputusan Aisya: batas tegangan lepas **tetap
12,7 V** (sama seperti firmware normal); ambang SoC diambil **dari SoC saat ESP32 menyala**.
- `firmware/lsh_a02/lsh_a02.ino`: `#define MODE_UJI 0` (bawaan) + `TURUN_SOC_UJI = 5.0`. Bila `1`: SoC valid pertama dicatat sebagai
  `socAcuanUji` (Serial `[UJI] SoC acuan …`); `kondisiTambah()` = SoC ≥ acuan − 5 % **dan** V ≥ 12,7 V (tanpa PENUH & 13,5 V);
  `socRendah()` memakai `batasLepasSoc()` = acuan − 5 % (normal 90 %); lepas tetap juga bila V < 12,7 V selama 6 s. Prioritas,
  waktu tunggu (`waitSec`), jeda 10 menit setelah lepas, fail-safe data hilang, dan kanal MANUAL tidak berubah. Telemetri diberi
  `"uji":true`. Dengan `MODE_UJI 0` perilaku identik dengan sebelumnya (hanya teks log lepas memakai `batasLepasSoc()`).
- Dashboard: `Telemetry.uji`, dibaca di `sumberAsli.ts`; `App.tsx` menampilkan peringatan kuning "ESP32 sedang MODE UJI" di semua
  halaman selama bendera itu ada.
- Catatan perilaku: saat aki tidak penuh, tegangan bisa turun di bawah 12,7 V begitu beban menyala (OCV 90 % ≈ 12,62 V), sehingga
  beban bisa dilepas setelah 6 s lalu menunggu jeda 10 menit. Itu perilaku yang diharapkan dengan batas 12,7 V.
- **Belum dikompilasi**: `arduino-cli` di laptop gagal menjalankan `cc1plus.exe` (masalah lingkungan, juga untuk versi `MODE_UJI 0`);
  kode diperiksa manual. Aisya perlu Verify/Upload dari Arduino IDE. Riwayat Firebase tidak diberi tanda uji.

### 7.66 Simulasi Beban jadi menu sendiri; alasan tombol "Kendalikan relai nyata" mati ditampilkan (5 Nov 2026)

Permintaan Aisya: (1) Simulasi Beban menu sendiri, Tentang dihapus (urutan … Riwayat Data, Simulasi Beban, Pengaturan);
(2) Status Aki dan Prioritas Beban digabung ke Pengaturan, sudah sejak 7.63 (tangkapan layar Aisya masih versi lama: ada
Tentang, Pengaturan tanpa ▾); (3) "grafik sudah benar, tetapi telemetri belum kerja untuk ON OFF relay masing-masing beban".
- `NavAtas.tsx`: entri `tentang` diganti `simulasi` (Simulasi Beban ▾: Beban Total vs Batas, Simulasi Cara Kerja Alat, Beban
  Tambahan, Skala); ikon `Info` dihapus. Menu HP ikut (dibangun dari data `MENU`).
- Analisis (3): pada tangkapan layar status **Alat offline**, jadi tombol "Kendalikan relai nyata" nonaktif (syaratnya akun
  admin/anggota, sumber MQTT, dan alat online = telemetri ESP32 < 20 s). Logika pengiriman tidak salah: di harness (data tiruan)
  relai nyata CH1 ikut MANUAL ON 13.20 → OFF 16.10 sesuai simulasi (simulasi hari itu hanya menyalakan Pompa karena PV
  terbuang tidak cukup untuk kanal berikutnya). Dashboard online (`lsh-a02.vercel.app`) tidak dicek karena perlu login.
- `GrafikHarianDess.tsx`: alasan tombol mati kini tampil sebagai teks kuning (akun tamu / sumber Firebase / alat offline +
  saran cek Serial Monitor), dan teks merah bila alat offline saat kendali relai aktif (perintah tertahan, dikirim ulang otomatis).
- `tsc` & build lulus.

### 7.67 Firmware baru dari tim (`simulasi_a02.ino`): filter EMA, mode uji lewat Serial, pin relai baru (5 Nov 2026)

Aisya memberi `Downloads/simulasi_a02.ino` ("logika simulasi beban bergantung dengan firmware"). Dipasang ke
`firmware/lsh_a02/lsh_a02.ino` **tanpa password**: blok AKUN & JARINGAN (WiFi, MQTT, Firebase ditulis langsung di file
aslinya) diganti `#include "rahasia.h"` (nama makro sama), kepala file disesuaikan (folder `lsh_a02`, rahasia di `rahasia.h`).
Isi baru dibanding versi repo:
- **Filter pembacaan**: tegangan keputusan = EMA `bateraiVf` (α 0,3, konstanta waktu ±5,6 s) untuk tambah/lepas beban, sinkron
  penuh, dan taksiran OCV; arus EMA `bateraiAf` (α 0,2) hanya untuk syarat sinkron; penolak lonjakan tegangan > 2 V (maks
  2 sampel). Telemetri & riwayat tetap tegangan/arus mentah. Pelepasan terjadi ±10–12 s setelah tegangan mentah turun.
- **Histeresis sinkron penuh**: mulai |I| ≤ 0,54 A, batal bila > 0,70 A.
- **Mode uji lewat Serial** (`uji on` / `uji off`, hanya di RAM, hilang saat restart): tambah beban bila V terfilter ≥ 12,5 V,
  lepas bila < 12,2 V, waktu tunggu 10 s; SoC & status PENUH tidak dipakai/diubah. `MODE_UJI` (#define, 7.65) **tidak ada lagi**.
  Satu tambahan Claude: telemetri diberi `"uji":true` selama `modeUji` supaya peringatan dashboard (7.65) tetap bekerja.
- **Pin relai**: `RELAY_PINS = {33, 25, 26}` (CH1 Pompa GPIO33, CH2 Pemanas GPIO25, CH3 LED GPIO26), `RELAY_IN4_PIN = 27`
  (dijaga OFF). Catatan di file: dokumen PCB awal menulis IN1 26, IN2 25, IN3 33, IN4 32 → cek di alat.
- Aturan normal tidak berubah: tambah 1 kanal bila PENUH & V ≥ float − 0,1 (13,5 V) bertahan `waitSec` (60 s); lepas bila
  SoC < 90 % atau V < 12,7 V selama 3 sampel; jeda 10 menit setelah lepas; prioritas Pompa → Pemanas → LED.
- Dashboard: peringatan MODE UJI (`App.tsx`) dan Status Logika (`StatusAki.tsx`, "tegangan terfilter EMA, ±10–12 s") disesuaikan;
  `docs/kontrak-firmware.md` (`kuras`, `uji`). Simulasi cara kerja alat (`demoFirmware.ts`, langkah 5 menit) **tidak perlu diubah**:
  filter EMA & histeresis bekerja dalam hitungan detik, syarat tambah/lepas per langkah tetap sama.
- `tsc` & build lulus; firmware belum dikompilasi dari sisi Claude (arduino-cli gagal menjalankan `cc1plus.exe`, lihat 7.65).

### 7.68 Simulasi Cara Kerja Alat memakai HARI CONTOH karangan; ketiga beban menyala (5 Nov 2026)

Permintaan Aisya: "buat simulasi saja, jangan gunakan tanggal spesifik … angkanya boleh mengarang bebas asal masih di dalam
threshold alat dan bisa mendemonstrasikan contoh ketiga beban menyala"; pilihan Aisya: **B** (urutan contoh LED → Pompa → Pemanas).
- Analisis sebelumnya: hari Dess 29 Agu 2026 PV terbuang maks ±21 W (skala purwarupa) < Pompa 25 W, jadi hanya Pompa menyala.
  Dengan urutan firmware Pompa → Pemanas → LED, LED baru menyala bila surplus ≥ 50 W (+ beban rumah), mustahil di panel 50 Wp.
- `src/services/hariContoh.ts` (baru): hari karangan per 5 menit, bentuk `HariDess` (skala rumah = purwarupa × 99) supaya
  `simulasikanHari` tidak berubah. Potensi PV langit cerah puncak 46 W pukul 12.00 (06.00–18.00); beban rumah ±4 W + 35 W pukul
  06.00–06.30 & 18.30–19.30; aki rumah 337 Wh mulai 74 % pukul 00.00, penuh ±12.00, lalu PV dipangkas (curtailment).
  `potensiContoh(ts)` hanya memakai jam WIB; kunci internal `KUNCI_CONTOH` tidak ditampilkan.
- `GrafikHarianDess.tsx`: CSV Dess & `muatProfil` tidak dipakai lagi (berkas `data/dess-demo-5menit.csv` dibiarkan); urutan
  `URUT_CONTOH = [ch3, ch1, ch2]` (firmware tetap memakai urutannya sendiri); teks, label legenda ("Produksi PV", "Potensi PV
  (langit cerah)", "Beban rumah (contoh)"), dan catatan bawah disesuaikan. Kurva beban rumah Simulasi Beban ikut hari contoh.
- `demoFirmware.ts`: `KejadianDemo.menitLebih` = n × waitSec / 60 supaya beban yang ditambah dalam satu langkah 5 menit tampil
  satu per satu (mis. Pompa 12.05, Pemanas 12.06).
- Hasil (waitSec 60 s): **LED ON 12.00 → Pompa ON 12.05 → Pemanas ON 12.06**; aki menutup kekurangan ±20 W; **Pemanas OFF 13.45,
  Pompa OFF 13.50** (SoC < 90 %); LED tetap menyala dari PV terbuang, **OFF 18.40** (SoC < 90 % saat beban malam). SoC 00.00 77 %,
  23.55 74 %. Relai nyata ("Kendalikan relai nyata") ikut urutan contoh ini.
- `tsc` & build lulus; diuji di harness (grafik & daftar keputusan relai).

### 7.69 Grafik cara kerja alat kembali ke bentuk kurva sebelumnya, urutan ikut firmware, tanpa sebutan data terukur (5 Nov 2026)

Permintaan Aisya (dengan tangkapan layar grafik versi 7.56–7.67): "buat grafiknya seperti ini saja. ikut firmware. gambar hanya
simulasi, jangan baca gambar sebagai 29 agustus". Hari contoh karangan 7.68 dibatalkan.
- `GrafikHarianDess.tsx` dikembalikan ke versi sebelum 7.68 (deret 5 menit `data/dess-demo-5menit.csv` = bentuk kurva contoh),
  urutan beban = urutan firmware (`sys.priority`, bawaan Pompa → Pemanas → LED). `src/services/hariContoh.ts` dihapus.
- Teks: "Contoh satu hari (simulasi)" (bukan "data terukur"), legenda "Produksi PV", catatan bawah "Grafik ini contoh simulasi,
  bukan data hari tertentu"; kunci baris CSV tetap dipakai internal, tidak pernah ditampilkan. Kartu Skala di Simulasi Beban:
  "beban rumah pada contoh hari simulasi".
- `KejadianDemo.menitLebih` (7.68) tetap: kanal yang ditambah dalam satu langkah tampil berjarak waitSec.
- Hasil sesuai firmware: **Pompa ON 13.15 → OFF 16.05** (SoC < 90 %); Pemanas & LED tidak menyala karena PV terbuang maks ±21 W
  (skala purwarupa) tidak cukup menutup Pompa 25 W.
- `tsc` & build lulus; diuji di harness.

### 7.70 Kartu "Beban total vs batas" dihapus; simulasi penuh menyalakan 3 beban; semua pelepasan SoC di 90 % (5 Nov 2026)

Permintaan Aisya: (1) hapus "Beban total vs batas"; (2) SoC dihitung coulomb counting, grafik seperti sebelumnya, simulasi bisa
menyalakan 3 beban dengan parameter yang ada; pilihan: ambang mode uji firmware (tambah bila V ≥ 12,5 V tiap 10 s, urutan
Pompa → Pemanas → LED), dilepas saat SoC < 90 %; lalu "simulasi jangan menggunakan bacaan dari firmware, semuanya full simulasi
(soc 90% ke bawah dilepas). semua soc lepas baik langsung maupun simulasi di 90%".
- `SimulasiBeban.tsx`: kartu meter "Beban total vs batas" (+ penggeser batas daya rumah) dihapus; kartu Relai jadi selebar penuh;
  menu Simulasi Beban ▾ tanpa "Beban Total vs Batas". Proteksi beban lebih saat "Mulai simulasi" tetap berjalan dengan batas bawaan.
- Analisis: surplus PV (potensi − beban rumah) di kurva contoh maks ±35 W (≥ 25 W hanya ±10.15–13.45); aturan normal
  (PENUH & V ≥ 13,5 V tertahan) baru menyalakan LED bila surplus ≥ 50 W → tidak mungkin, jadi dipakai ambang mode uji.
- `demoFirmware.ts`: `OpsiDemo.uji` + `FW.vUjiTambah 12,5`, `FW.waitUjiSec 10`. Mode uji simulasi: tambah 1 kanal tiap 10 s saat
  aki **PENUH** dan V (sesudah beban baru ikut menarik arus) ≥ 12,5 V; lepas **hanya SoC < 90 %** (mulai prioritas terendah).
  Syarat PENUH dipakai karena tanpa itu relai nyala-mati tiap 10–20 menit (SoC berputar di sekitar 90 %). `menitLebih` kini
  pecahan (detik), daftar kejadian menampilkan detik (13.15, 13.15.10, 13.15.20).
- `GrafikHarianDess.tsx`: simulasi penuh, **tidak membaca nilai alat**: urutan = `CHANNEL_IDS` (bawaan firmware), float 13,6 V
  (`FLOAT_V_SIM`), waktu tunggu 10 s, `uji: true`; teks deskripsi & catatan disesuaikan.
- Hasil: **Pompa ON 13.15 → Pemanas 13.15.10 → LED 13.15.20**; LED OFF 14.05, Pemanas OFF 14.10, Pompa OFF 14.15 (SoC < 90 %).
- Firmware (`lsh_a02.ino`, mode uji Serial): `kondisiLepas()` mode uji = V < 12,2 V **atau SoC < 90 %**; `kondisiTambah()` mode uji =
  V ≥ 12,5 V **dan SoC ≥ 90 %** (supaya tidak menyala lalu langsung dilepas); log lepas mendahulukan alasan SoC. Mode normal tidak
  berubah (lepas SoC < 90 % atau V < 12,7 V). Perlu Verify/Upload dari Arduino IDE. Peringatan MODE UJI (`App.tsx`) & kontrak diperbarui.
- `tsc` & build lulus; diuji di harness.

### 7.71 Grafik cara kerja alat disamakan persis dengan versi 7.56–7.69 (5 Nov 2026)

Permintaan Aisya (tangkapan layar grafik lama, load shifting 13.15–16.05, sumbu 0–50 W): "samakan persis dengan ini".
- `GrafikHarianDess.tsx`: simulasi kembali ke **aturan normal firmware** dengan nilai bawaan tetap (bukan bacaan alat):
  urutan Pompa → Pemanas → LED, float 13,6 V (`FLOAT_V_SIM`), waktu tunggu 60 s (`WAIT_SEC_SIM`), tanpa `uji`. Lepas hanya
  SoC < 90 %. Hasil: **Pompa ON 13.15 → OFF 16.05**, sumbu daya 0–50 W, sama dengan gambar. Legenda kembali "Produksi PV (terukur)".
- Opsi `uji` di `demoFirmware.ts` (7.70) dibiarkan tetapi tidak dipakai grafik. Perubahan firmware 7.70 (mode uji lepas di
  SoC < 90 %) dan penghapusan kartu "Beban total vs batas" tetap.
- `tsc` & build lulus; dicek di harness.

### 7.72 Simulasi nyala-lepas bertahap (1 → 1+2 → 1+2+3, lepas 3 → 2, beban 1 sampai SoC < 90 %) (5 Nov 2026)

Permintaan Aisya (dengan konstanta `MAKS_SOC_HITUNG 99,5`, `BATAS_PENUH_SOC 98`, `BATAS_LEPAS_SOC 90`): "load 1 nyala dulu, load 2,
baru load 3. nyalanya berjarak beberapa menit (jangan kontinu) … kemudian beban 3 dilepas, lalu sisa beban 1, sampai mati di
bawah 90%".
- `demoFirmware.ts`: `OpsiDemo.bertahap`. Satu keputusan tiap langkah 5 menit: aki PENUH (sinkron ≥ 99,5 % → 100 %, bertahan
  selama SoC ≥ 98 %) → tambah 1 beban (urut prioritas); 90 % ≤ SoC < 98 % → lepas 1 beban prioritas terendah sampai tersisa
  beban prioritas 1; SoC < 90 % → lepas sisa beban (jeda tambah 10 menit). Angka SoC di keterangan lepas dibulatkan ke bawah.
- `GrafikHarianDess.tsx`: `bertahap: true` (nilai simulasi tetap: urutan Pompa → Pemanas → LED, float 13,6 V); teks deskripsi.
- Hasil di kurva contoh: **Pompa ON 13.15 → Pemanas ON 13.20 → LED ON 13.25 → LED OFF 13.35 → Pemanas OFF 13.40 → Pompa OFF
  15.30** (SoC < 90 %). Jarak 5 menit = 1 langkah simulasi (jarak lebih pendek, mis. 2 menit, tidak bisa tampil di data 5 menit).
- Ini aturan SIMULASI. Firmware di alat tetap: tambah 1 kanal tiap `waitSec` selama PENUH & V ≥ 13,5 V; lepas bila SoC < 90 %
  atau V < 12,7 V (tidak ada tahap "sisakan beban 1" di SoC < 98 %).
- `tsc` & build lulus; dicek di harness.

### 7.73 Simulasi bertahap: jarak 10 menit antar beban dinyalakan (6 Nov 2026)

Permintaan Aisya: "buat per 10 menit untuk selisih antarbeban menyala" (setelah penjelasan bahwa waktu selesai dibatasi jatah
energi ±66–71 Wh = PV terbuang ±32 Wh + 10 % aki ±34 Wh, sehingga paling sore ±16.05).
- `demoFirmware.ts`: `OpsiDemo.jarakTambahMenit` (kelipatan 5, bawaan 5) + `tambahTerakhir`; di mode bertahap beban berikutnya
  baru ditambah bila sudah lewat jarak itu sejak penambahan terakhir (syarat PENUH, SoC ≥ 98 % tetap).
- `GrafikHarianDess.tsx`: `JARAK_TAMBAH_SIM = 10`; teks "dinyalakan bertahap tiap 10 menit".
- Hasil: **Pompa ON 13.15 → Pemanas ON 13.25 → LED ON 13.35** (SoC 98,6 %) → LED OFF 13.40 (SoC 97,5 % < 98 %) → Pemanas OFF
  13.45 → **Pompa OFF 15.35** (SoC < 90 %). Jarak 15 menit membuat LED tidak sempat menyala (SoC sudah < 98 %).
- `tsc` & build lulus; dicek di harness.

### 7.73 Ringkasan Hari Ini tanpa Wh per kanal (6 Nov 2026)

Permintaan Aisya: "pada Ringkasan hari ini, jangan ada Wh untuk masing-masing CH, karena pzem004t hanya bisa mengukur semuanya
sekaligus tanpa memisah-misahkan Wh".
- `RingkasanHari.tsx`: kolom Wh per kanal dihapus; tiap beban hanya "n× · lama menyala". Catatan bawah: energi per beban tidak
  ditampilkan karena PZEM-004T hanya mengukur total.
- Lanjutan di 7.74: total energi & grafik Riwayat Data kini dari PZEM-004T.
- `tsc` & build lulus; dicek di harness.

### 7.74 Energi dialihkan dari daya terukur PZEM-004T, bukan rating × menit (6 Nov 2026)

Lanjutan 7.73 ("Ya, pakai PZEM"): PZEM-004T hanya mengukur total ketiga beban, jadi energi dialihkan dihitung dari daya AC terukur.
- **Rumus** (`riwayat.ts`, `whPzem` + `ringkasEnergi`): tiap baris 1 menit dihitung `ac_w ÷ 60` Wh bila ada relai menyala dan
  **semua relai yang menyala dalam mode AUTO**; menit campuran MANUAL tidak dihitung; menit AUTO tanpa `ac_w` dihitung sebagai
  `menitTanpaPzem` (ditampilkan, tidak masuk total). `RingkasKanal.wh` dihapus; per beban hanya `nyala` & `menit`.
  Diuji dengan baris contoh: 26 + 52 + 63 W → 2,35 Wh (tampil 2,4), menit MANUAL & tanpa PZEM terpisah.
- **Firmware** (`tulisRiwayat`): rata-rata `acW` per menit (`sumAcW`/`nAc`, hanya sampel saat PZEM terbaca) kembali ditulis ke
  riwayat Firebase sebagai `ac_w` (firmware tim 7.67 tidak menulisnya). Rules `telemetri` tidak membatasi kolom, tidak perlu diubah.
  Perlu Verify/Upload dari Arduino IDE; riwayat sebelum upload tidak punya `ac_w` (energi hari itu = 0 + menit tanpa PZEM).
- **Salinan browser** (`rekamanLokal.ts`): rata-rata `ac_w` telemetri MQTT per menit disimpan sebagai elemen ke-11 (opsional, data
  lama tetap terbaca).
- **Tampilan**: Ringkasan Hari Ini (catatan rumus + peringatan menit tanpa PZEM); Riwayat Data "Energi Teralihkan per Hari (Wh,
  PZEM-004T)" satu batang total per hari (bukan tumpukan per kanal); tooltip & tabel "Rincian per hari" per beban hanya ×/lama
  menyala, kolom total = energi PZEM. `History.bars` = `{label, wh}` (data tiruan ikut).
- Belum diubah: `kinerja.ts`/`KinerjaLoadShifting.tsx` (tidak dipakai aplikasi, hanya harness) masih rating × menit.
- `tsc` & build lulus; dicek di harness.

### 7.75 Lama menyala tiap beban sampai detik dari Log Kejadian (6 Nov 2026)

Aisya: "Ya, sampai detik" (lanjutan 7.74). Riwayat Firebase hanya per menit, jadi lama menyala dipertajam dengan jam kejadian.
- `riwayat.ts` (`detikMenyala`, `RingkasKanal.detik`): rentang menyala diambil dari baris per menit (jeda > 3 menit = rentang
  baru); awal/akhirnya diganti jam kejadian `AUTO ON`/`MANUAL ON` dan `AUTO OFF`/`MANUAL OFF` kanal itu (±3 menit) bila ada;
  rentang yang masih menyala dihitung sampai sekarang; tanpa kejadian yang cocok tetap 60 s per menit. `ringkasEnergi(..., log)`.
- Tampilan "1 j 05 m 12 d" / "20 m 35 d" / "45 d" (`teksDurasi` di `RincianEnergi.tsx`): tooltip & tabel Riwayat Data,
  Ringkasan Hari Ini (memuat Log Kejadian hari itu lewat `useKejadian`; mode DEMO memakai `runtimeSec`).
- Diuji dengan baris contoh: AUTO ON 10.00.37 → AUTO OFF 10.20.12 = 1175 s (tanpa log = 1200 s). Ikut ter-commit di `fdb7a00`;
  SPEC ditulis menyusul.

### 7.76 Kartu "Beban tambahan" & "Kejadian simulasi" dihapus (6 Nov 2026)

Aisya: "hilangkan ini. kelompokku tidak jadi memakai beban rumah" (rencana kipas angin 30 W batal).
- `SimulasiBeban.tsx`: kartu **Beban tambahan** (panel tunggal 7.60) dan **Kejadian simulasi** dihapus; teks kartu Skala & info
  "Mulai simulasi" tidak lagi menyebut beban tambahan. Menu Simulasi Beban ▾ tanpa "Beban Tambahan".
- Tetap ada: tombol Mulai simulasi + kartu Relai (proteksi beban lebih memakai relai + kurva beban rumah contoh), grafik Simulasi
  Cara Kerja Alat, kartu Skala. Logika `ALAT`/`aturAlat` di `simulasiBeban.ts` dibiarkan (tidak dipakai layar, tambahan = 0 W).
- `tsc` & build lulus.

### 7.77 Koreksi SoC dari tegangan istirahat (6 Nov 2026)

Aisya: dashboard menampilkan SoC 65 % (coulomb counting ESP32) padahal aki penuh; telemetri saat itu 12,90 V, −0,34 A (idle),
yang menurut tabel OCV ≈ 100 %. Dashboard menampilkan `soc` dari ESP32 apa adanya (tidak ada bug di jalur dashboard); hitungan
ESP32 bergeser karena lama tidak sinkron PENUH (butuh V ≥ 13,5 V & |I| ≤ 0,54 A selama 3 menit).
- Firmware `cekIstirahat()`: bila SoC sudah valid, aki **diam ≥ 30 menit** (|I| ≤ 0,81 A, V terfilter < 13,0 V) dan hitungan beda
  **≥ 15 %** dari `socDariOcv()` (maks 95 %), SoC dikoreksi ke nilai OCV, disimpan NVS, log `[SOC] Koreksi OCV …`; paling banyak
  sekali per masa istirahat, tidak saat status PENUH. Konstanta `SELISIH_KOREKSI_OCV = 15`.
- Koreksi cepat tanpa menunggu: Serial `soc 100` bila aki benar-benar penuh.
- Penjelasan AUTO tidak menyala (pertanyaan Aisya): mode normal butuh status PENUH + V ≥ 13,5 V (ada surplus PV), dan beban
  dilepas bila SoC < 90 %; dengan SoC 65 % & 12,9 V tanpa PV, AUTO memang tidak menyalakan beban. Untuk demo: `soc 100` lalu
  `uji on` (tambah bila V ≥ 12,5 V & SoC ≥ 90 %, tiap 10 s).
- Belum dikompilasi dari sisi Claude (arduino-cli gagal menjalankan `cc1plus.exe`); perlu Verify/Upload di Arduino IDE.

### 7.78 Firmware diganti versi tim dari Ivan (17 Nov 2026)

Aisya: "update .ino untuk firmware di github" dengan `firmware_a02.ino` dari Ivan (versi 14 Nov 2026, sudah dikompilasi Ivan,
belum diuji di alat). Isi `firmware/lsh_a02/lsh_a02.ino` sekarang sama dengan file Ivan, kecuali blok AKUN & JARINGAN yang
dipindah ke `rahasia.h` (tidak ikut GitHub). Isi `rahasia.h` lokal sama dengan file Ivan kecuali WiFi (lokal tetap WiFi Aisya;
saat expo/uji di lokasi Ivan dipakai hotspot Ivan).
- Perubahan utama dari Ivan: ambang lepas AUTO 90 → 98 %; proteksi tegangan rendah semua kanal termasuk MANUAL
  (V ≤ protV bawaan 11,9 V atau SoC < 50 % selama 6 s; pulih V ≥ protV + 0,5 V dan SoC ≥ 55 % selama 60 s; status
  `proteksi` dikirim sungguhan); riwayat Firebase tiap menit ditambah `ac_w`, `ac_kwh`, `ac_n`, `on1`–`on3`;
  relai CH1 pompa GPIO33, CH2 pemanas GPIO26, CH3 LED GPIO25.
- Aturan Realtime Database: `telemetri` tidak memvalidasi per kunci, jadi kunci baru diterima tanpa mengubah
  `database.rules.json`.
- Koreksi SoC dari tegangan istirahat (7.77) **tidak ada** di versi Ivan; versi 7.77 tetap ada di riwayat git.
- Belum dikompilasi dari sisi Claude; perlu Verify/Upload di Arduino IDE (cabut F4 saat upload USB).

### 7.79 Draf laporan C-501 bagian Aisya (17 Nov 2026)

Aisya: buat bagian Aisya di .docx beserta gambar dan referensi (link sumber asli), acuan C-251, format draf LaTeX Ivan &
`SINKRONISASI_TIM.md`; perubahan dari C-251 diberi warna merah. Hasil di `laporan/c501-aisya/` (README di sana).
- `C501_A-02_Aisya_Draf.docx` (40 halaman, 13 gambar, 19 tabel, 32 referensi): Catatan Revisi V.0, 1.5–1.5.5, 2.9.3–2.9.4,
  3.4, 4.3.5.1–4.3.5.8, 4.4, 5.1.10, 5.1.11 (porsi Aisya), 5.2.6, Lampiran F. Format mengikuti draf Zhafran (TNR 12, A4,
  kotak KETERANGAN); merah = berubah dari C-251; stabilo kuning `[ISI]`/`[CEK]` = belum ada / perlu disepakati.
- Ekonomi dihitung ulang (`hitung_ekonomi.py`) dengan basis log tim: kurtailmen 62 kWh/tahun (Rp89.571/tahun), serapan
  simulasi replay ambang 98 % 60,6 kWh + tambahan PLN 10,3 kWh → S5 bersih Rp41.029/tahun, payback 25,6 tahun, NPV₈
  −Rp767.140 (C-251: 10,8 bulan). Layak dalam umur 8 tahun bila kurtailmen ≥ ±139 kWh/tahun. Angka 62 vs 180 masih
  menunggu keputusan tim.
- RAB realisasi dari `rab boong fix.pdf`: DTETI Rp2.000.000 + lainnya Rp994.562 = Rp2.994.562 (rencana C-251 Rp2.686.000).
  Hanya 2 aki 9 Ah tercatat (alat memakai 3): perlu dicek ke nota.
- Tangkapan layar versi akhir (Beranda, Riwayat Data, Kontrol Beban, Pengaturan) diambil 17 Nov 2026 di panel browser
  (login Aisya, 1280×860, dipotret 4 potong lalu dijahit): alat sedang offline dan riwayat Firebase masih kosong, jadi
  perlu diambil ulang setelah uji ulang. **Temuan:** kartu Status Logika di Pengaturan masih menulis ambang 90 %,
  belum disamakan dengan firmware 7.78 (98 %). Kolom uji ulang 5.1.10 dan data before-after menunggu firmware 7.78 di-flash.
- Pustaka `docx` (npm) dipasang di luar repo; folder punya `package.json` sendiri (`"type": "commonjs"`).

### 7.80 Dashboard: ambang lepas 90 → 98 % mengikuti firmware tim (17 Nov 2026)

Aisya: "Ya, samakan" (ambang 90 % di dashboard dengan firmware 7.78).
- `StatusAki.tsx` (kartu Status Logika di Pengaturan): `BATAS_LEPAS_SOC` 90 → 98; teks langkah 2–3, lampu, dan catatan
  bawah ikut; catatan bawah kini menyebut proteksi tegangan rendah semua kanal (V ≤ protV atau SoC < 50 % selama 6 s).
- `demoFirmware.ts` + `GrafikHarianDess.tsx` (Simulasi Cara Kerja Alat): `FW.batasLepasSoc` 90 → 98, sehingga begitu
  SoC < 98 % beban dilepas satu per satu mulai prioritas terendah (keputusan 7.59/7.70/7.72 "lepas di 90 %" diganti).
  Cabang "90–98 % sisakan beban 1" tidak terpakai lagi; teks penjelasan grafik disesuaikan.
- Banner MODE UJI di `App.tsx` masih menulis 90 %: dibiarkan karena firmware Ivan tidak lagi punya mode uji.
- `tsc` & build lulus; dicek di lsh-a02.vercel.app setelah deploy (Status Logika menulis 98 % dan proteksi). Gambar
  Pengaturan di draf C-501 (7.79) dipotret ulang. Catatan: langkah 1 menulis "bertahan 600 s" dari `tunggu_detik`
  Firebase, sedangkan bawaan firmware 60 s (nilai aktual alat ada di NVS); perlu dicek saat uji ulang.

### 7.81 Draf C-501 Aisya: hanya klaim yang bisa diuji alat (17 Nov 2026)

Aisya: kode referensi [A…] seperti [Z…] Zhafran; RAB memakai daftar `rab boong fix.pdf`; "jangan masukkan apapun yang tidak
bisa diuji atau tidak sempat diuji alatku" (sidang < 1 bulan). Purwarupa tidak bisa mengukur impor PLN rumah.
- **Tambahan impor PLN dihapus** dari draf (1.5, 5.1.11, Catatan Revisi). S5 kini: surplus terserap 60,6 kWh/th (simulasi,
  diberi label) × tarif − biaya parasit → bersih Rp55.910/th, payback 18,8 th, NPV₈ −Rp664.548; layak dalam 8 th bila
  kurtailmen ≥ ±115 kWh/th (≤ 2 th bila ±394). Tabel & grafik ambang replay (kolom PLN) dihapus dari 1.5.4; penetapan
  ambang 98 % dirujuk ke 4.3.3.2 (Zhafran).
- Indikator before-after (5.1.11) hanya yang diukur sensor: energi masuk aki sebelum penuh (penanda cuaca mirip), durasi
  `limit` tanpa beban, energi beban AUTO saat `limit`, energi dari aki setelah status penuh lepas, jumlah pindah relai.
  "Kurtailmen terserap (%)" dan taksiran radiasi dihapus.
- Referensi tampil sebagai [A1]–[A32]. RAB 4.4.2 = daftar PDF (Rp2.000.000 + Rp994.562 = Rp2.994.562); catatan CEK
  "tepat Rp2 juta" dan "aki ketiga" dihapus dari draf (daftar memuat 2 aki 9 Ah, alat memakai 3: dijelaskan ke Aisya di chat).
- Akses DESS Monitor yang ditawarkan Aisya tidak dipakai Claude (tidak boleh login memakai kata sandi akun orang lain);
  kredensial tidak dicatat di repo.

### 7.82 ESP32 palsu disembunyikan dari dashboard & laporan; banner proteksi; matriks kualitatif (17 Nov 2026)

Aisya: "penguji hanya mau melihat alat ESP32 asli dan penerapan modulnya di beban rumah user asli"; matriks keputusan tanpa
angka; banner proteksi hanya bila benar-benar aktif; jelaskan perhitungan ketebalan awan.
- Dashboard: badge "SIMULASI · ×…" di Header tidak dirender lagi (kode `BadgeSimulasi` dibiarkan); teks "Data uji & simulasi
  disembunyikan (Pengaturan …)" di grafik Beranda & Riwayat diganti "Hanya data ESP32 alat asli". Fallback simulasi DESS di
  mode History sudah mati sejak `useTampilkanUji` = false (riwayat kosong = grafik kosong). `tools/esp32-palsu.mjs` tetap
  ada di repo tetapi tidak disebut di laporan. Halaman **Simulasi Beban tetap** (demo sidang di ruang tertutup).
- Banner proteksi: sudah hanya tampil bila `status.proteksi === true` dari firmware **dan** alat online. Parameter URL
  `?skenario=proteksi` (memaksa banner di mode demo) dihapus dari `App.tsx`. Catatan kartu Status Logika diperjelas.
- Laporan: 3.4.4 dan 1.5.3 memakai penilaian kualitatif (Buruk/Sedang/Baik, Murah/Mahal, Paling dipilih); skor & bobot
  dihapus. 4.3.5.7 diganti "Simulasi Beban untuk Demo Sidang" + perhitungan indeks langit cerah (P90 per bulan per slot
  15 menit, k = P_PV/P_cerah, slot aki penuh diisi interpolasi linear, kategori 0,5/0,8; validasi NASA POWER r = 0,82,
  k = 0,04 + 0,85·x, n = 267; ERA5 r = −0,61). Dua grafik baru, 4 referensi baru (A33–A36 sebelum penomoran ulang).
- `tsc` & build lulus.

### 7.83 Grafik Simulasi Cara Kerja Alat dikembalikan ke 7.72; kartu skala memakai baterai asli (17 Nov 2026)

Aisya: "kembalikan grafik simulasi seperti semula, ini hanya simulasi" dan apakah aman kartu skala menulis aki "± 50 % terpakai".
- `demoFirmware.ts` & `GrafikHarianDess.tsx` dikembalikan ke versi sebelum 7.80 (`git checkout ed749e9^`): tambah bertahap
  saat PENUH; SoC < 98 % lepas LED lalu pemanas (sisakan pompa); pompa lepas saat SoC < 90 %. Kalimat "sama seperti batas
  SoC di alat" diganti "aturan simulasi untuk demo, bukan hasil ukur alat". Firmware alat (7.78) tetap: semua kanal AUTO
  dilepas satu per satu begitu SoC < 98 % atau V < 12,7 V; proteksi semua kanal di SoC < 50 % / V ≤ 11,9 V.
- Kartu "Skala rumah ↔ purwarupa": baris aki lama ("setara ±32 kWh (±16 kWh terpakai)" = 324 Wh × 99, dan "±50 % terpakai")
  menyesatkan, diganti: kapasitas nominal asli (rumah 24 kWh LFP 48 V 5×100 Ah vs 324 Wh, skala baterai 1 : 74), energi keluar
  aki per hari dari coulomb counting Dess (10,85 kWh/hari = ±45 % kapasitas; diskalakan 1:99 = ±110 Wh = ±34 % aki purwarupa),
  jendela load shifting 100 → 90 % (2,4 kWh vs 32 Wh), dan batas aman (proteksi 50 % / 11,9 V, bukan pemakaian rutin).
  Konstanta `RUMAH.akiWh`, `RUMAH.akiKeluarHarianKwh`, `AMBANG_SOC` di `simulasiBeban.ts`.
- Laporan 4.3.5.7 disesuaikan dengan aturan simulasi + CEK selisih dengan firmware. `tsc` & build lulus.

### 7.84 Firmware: lepas bertahap mulai 98 %, pompa disisakan, semua AUTO lepas < 90 % (17 Nov 2026)

Aisya: "Ya, terapkan" (logika: SoC < 98 % kanal AUTO dilepas satu per satu, semua load shifting otomatis mati < 90 %).
- `lsh_a02.ino`: konstanta `BATAS_MATI_SOC = 90.0`, fungsi `socSangatRendah()`; blok "1. lepas" di `jalankanLoadShifting()`
  kini memakai `bolehLepas = socSangatRendah() || V < TEGANGAN_AMAN || jumlahAutoOn() > 1` → di 90–98 % kanal AUTO terakhir
  (prioritas 1, Pompa) disisakan; < 90 % atau V < 12,7 V semua lepas. Log Serial & komentar kepala file diperbarui.
  `kuras` (telemetri) tetap `kondisiLepas()` (SoC < 98 % atau V < 12,7 V). **Belum dikompilasi dari sisi Claude**: perlu
  Verify/Upload di Arduino IDE. Ini mengubah firmware Ivan 14 Nov: kabari Ivan & Zhafran.
- Dashboard: kartu Status Logika (`BATAS_MATI_SOC`), kartu skala (`AMBANG_SOC`: aturan simulasi = firmware), catatan
  grafik Simulasi Cara Kerja Alat. Laporan: 1.5.4/1.5.5, 4.3.5.7, Catatan Revisi; CEK bahwa simulasi replay (angka 60,6 kWh)
  masih memakai aturan 98 % lama.
- `tsc` & build lulus.

### 7.85 Draf C-501 Aisya versi SEMENTARA dengan data simulator (17 Nov 2026)

Aisya: buat .docx dengan data ESP32 palsu dan screenshot penting (sementara karena tenggat; PPT sidang memakai data asli).
- `VERSI=simulasi node buat_docx.js` → `C501_A-02_Aisya_Draf_SEMENTARA-simulasi.docx` (draf biasa tetap). Kotak "VERSI
  SEMENTARA" di sampul; Gambar Beranda, Beranda bagian bawah (baru), Kontrol Beban, Status Logika diganti tangkapan saat
  ESP32 palsu jalan (dijalankan Aisya 13.33, `gambar/sim/`); tiap gambar & tabel diberi stabilo
  "[CEK: SEMENTARA: data simulator perangkat lunak, bukan ESP32 asli]". 5.1.11 ditambah tabel `--bandingkan` (cuaca Dess
  1–5 Jul 2026, aturan CSTC v2 Okt 2026: terbuang 145 → 21 Wh/hari, beban AUTO 99 Wh, dari aki 18,5 Wh, relai 11,2×).
- Tetap kosong: Riwayat Data (simulator tidak menulis Firebase), log kejadian, proteksi, kolom uji ulang Tabel 5.1, tabel
  before-after alat. Simulator memakai INA226 #2 (sumber PV) yang tidak ada di alat; disebut di keterangan gambar.

### 7.86 Navigasi atas: halaman aktif berupa pil biru cerah (17 Nov 2026)

Aisya: "halaman aktif berwarna lebih cerah tetapi tetap kontras dengan tulisannya"; dropdown tetap hanya muncul saat mouse
diarahkan (perilaku lama dipertahankan).
- `NavAtas.tsx` `kelasLabel`: menu aktif = `my-3 rounded-md bg-brand font-bold text-white shadow-sm` (biru #1976D2 + putih,
  kontras ±4,6 : 1); menu lain tetap garis bawah transparan + hover biru. `tsc` & build lulus.
- Laporan 4.4.2: aki ketiga milik pribadi anggota (pinjaman), dicatat terpisah; bila dihitung ±Rp3,15 juta.

### 7.87 Laporan 1.5.5: skenario bulan puncak berlabel "hipotetis" (17 Nov 2026)

Aisya ingin ROI terlihat lebih besar dengan mengulang bulan paling boros sebagai angka setahun. Claude menolak menyajikannya
sebagai angka tahunan; yang dibuat adalah skenario **berlabel hipotetis**, angka utama tetap 62 kWh/tahun.
- `laporan/c501-aisya/kurtailmen_bulanan.py` → `kurtailmen_bulanan.csv`: hari/jam aki penuh dan kurtailmen per bulan dari
  `data-dess/dess-bersih.csv` (metode = `data/profil_langit.py`; batas atas P90 dan indeks awan terinterpolasi).
- **Juli 2026 = bulan puncak**: 13 hari aki penuh, 29,0 jam, porsi 27 % (analisis-data-dess.pdf) s.d. 33 % (indeks awan).
- `hitung_ekonomi.py` → `S5_juli`, `bulanan`. Setiap bulan seperti Juli (porsi 27 %): ±201 kWh/th, serap 196 kWh,
  manfaat bersih Rp252.019/th, payback 4,2 th, NPV₈ Rp687.456 (porsi 33 %: Rp316.536/th, 3,3 th).
- `isi_bab1.js`: baris baru Tabel sensitivitas, "Langkah 3b" + Tabel hari aki penuh per bulan + paragraf peringatan
  (bukan angka tahunan; Juli 99 % sampel tanpa PLN, anomali A6). `buat_gambar.py`: titik hipotetis di grafik sensitivitas.
- Perlu disepakati tim: apakah skenario ini juga dimuat di Bab 6 (Heikmal) dengan label yang sama.

### 7.88 Firmware 18 Nov 2026 dan menu Mode Alat (Fast-forward · Simulasi AUTO firmware · Aktual) (18 Nov 2026)

Aisya mengirim `firmware_a02 (1).ino` (Ivan, 18 Nov 2026). Dibanding `firmware_a02.ino` 17 Nov: **mode uji** dari firmware expo
dipasang lagi (`uji on`/`uji off`, V ≥ 12,5 V tambah tiap 10 s, V < 12,2 V lepas, proteksi tetap aktif); **pin relai** kembali
ke firmware expo `{33, 25, 26}` (CH2 Pemanas GPIO25, CH3 LED GPIO26); kunci 10 menit setelah proteksi kini dihitung sejak
**pulih**. Yang sudah ada sejak 14 Nov dan dipertahankan: proteksi tegangan rendah (V ≤ protV 11,9 V atau SoC < 50 %, semua
kanal termasuk MANUAL), riwayat Firebase `on1..on3`, `ac_w`, `ac_kwh`, `ac_n`. **Belum ada di file Ivan:** aturan 17 Nov (7.84)
pompa disisakan di 90–98 % — file Ivan kembali melepas semua kanal AUTO saat SoC < 98 %.
- `firmware/lsh_a02/lsh_a02.ino` = file Ivan 18 Nov + akun ke `rahasia.h` + aturan 7.84 (pompa disisakan 90–98 %, semua lepas
  < 90 % atau < 12,7 V; mode uji tetap melepas sampai habis) + **MQTT `cmd/uji` `{"on":bool}`** (fungsi `aturModeUji`, dipakai
  Serial juga) + bendera `"uji"` di telemetri, status, dan riwayat Firebase. Belum dikompilasi di laptop Aisya (library Arduino
  tidak ada): Ivan perlu Verify/Upload.
- Dashboard: menu **Simulasi Beban** → **Mode Alat** dengan tiga mode, masing-masing dengan skala tegangan & tabel aturan sendiri
  (`components/ModeAlat.tsx`: `AmbangTegangan`, `KartuAturan`, `RelaiRingkas`):
  1. **Fast-forward (sensor asli)** = halaman `simulasi` lama (grafik cara kerja alat + relai nyata + proteksi beban lebih),
     ditambah kartu aturan: keputusan dari SoC simulasi, lepas bertahap mulai 98 %, pompa sampai 90 %.
  2. **Simulasi AUTO firmware (tanpa PLTS)** = halaman baru `modeuji` (`pages/ModeUji.tsx`): tombol Nyalakan/Matikan mode uji
     (`aturModeUji` → MQTT `cmd/uji`), menunggu konfirmasi `uji` di telemetri (15 s tanpa jawaban → saran Serial `uji on`),
     skala 11,9 / 12,2 / 12,5 V, langkah demo, aturan mode uji, relai.
  3. **Aktual** = halaman baru `aktual` (`pages/ModeAktual.tsx`): skala 11,9 / 12,7 / 13,5 V, Status Logika (SoC), aturan normal.
- Banner MODE UJI di halaman lain diperbarui (tanpa syarat SoC 90 % lama) dan punya tombol ke halaman mode uji.
- Riwayat: `on1..on3` dibaca (`Baris.porsiOn`) sehingga lama menyala menghitung menit yang hanya sebagian menyala; `uji` disimpan.
- Pin relai repo sekarang `{33, 25, 26}`; bila kabel ternyata mengikuti `{33, 26, 25}`, tukar di firmware (uji: MANUAL ON Pemanas saja).

### 7.89 Proteksi tegangan rendah hanya untuk kanal AUTO; MANUAL tetap bisa dinyalakan (18 Nov 2026)

Aisya: kanal MANUAL harus tetap bisa dinyalakan walau aki di bawah batas; hanya mode otomatis yang dihentikan. Pemicu: alat
tidak bisa menyalakan beban sama sekali, banner menulis "Tegangan aki 12,33 V ≤ ambang proteksi 11,9 V" (keliru: proteksi
aktif karena SoC coulomb counting < 50 %, atau belum pulih karena syarat pulih V ≥ 12,4 V dan SoC ≥ 55 % belum terpenuhi).
- Firmware repo `jalankanProteksi`: saat aktif hanya kanal AUTO yang dimatikan (kejadian AUTO OFF); saat pulih tidak ada lagi
  "kanal MANUAL dinyalakan lagi". `terimaPerintah`: MANUAL ON/OFF selalu dijalankan (dulu ditahan selama proteksi).
  Logika tambah beban AUTO tetap berhenti selama proteksi. Risiko aki terkuras lewat MANUAL ditanggung pengguna (batas
  terakhir LVD inverter ±10,5 V). Ambang tidak berubah: protV 11,9 V (bawaan; NVS/config 10,8–12,6 V), SoC < 50 %, pulih
  protV + 0,5 V & SoC ≥ 55 % selama 60 s.
- Dashboard: `ProtectionBanner` menulis penyebab sebenarnya (tegangan ≤ protV / SoC < 50 % / belum memenuhi syarat pulih) dan
  "kanal AUTO dihentikan, kanal MANUAL tetap bisa dinyalakan"; notifikasi perubahan relai hanya menyalahkan proteksi untuk
  kanal AUTO; teks aturan di Mode Alat, Status Logika, dan tabel skala disesuaikan.
- Daftar batas tegangan firmware (repo, 18 Nov 2026): tambah beban aktual V ≥ floatV − 0,1 = 13,5 V (floatV bawaan 13,6 V,
  bisa dari NVS); sinkron penuh 13,5 V & |I| ≤ 0,54 A 3 menit; lepas AUTO V < 12,7 V; mode uji tambah ≥ 12,5 V, lepas < 12,2 V;
  proteksi ≤ 11,9 V; pulih ≥ 12,4 V; taksiran OCV hanya di bawah 13,0 V (tabel 11,36–12,73 V = 0–100 %); lonjakan > 2,0 V dibuang.

### 7.90 Tampilan dashboard dikembalikan ke versi expo 6–7 Nov 2026 (18 Nov 2026)

Aisya: "kembalikan tampilan dashboard seperti hari expo (6-7 november)". Seluruh `src/` dikembalikan ke commit **`0982b9d`**
(6 Nov 2026 08.00, versi yang tayang selama expo; tidak ada commit lain sampai 16 Nov). Akibatnya perubahan dashboard 7.78–7.89
**tidak berlaku lagi di tampilan**: menu kembali **Simulasi Beban** (Mode Alat, halaman Simulasi AUTO firmware & Aktual dihapus),
halaman aktif kembali garis bawah, ambang & teks kembali versi expo, badge ESP32 palsu & teks "data uji" seperti expo, banner
proteksi kembali "semua kanal dimatikan, manual ditimpa", riwayat tidak membaca `on1..on3`. Tidak ikut dikembalikan:
firmware repo (7.88–7.89: proteksi hanya kanal AUTO, mode uji MQTT), laporan, SPEC. Catatan: dengan firmware repo, banner proteksi
versi expo tidak tepat (MANUAL sebenarnya tetap bisa). Versi sebelum dikembalikan masih ada di riwayat git (commit `a56166b`) dan
perubahan yang belum di-push disimpan di `C:\capstone\cadangan\dashboard-src-belum-dipush-18nov.patch` (di luar repo).

### 7.91 Banner proteksi versi expo menulis penyebab sebenarnya (18 Nov 2026)

Aisya: banner "Tegangan aki 12,31 V ≤ ambang proteksi 11,9 V" salah. Penyebab: banner versi expo selalu menulis "tegangan ≤
ambang" setiap kali `proteksi` = true, padahal firmware mengaktifkan proteksi bila V ≤ protV **atau SoC < 50 %**, dan baru
selesai bila V ≥ protV + 0,5 V **dan** SoC ≥ 55 % selama 60 s. Firmware benar; teks dashboard yang keliru. Perbaikan kecil di
atas tampilan expo (7.90), tampilan lain tidak berubah:
- `ProtectionBanner` menerima `soc` dan `ditahan`; menulis penyebab (tegangan ≤ protV / SoC < 50 % / belum memenuhi syarat
  pulih) dan syarat pulihnya. Judul: "semua kanal dimatikan, perintah manual sementara ditahan" bila ada kanal MANUAL yang
  diminta ON tetapi relainya OFF (firmware Ivan); selain itu "kanal otomatis dihentikan" (firmware repo 7.89).
- `jelaskan` (notifikasi perubahan relai): kanal MANUAL dianggap dimatikan proteksi hanya bila `want` masih true.

### 7.92 Lama nyala per kanal & rata-rata daya AC dari riwayat Firebase dipakai dashboard (18 Nov 2026)

Aisya: "data ke firebase tambahkan lama nyala per kanal dan rata-rata daya AC". Firmware (Ivan 14/18 Nov dan repo) **sudah**
menulisnya ke `rumah/<r>/telemetri/<tanggal>/<detik>` tiap 60 s: `on1..on3` = porsi waktu ON tiap kanal dalam menit itu (0–1;
0,5 = 30 detik), `ac_w` = rata-rata daya AC PZEM-004T 1 menit, `ac_kwh`, `ac_n` = jumlah sampel PZEM valid. Firmware tidak
diubah. Dashboard (di atas tampilan expo 7.90) sekarang membacanya:
- `riwayat.ts`: `Baris.porsiOn` dari `on1..on3`; lama menyala (Riwayat Data → Rincian per hari, kartu Ringkasan) menghitung
  menit yang hanya sebagian menyala sesuai porsinya, termasuk menit relai mati di tengah menit. Baris firmware lama tanpa
  `on1..on3` tetap 1 menit penuh. `ac_w` sudah dipakai energi dialihkan sejak 7.74.
- Unduhan CSV data rentang: kolom baru `ac_w_rata` dan `ch1_detik_nyala`..`ch3_detik_nyala` (porsi × 60).

### 7.93 Kartu Latensi Data di Beranda + ts milidetik di firmware (18 Nov 2026)

Aisya: "tambahkan kolom latensi di beranda dashboard, berikan rumus perhitungannya juga secara singkat di bawahnya".
- `services/latensi.ts`: tiap telemetri MQTT dari ESP32 asli (bukan palsu) → L = t_terima − ts, dengan t_terima = `sekarang()`
  (jam dashboard dikoreksi `.info/serverTimeOffset` Firebase) dan ts = waktu baca sensor dari ESP32 (NTP). Simpan 100 pesan
  terakhir: rata-rata, P95, min, maks; selisih > ±60 s dibuang (jam ESP32 belum sinkron). Deteksi ts per detik (semua ts
  kelipatan 1000 ms) → catatan "L bisa lebih besar 0–1 s". Reset saat transport MQTT tersambung/putus.
- Beranda: kartu ke-4 **Latensi Data** (ikon Timer, id `sensor-latensi`, anak menu Beranda → Latensi Data): angka rata-rata
  (s), terakhir, P95, status target ≤ 2 s (spesifikasi no. 4), dan rumus singkat di bawahnya. Grid kartu 2/4 kolom.
- Firmware repo: `epochMs()` memakai `gettimeofday()` → ts teliti milidetik (dulu `time(nullptr) × 1000`, per detik). Perlu
  upload ulang; sebelum itu kartu menampilkan catatan ketelitian per detik.
- Untuk uji 5.1.8 (Zhafran): catat angka rata-rata & P95 setelah ≥ 100 pesan (±3–4 menit telemetri 2 s), tangkap kartu ini.

### 7.94 CSV Unduh data rentang + kolom `limit`, `kuras`; skrip before-after purwarupa (18 Nov 2026)

- `riwayat.ts`: `Baris` membawa `limit`/`kuras` dari riwayat Firebase (firmware sudah menulisnya); CSV menambah kolom `limit`
  dan `kuras` (1/0, kosong bila tidak ada) sebelum `asal`. Dibutuhkan untuk menghitung uji before-after dari CSV.
- `laporan/c501-aisya/buat_before_after.py hari_mati.csv hari_aktif.csv` → `before_after_uji.json` + `gambar/as_before_after_uji.png`.
  Hari EMS mati = semua kanal MANUAL OFF; hari EMS aktif = semua kanal AUTO. **Cuaca tidak dipakai** (PLTS 50 Wp): indikator
  relatif terhadap waktu surplus hari itu: T_s (menit limit), T_b (limit & semua kanal mati), η = (T_s − T_b)/T_s, energi beban
  AUTO dipasok PV (Σ ac_w_rata/60 saat AUTO menyala & arus aki ≥ 0), energi dari aki (Σ |V·I|/60 saat AUTO & arus < 0), jumlah
  pindah relai saat AUTO. `isi_bab5_lain.js` memakai JSON itu bila ada, selain itu sel [ISI].
- Laporan C-501 Aisya: basis ekonomi = Juli 2026 **Metode B** (36,19 kWh/bulan, sama dengan 1.1.2 Zhafran) × 12 = 434 kWh/tahun
  (Rp627.398); S5 payback 1,8 th, NPV₈ Rp2,96 jt, IRR 57 %; pembanding 12 bulan aktual ±62 kWh/th. RAB realisasi per bagian
  (pola ZEPHIRUS, Rp0 untuk pinjaman/layanan gratis), Lampiran nota dihapus; Lampiran F = tangkapan website (login galat
  dengan surel disamarkan, mode gelap, ponsel, log kejadian, EMQX). Tabel 5.1: semua fitur Berhasil (uji ulang 18 Nov).
  Teks proteksi disesuaikan: proteksi melepas kanal AUTO saja, MANUAL tetap jalan.

### 7.95 Firmware Ivan 18 Nov malam digabung + banner membaca penyebab proteksi dari firmware (18 Nov 2026)

- `firmware/lsh_a02/lsh_a02.ino` = `firmware_a02 (2).ino` (Ivan, 18 Nov malam) + tambahan repo. Dari Ivan: proteksi butuh V
  mentah **dan** terfilter ≤ protV (atau SoC < 50 %) 6 s; bacaan INA226 di luar 9–16,5 V dibuang (`sampelStabil`, ±10 s
  stabil sebelum proteksi dinilai); pulih V ≥ protV + **0,3 V** (12,2 V) & SoC ≥ 55 % 60 s; proteksi hanya kanal AUTO;
  **putus keras MANUAL** V ≤ 11,5 V selama 20 s (`jalankanPutusManual`, tanpa kunci); status saat proteksi membawa
  `protSebab` ("V"/"SOC"), `protV`, `pulihV`, `pulihSoc`, `soc`. Dipasang ulang dari repo: akun di `rahasia.h`, aturan pompa
  90–98 % (`BATAS_MATI_SOC`), mode uji lewat `cmd/uji` + flag `uji` di status/telemetri/riwayat, ts milidetik.
  Belum dikompilasi di laptop Aisya (library ArduinoJson tidak terpasang); kompilasi di laptop Ivan.
- `firmware_a02 (3).ino` (Ivan, 18 Nov): file (2) + seluruh langkah `firmware/TAMBAHAN_UNTUK_IVAN.md` (ts milidetik, pompa
  90–98 %, flag `uji` telemetri/riwayat, teks proteksi). Logika = repo; beda hanya akun inline (repo: `rahasia.h`), `cmd/uji`
  MQTT, dan flag `uji` di status. Sudah di-upload Ivan ke ESP32. `rahasia.h` lokal Aisya = akun di file Ivan (Wi-Fi hotspot Ivan).
- Dashboard: `Status.protInfo` dari status firmware; `ProtectionBanner` memakai penyebab & syarat pulih dari firmware
  (cadangan: hitung sendiri dengan PULIH_DV 0,3) dan menulis batas putus MANUAL 11,5 V.
- `buat_before_after.py satu_hari.csv --bagi HH:MM`: satu hari dibagi sesi EMS mati / EMS aktif (pengganti uji 2 hari).
- Laporan Aisya: Tabel 1.6 = ringkasan Juli 2026 saja; RAB realisasi = dua tabel per sumber dana (DTETI, lainnya) seperti
  lampiran reimbursement, subbagian per bagian sistem, baris kuning dihapus; Tabel 4.5 + baris pompa+pemanas+LED (taksiran)
  dan alasan tidak ada kombinasi lain (AUTO bertingkat menurut prioritas firmware); [CEK] protV diganti: dashboard tidak
  mengirim topik config.
- **Keputusan tim 18 Nov 2026:** uji before-after (Tabel 5.3) TIDAK memakai purwarupa (tidak bisa melihat surplus matahari
  asli); JDSS EMS dipasang langsung di beban rumah studi kasus. Laporan Aisya: 5.1.11 berisi tabel 4 baris [ISI] dan
  gambar kosong (kedua versi docx); `buat_before_after.py` tetap ada untuk data purwarupa bila kelak dibutuhkan.

### 7.97 Basis data Juli 2026 untuk laporan dan menu Rumah dashboard (19 Nov 2026)

Permintaan Aisya: laporan C-501 tidak menyebut data 12 bulan; dashboard yang memakai data 12 bulan diganti pola Juli 2026
yang dianggap berlaku setahun. Proyeksi tetap diberi label proyeksi (bukan data terukur setahun).
- Laporan (Bab 1, Bab 4 Aisya, Catatan Revisi, referensi i-2): basis Juli 2026 x 12 = 434 kWh/th; sensitivitas S5 kini per
  jumlah bulan per tahun berpola seperti Juli (12/9/6/3/2/1 bulan: payback 1,8/2,5/3,8/8,6/14,9/53,9 th; batas umur modul
  115 kWh = 3,2 bulan). Indeks awan & validasi NASA dihitung ulang hanya Juli (28 hari: 21 cerah, 7 berawan; r NASA 0,84;
  r ERA5 -0,08). Contoh indeks awan memakai 1 Juli 2026. S2 memakai produksi Juli x 12.
- Gabungan: revisi teks Ivan/Heikmal di BAB_01 lewat skrip/revisi_juli_gabung.py. Bagian Heikmal di Bab 4.1-4.2, Bab 6,
  Lampiran A, Intisari, Ringkasan Eksekutif masih memakai 180 kWh/data 12 bulan (menunggu keputusan tim).
- Dashboard: data/beban-aki-juli.csv dan data/beban-aki-perjam-juli.csv (dari dess-bersih.csv Juli 2026, 8.590 sampel).
  BebanAkiDess: 12 bulan = rata-rata Juli (label "Proyeksi pola Juli 2026"), per jam = Juli; CuacaSetahun hanya hari Juli,
  grafik bulanan = rata-rata Juli; Simulasi Beban: konsumsi bawaan 17,2 kWh/hari dan profil "Rumah Dess · Juli 2026".
  Hari contoh Simulasi Beban (29 Agu 2026) belum diganti.

### 7.98 Basis Juli 2026 untuk bagian anggota lain, slide, dan hari demo (19 Nov 2026)

- Gabungan C-501: Bab 4.1–4.2, Bab 6 (6.1.2, Tabel 6.1, emisi 6.3.2, kesimpulan), Lampiran A (R5–R8, R13, R14, B6), Intisari, dan Ringkasan Eksekutif memakai proyeksi Juli 2026 × 12 = 434 kWh/th (payback 1,8 th, NPV8 Rp2,96 jt, emisi ≤ 289 kg CO2/th). Revisi diterapkan otomatis oleh `laporan/c501-gabungan/skrip/revisi_heikmal.py`; skrip gagal bila teks draf lama berubah.
- Presentasi: `laporan/c501-presentasi/PPT_C501_A-02_basis-Juli.pptx` (file terpisah; berkas PPT milik Aisya tidak ditimpa). Tabel A3 memakai sensitivitas 2/3/6/12 bulan seperti Juli; keputusan ke pembimbing diganti menjadi pilihan biaya modul C0.
- Dashboard: hari demo grafik harian dan Simulasi Beban diganti dari 29 Agu 2026 ke 1 Jul 2026 (`data/dess-demo-5menit.csv`, `TANGGAL_DEMO` di `GrafikHarianDess.tsx`).
- ~~**Keputusan tim 19 Nov 2026: C0 = Rp1.369.740**~~ (digantikan 7.100: versi Overleaf tim memakai Rp1.001.910) (RAB modul kendali rumah satu kanal kontaktor, Subbab 4.4.3), menggantikan Rp1.050.000 C-251. Basis Juli × 12: payback 2,4 th (terdiskonto 2,5), NPV8 Rp2.639.842, IRR 43 %, B/C 2,93; kurtailmen minimum agar payback ≤ 8 th = 144 kWh/th (±4,0 bulan seperti Juli); kriteria C-251 payback ≤ 2 th butuh 507 kWh/th sehingga **belum tercapai**. Diterapkan di `hitung_ekonomi.py` (s5_inv), Bab 1, Bab 4, Bab 6, Lampiran A R9/R13, Intisari, dan slide.

### 7.99 Laporan C-501: Overleaf menjadi naskah induk, lampiran dihapus (19 Nov 2026)

- Tim mengedit langsung di Overleaf (judul final, catatan revisi, Bab 1, Bab 3, Bab 4). Pembaruan dibuat dengan **merge 3 arah** (basis = commit 100ac52 yang diunggah ke Overleaf, versi tim = unduhan sumber Overleaf, versi lokal = revisi Juli/C0); 17 konflik Bab 1 diselesaikan dengan teks tim + angka C0 baru.
- **Mulai sekarang naskah induk = Overleaf.** Jangan menimpa Overleaf dengan keluaran `skrip/gabung.py` (dari draf .docx); perubahan berikutnya dibuat di atas unduhan sumber Overleaf terbaru. `laporan/c501-gabungan/thesis/` sekarang = versi Overleaf hasil merge.
- Lampiran dihapus: templat C-501 (Dokumen_C501.pdf) dan contoh C-501 (F07, ZEPHIRUS) berakhir di REFERENSI. Lampiran A (asumsi) -> kolom Asal Tabel 6.1 memakai nomor subbab; Lampiran C (tabel butir wawancara) -> akhir 1.1.1; Lampiran D (pembagian tugas) -> Subbab 4.5 baru; Lampiran E (tangkapan layar) -> Bab 5 setelah Tabel hasil uji dashboard. Rujukan "log Lampiran 1/2/3" diganti.
- Referensi: 9 entri internal tim hilang di Overleaf (106 sitasi [?]) dikembalikan. S2 memakai produksi Juli × 12 = 7.911 kWh/th (sebelumnya 7.775 dari data lama), rugi ±Rp3,18 juta/th.
- Berkas untuk diunggah ke Overleaf: `laporan/c501-gabungan/untuk_overleaf/` (9 .tex + 2 PNG, lihat README). PDF hasil: 167 halaman, 0 sitasi [?].

### 7.100 Laporan C-501: versi tim Overleaf dipakai, C0 Rp1.001.910, lampiran tetap (19 Nov 2026 malam)

- Tim merevisi sendiri di Overleaf (zip `revisi_19Nov (3)`) tanpa mengunggah `untuk_overleaf/` versi 7.99. **Aisya memutuskan memakai versi tim**: C0 = **Rp1.001.910** (RAB modul tiga kanal, relai 30 A menggantikan kontaktor, tegangan aki dibaca dari inverter; Tabel 4.10 Subbab 4.4.3), semua angka ekonomi **per bulan** basis Juli 2026: manfaat bersih Rp47.609/bulan, payback 21,0 bulan (terdiskonto 22,3), NPV96 Rp2.642.349, IRR 4,69 %/bulan, B/C 3,64; impas dalam umur bila >= 26 % bulan (±3,1 bulan/tahun); kriteria C-251 payback <= 24 bulan tercapai bila >= 88 % bulan. Lampiran A–D tetap (tidak wajib, tetapi boleh).
- Perbaikan di atas versi tim: 9 referensi internal dikembalikan (124 sitasi [?]), kurung Revisi_00, path flowchart, data 12 bulan di Bab 4/Bab 5 diganti Juli 2026, rujukan Lampiran C/E dan "log Lampiran 3", grafik a_01/a_02 tanpa "seperti Juli" (a_02: perkiraan 2 bulan 176 bln, 6 bulan 45 bln, 1 tahun 21 bln). Skrip: `laporan/c501-gabungan/skrip/overleaf/perbaiki_versi_tim.py`, `grafik_versi_tim.py`.
- `laporan/c501-gabungan/thesis/` = versi tim + perbaikan (LAMPIRAN.tex kembali dipakai). Berkas unggah: `untuk_overleaf/` (7 .tex + 2 PNG). PDF 176 halaman, 0 [?].
- Perbaikan lanjutan: versi tim memuat lagi gambar lama a_03 ("data inverter 1 tahun"), a_13 (29 Agustus), a_14 (267 hari) dan teks indeks awan 299/267 hari, musim hujan Nov–Feb, hari Simulasi Beban 29 Agustus; semuanya dikembalikan ke versi Juli 2026 (`perbaiki_versi_tim2.py`). `untuk_overleaf/` kini 7 .tex + 5 PNG. z_02 versi tim (flowchart lebih rapi) dipakai.
- Slide `laporan/c501-presentasi/PPT_C501_A-02_basis-Juli.pptx` (44 slide) disinkronkan dengan versi ini: judul final, DPA Dr. Ir., ekonomi per bulan (S5 Rp1.001.910, 21 bulan, NPV96 2,64 jt, IRR 4,69 %/bulan, B/C 3,64), diagram blok & slide baru diagram alir, A2 arus kas per 12 bulan, A3 Tabel 1.12, A6 RAB tiga kanal. Gambar slide diambil dari `laporan/c501-gabungan/fig`. Skrip: `skrip/overleaf/deck_tim.py` (mengubah isi_deck.py di scratchpad).
- Penulisan matematis: 42 persamaan Bab 1–6 yang tadinya teks di `\parbox` (hasil konversi Word) ditulis ulang dalam math mode; variabel di kalimat jadi math inline; persamaan dioda (2.1) dibetulkan (`skrip/overleaf/matematika_latex.py`).
- Istilah sensitivitas: "x % bulan seperti Juli" menjadi "jumlah bulan kurtailmen per tahun" (3/6/9/12 bulan; impas +-3,1 bulan, NPV >= 0 +-3,8, kriteria C-251 +-10,6) di laporan dan slide; basis Juli 2026 tetap disebut terbuka; Langkah 3b dipertegas (`istilah_skenario.py`, `deck_istilah.py`).
- **PDF dan PPT tidak di-push ke GitHub** (permintaan Aisya 19 Nov 2026): `laporan/**/*.pdf` dan `*.pptx` di .gitignore, kecuali `Logo_UGM.pdf`. File tetap ada di laptop.
- Revisi pembimbing 20 Nov 2026: judul aktif/pertanyaan menjadi frasa benda; Subbab 1.2 (definisi problem) ditulis ulang agar mengalir; tabel tegas (garis 0,7 pt di main.tex, header abu 0.82, teks rata kiri, angka rata kanan, kolom pendek di tengah); catatan revisi V.0.1 (Revisi_01.tex, dipanggil dari HalamanAwal.tex karena halaman revisi bawaan kelas diganti tim; NoRev 01). Skrip `skrip/overleaf/judul_definisi_tabel.py`. `untuk_overleaf/` kini berisi set lengkap semua .tex.
- Belum sinkron: draf Aisya (`laporan/c501-aisya`, masih Rp1.369.740 per tahun).

### 7.101 Laporan C-501: analisis alternatif dipindah ke Bab 3 (20 Nov 2026)

- Dasar: unduhan Overleaf `revisi_19Nov (3) (1).zip` (tim menulis ulang Bab 1, menambah `zh_alur_metodeB.png`, V.0.1 ditaruh di `Revisi_00.tex`; `Revisi_01.tex` tidak dipakai lagi).
- **DIBATALKAN 20 Nov 2026 sore (keputusan Aisya): Subbab 1.5 tetap di Bab 1.** Skrip pemindahan tetap disimpan tetapi tidak dipakai. Rencana lama: Subbab 1.5.1–1.5.5 pindah ke Bab 3: 3.1 Alternatif Solusi dan Cara Kerjanya (basis + cara kerja/algoritma S1–S6), 3.2 Analisis Ekonomi Alternatif (label `sec:1.5` ikut pindah ke sini), 3.3 Seleksi dan Keputusan Solusi (matriks kualitatif, penyaringan 3 syarat wajib: legal, manfaat bersih > 0, tidak menguras baterai -> S2, S3, S4 gugur; matriks berbobot S1 2,85 / S5 4,80 / S6 2,75 (kriteria = 4 parameter ukur Tabel 3.7 + kelayakan pengerjaan; Baik = 4–5, Sedang = 3, Buruk = 1–2); keputusan S5). Bab 1.5 = Kelayakan dan Sasaran Proyek. Metode lama Bab 3 menjadi 3.4–3.9. Skrip `skrip/overleaf/pindah_15_ke_bab3.py`.
- Gambar a_01, a_02, a_03, a_13, a_14 di Overleaf masih versi lama; harus diunggah dari `untuk_overleaf/fig`.
- Perlu keputusan tim: nama asli Narasumber 1 kini tertulis di Bab 1 (sebelumnya disamarkan atas permintaan narasumber, Tabel 1.5); diagram `zh_alur_metodeB.png` menulis "30 hari" (Juli = 31 hari); nomor revisi di pengesahan masih 00 padahal ada V.0.1.

### 7.102 Jeda kendali dashboard → relai diukur dari kode (1 Des 2026)

- `src/services/jedaKendali.ts` (baru): jeda = t_status − t_kirim, keduanya `performance.now()` di peramban. t_kirim saat
  perintah MANUAL ON/OFF diterbitkan; t_status saat pesan `status` ESP32 tiba dengan kanal itu MANUAL dan `on` sesuai
  perintah. Pulang-pergi peramban → EMQX → ESP32 → relai → EMQX → peramban, jadi batas atas jeda dashboard → relai; tidak
  perlu sinkron jam. Tanpa balasan sesuai dalam 10 s = gagal. Statistik 100 perintah terakhir (rata-rata, P95, min–maks).
- Hanya saat `state.sumber === "mqtt"` (admin/anggota ke ESP32 asli). Kartu **Jeda Kendali Dashboard → Relai** di bawah
  tiga kanal halaman Kontrol Beban (tombol Salin data dan Reset), tidak tampil untuk tamu.
- **Belum diukur di alat.** Cara uji: ESP32 menyala dan online, login admin/anggota, tekan MANUAL ON lalu MANUAL OFF
  bergantian ≥ 20 kali per kanal (beri jeda ±2 s), catat rata-rata dan P95. Angka ini menggantikan 0,09 s (stopwatch) di
  laporan C-601 setelah diukur.

### 7.103 Halaman Rumah 4,95 kWp hanya Juli 2026 (12 Des 2026)

Aisya: halaman Rumah cukup menampilkan data Juli 2026 yang dipakai di laporan.
- `BebanAkiDess`: grafik dan tabel per bulan (Jan–Des) dihapus. Tersisa angka ringkas rata-rata harian Juli 2026, grafik
  daya per jam, dan tegangan aki per jam. Label "Juli 2026".
- `CuacaSetahun.tsx` → `CuacaJuli.tsx`, judul **Cuaca Juli 2026: Inverter vs Satelit NASA**: kecerahan langit dan hujan
  per hari tanggal 1–31 Juli, plus sebaran k vs rasio cerah NASA (r Pearson). Data dari `data/pembanding-juli-2026.csv`
  (baris Juli `pembanding-harian.csv`), jadi berkas lengkap tidak ikut dimuat dashboard.
- Menu atas Rumah: "Cuaca Juli 2026" (jangkar `#cuaca-juli`). Keterangan halaman tidak lagi menyebut proyeksi.

### 7.104 Data di repo hanya Juli 2026 (12 Des 2026)

Aisya: data di GitHub cukup Juli 2026, sama dengan laporan.
- `data/indeks-langit-15menit.csv` dan `data/profil-langit-bulanan.csv` dipangkas menjadi baris Juli 2026.
  `pembanding-harian.csv`, `beban-aki-bulanan.csv`, `beban-aki-perjam.csv`, `ringkasan-harian.csv` dihapus (versi Juli:
  `pembanding-juli-2026.csv`, `beban-aki-juli.csv`, `beban-aki-perjam-juli.csv`). Salinan lengkap di
  `C:\capstonersip-data-lengkap\` (luar repo).
- `tools/profil-langit-inti.mjs` `tanggalData`: tanggal di bulan mana pun memakai hari Juli dengan nomor tanggal terdekat
  (dicari sampai ±6 bulan). Riwayat/replay/ESP32 palsu untuk tanggal Desember tetap jalan.
- Disimpan di laptop saja (`.gitignore`): `data/*.py`, skrip penyusun laporan (`laporan/c501-aisya/`,
  `laporan/*/skrip/`), `docs/analisis-waktu-tunggu.md`, `docs/analisis-data-dess.pdf`, poster 2, `docs/integrasi-sistem.pdf`,
  zip Overleaf C-501. Gambar `a_14.png` (tidak dipakai laporan) dihapus.
- Laporan: Tabel rumah studi kasus Bab 1 (C-501 & C-601) menulis "*Back-to-grid* diatur 49--50 V selama Juli 2026".

## 8. Keputusan penting

- Dokumen acuan terbaru: **Rangkuman 2 (6 Okt 2026)** dan panduan dashboard v2. Roadmap lama (10 Sep 2026: PZEM-004T, Blynk, sistem 48 V) **sudah tidak dipakai**.
- Tanpa Supabase. Firebase Realtime Database, bukan Firestore.
- `docs/Progress.pdf` (±25 MB) tidak diunggah ke GitHub; dibagikan lewat Google Drive (13 Okt 2026).
- MQTT untuk realtime, Firebase untuk yang harus tersimpan.
- **Broker MQTT: EMQX Cloud Serverless, bukan HiveMQ** (13 Okt 2026, dipilih Aisya). Alasan: HiveMQ
  Serverless Free pensiun 31 Des 2026 dan cluster baru tidak bisa dibuat; yang tersisa hanya Starter
  (uji coba 15 hari, lalu berbayar). EMQX gratis 1 juta session-menit + 1 GB lalu lintas per bulan,
  tanpa kartu kredit, Spend Limit 0. Desain topik MQTT tidak berubah. Tutorial:
  `docs/tutorial-bagian-4-emqx.md`. Kabari Ivan dan Zhafran.
- **Keputusan load shifting di firmware memakai SoC** (Aisya, 4 Nov 2026, 7.41): SoC ≥ 95 % + aki tidak menyuplai → nyala; SoC < 80 % → lepas; tegangan hanya cadangan (sebelum SoC terkalibrasi & pengaman 12,0 V).
- **Firmware yang dipakai = versi Aisya 4 Nov 2026 (7.52)**, menggantikan 7.41/7.46: nyala bila aki PENUH (sinkron) & tegangan
  ≥ float − 0,1; lepas bila SoC < 90 % atau V < **12,7 V** (sempat 12,0 V di 7.57, dikembalikan 7.59 atas keputusan Aisya); SoC coulomb counting +
  Peukert; kapasitas tetap 27 Ah.
- **Password admin Firebase tidak diganti** (keputusan Aisya, 19 Okt 2026).
- **Demo proteksi beban lebih** (masukan dosen, 3 Nov 2026, 7.25): skala **1 : 99** dari rasio panel 4.950 Wp ÷ 50 Wp untuk
  daya & energi; logika dijalankan **dashboard** (browser admin) lewat perintah MANUAL biasa, firmware tidak diubah.
- **QR "Buka di HP"** dibuat Aisya sendiri dari situs QR gratis yang mengarah ke https://lsh-a02.vercel.app; tidak dibuat di dashboard.
- **Expo memakai charger aki, bukan panel** (Aisya, 20 Okt 2026), dengan strategi **A + B**:
  **A** = charger berperan "matahari siang" pada alat ASLI (real-time, tidak bisa dipercepat), keputusan CSTC
  dipercepat lewat Pengaturan → waktu tunggu 15–30 s. Syarat: arus charger ±2–3 A (mirip Imp panel 2,75 A),
  `float_v` = float charger, charger dipasang di BUS (titik keluaran SCC) supaya arusnya lewat shunt INA226.
  **B** = cerita matahari/musim/awan lewat mode **Request** (7.16: seluruh dashboard memutar cuaca asli Dess, bisa
  dipercepat, bertanggal), dimulai dari Simulator halaman Otomatis (header kini Langsung | History, 7.26).
  Langkah di `docs/checklist-expo.md`.
- **INA226 #2 + shunt #2 tidak dipakai** (keputusan kelompok, 3 Nov 2026, 7.29): daya sumber tidak diukur; demo
  charging memakai INA226 #1 (kartu Pengisian Aki: arus/daya aki, SoC).
- **SoC dari coulomb counting firmware (INA226), bukan PZEM** (masukan pembimbing, 3 Nov 2026, 7.27): PZEM-004T di sisi
  AC dan PZEM-015 tidak dibaca ESP32. SoH = kapasitas terukur ÷ 27 Ah (uji kapasitas) + hambatan dalam dari loncatan
  arus relai. Demo charging expo = charger di BUS + kartu Pengisian Aki; tanpa perkiraan "penuh dalam X menit".
- **Tanpa forecasting** (Aisya, 28 Okt 2026): dashboard tidak menampilkan prediksi beban/SoC/PV; replay memakai cuaca
  terukur Dess + keputusan CSTC v2. Gaya replay & mode gelap mengikuti permintaan kelompok (7.15).
- **Satu pilihan waktu Langsung/Historis** untuk semua grafik; Historis memakai riwayat alat bila ada, selain itu
  simulasi Dess; kartu & kontrol tetap kondisi sekarang dan tetap aktif (Aisya, 20 Okt 2026; SPEC 7.8).
- **Riwayat simulasi disimpan di CSV** (`hasil-simulasi/`, lokal), bukan Firebase; dashboard memberi **badge jam
  simulasi** terpisah dari jam asli (keputusan Aisya, 19 Okt 2026).
- **Hosting: Vercel Hobby (gratis)**, tim memakai **npm**; `pnpm-lock.yaml` dihapus 19 Okt 2026 (disetujui Aisya).
- Keterangan kartu MANUAL (19 Okt 2026): "Mode manual: kanal ini tidak akan dinyalakan atau dimatikan otomatis.
  Hanya proteksi aki (≤ v_proteksi) yang tetap bisa mematikannya." Sengaja dipertahankan sebagai pengingat.

- **Jendela operasi = rata-rata setahun data Dess: 07.30–15.45** (keputusan Aisya, 20 Okt 2026). Dari 299 hari
  lengkap, profil daya PV rata-rata (dinormalisasi ke 50 Wp): **≥ 10 W (= daya LED, beban terkecil) pukul 07.30–15.45**,
  dan rentang yang sama memuat **90 % energi panel harian (5–95 %)**. Simulasi purwarupa CSTC v2 setahun (314 hari,
  tunggu 600 s): jendela lama 09.00–15.30 menyelamatkan 80 % energi terbuang (13,3 perpindahan relai/hari), **07.30–15.45
  → 81 % (13,9/hari)**, 08.00–16.45 → 84 % tetapi aki lebih banyak dikuras beban (27,9 vs 23,5 Wh/hari). Rata-rata
  kurtailmen rumah Dess 14.33–16.47 **tidak dipakai** untuk purwarupa: aki 12 V purwarupa penuh jauh lebih awal
  (simulasi: `limit` pertama rata-rata 10.08), sehingga jendela 14.30–16.45 hanya menyelamatkan 10 %.
- **Data ESP32 asli disalin per menit di browser** (4 Nov 2026, 7.39) supaya grafik tetap jalan bila riwayat Firebase
  belum/gagal ditulis firmware; data ESP32 palsu tetap tidak disimpan di mana pun.
- **Data rumah user dipisah dari menu purwarupa** (Aisya, 5 Nov 2026, 7.61): data inverter Dess 4,95 kWp (skala asli) hanya di
  halaman **Rumah PLTS 4,95 kWp**; Pantau/Kendali/Riwayat Data hanya untuk purwarupa 50 Wp. Data Dess yang sudah diskalakan
  1 : 99 untuk demo purwarupa boleh tetap di Simulasi Beban.
- **Dua meter daya, dua fungsi** (Aisya, 20 Okt 2026): PZEM-015 = layar DC di pintu box (shunt sama dengan INA226),
  PZEM-004T + CT = daya AC beban yang dibaca ESP32. Keduanya terpasang dan aktif. **PZEM-015 tidak dipakai dashboard maupun
  sistem** (Aisya, 5 Nov 2026, 7.62): SoC di layarnya berbeda dari coulomb counting firmware, jadi tabel pencocokannya dihapus.
- **Pengaturan = Prioritas Kanal, Tarif Listrik, Status Logika (SoC), Rumus SoC** (Aisya, 5 Nov 2026, 7.62/7.63). Aturan kendali
  (float, waktu tunggu, ambang SoC/tegangan) tetap di firmware; sumber pengisian selalu panel surya; dashboard selalu hanya
  menghitung data alat asli (sakelar data uji dihapus).
- **Simulasi Cara Kerja Alat = simulasi penuh, bertahap** (Aisya, 5 Nov 2026, 7.69–7.72): kurva contoh tanpa tanggal, tidak
  membaca nilai alat; selama PENUH (SoC ≥ 98 %) beban ditambah 1 per 10 menit (1 → 1+2 → 1+2+3, sejak 7.73); di bawah 98 %
  dilepas sampai tersisa beban 1; beban 1 dilepas saat SoC < 90 %.
- **Batas lepas SoC 90 % berlaku di semua mode** (Aisya, 5 Nov 2026, 7.70): firmware normal, firmware mode uji, dan simulasi.
- **Logika kendali hanya di firmware** (catatan Aisya, 5 Nov 2026, 7.64): dashboard tidak mengirim config/prioritas dan tidak
  menebak keputusan; yang boleh dari dashboard hanya kontrol manual dan simulasi dari riwayat data. Filter MA/EMA tidak dipakai di dashboard.
- **Energi dialihkan = daya terukur PZEM-004T** (Aisya, 6 Nov 2026, 7.73/7.74): total saja, tidak dipecah per beban; dihitung
  pada menit semua relai yang menyala berstatus AUTO.
- **Tanpa angka daya per beban** (Aisya, 5 Nov 2026, 7.63): PZEM-004T hanya mengukur total; membagi total menurut rating watt
  tanpa memperhitungkan lama menyala tidak benar, jadi tidak ditampilkan di Kontrol Beban.
- **Menu purwarupa = Beranda, Kontrol Beban, Riwayat Data, Tentang, Pengaturan** (Aisya, 5 Nov 2026, 7.62), tiap menu berisi
  daftar bagian halaman. Sejak 7.66 (Aisya): Beranda, Kontrol Beban, Riwayat Data, **Simulasi Beban**, Pengaturan; Tentang dihapus.

## 9. Belum diputuskan / perlu dikonfirmasi

- **Waktu tunggu `waitSec`: rekomendasi 300 s (Claude, 22 Okt 2026; menunggu persetujuan tim).** `docs/analisis-waktu-tunggu.md`:
  purwarupa setahun 60 s → 86 % terselamatkan / 58,8 perpindahan relai per hari, **300 s → 83 % / 24,0**, 600 s → 81 % / 13,9
  (60 → 300 s hanya ±Rp 2.100/tahun); expo charger 2,5 A 8 jam: 60 s → 62 perpindahan, 300 s → 16, 30 s → 154 (terlalu
  berisik); rumah tangga (68 episode kurtailmen Dess, median 72 menit): 300 s kehilangan 5,7 % waktu kurtailmen (±Rp 15 rb/th)
  dan memenuhi jeda ≥ 3–5 menit motor/kompresor, 60 s tidak. Saat presentasi ke juri: **60 s sementara** (bukan 15–30 s
  seperti rencana strategi A di bagian 8), lalu kembali ke 300 s. Setelah tim setuju: ubah bawaan ESP32 palsu/firmware/dashboard.

- **Poster A3 pendukung X-Banner (4 Nov 2026, Claude):** banner cetak `X-Banner_A-02_CETAK_60x160cm` menulis lepas beban
  "SoC < 90 % atau < 12,7 V 6 s" dan nyala "13,5 V selama 60 s", sedangkan firmware repo (7.41) nyala SoC ≥ 95 % + arus
  ≥ −0,1 A, lepas SoC < 80 %, pengaman 12,0 V. Filter INA226 versi Aisya (AVERAGE_256 ≈ 2,13 s, EMA α 0,3/0,1, histeresis
  0,15 V) **belum ada di repo** (repo: AVERAGE_16 × 1,1 ms, tanpa EMA). Samakan angka di poster dengan firmware yang
  benar-benar di-flash, lalu salin firmware itu ke `firmware/lsh_a02/`.
- **Data Dess untuk simulator:** rentang data **1 Agu 2025 – 31 Agu 2026** (Aisya, 19 Okt 2026). Catatan lama
  "Dess tidak pernah mencapai aki penuh" **keliru** (salah membaca "Battery Capacity %", lihat 5.3): menurut
  `analisis-data-dess.pdf` aki penuh pada **44 dari 299 hari lengkap (15 %)**, total 99 jam; **Juli 2026** paling
  banyak (12 hari penuh, 27 % kurtailmen setahun). Aki mulai penuh pukul **12.41–16.43 (median 14.43)**: jendela
  surplus ±2 jam sore. Untuk simulator purwarupa, yang diambil dari Dess adalah **bentuk kurva PV/awan per bulan**,
  bukan SoC rumah. Grafik 18 Okt 2026: daya PV berarti ±08.30–15.30, tegangan PV ±120 V sejak 04.44 adalah cahaya
  fajar (daya ≈ 0) → **jangan menilai jendela dari tegangan PV**.
- ✅ **Terjawab 20 Okt 2026: jendela 07.30–15.45** (rata-rata setahun, bagian 8). Catatan lama:
- **Jam selesai jendela operasi (19 Okt 2026):** jendela 09.00–15.30 cocok dengan jam PV kuat,
  tetapi data 1 tahun menunjukkan kurtailmen **baru dimulai median 14.43, kadang sampai 16.43**, sehingga 15.30
  memotong sebagian besar kurtailmen. Usul Claude: pertimbangkan `jam_selesai` ±16.30–17.00 (CSTC tetap hanya
  menyala saat `limit`, jadi risiko menguras aki kecil). Bisa diubah di Pengaturan tanpa flash ulang.
- **Landasan masalah & angka proposal (PERLU KEPUTUSAN TIM):** `analisis-data-dess.pdf` menyarankan landasan masalah
  diganti ke sistem dengan rasio produksi/beban ≥ 1,2 (kelas off-grid seperti purwarupa 12 V), Juli 2026 sebagai
  contoh nyata, dan angka kurtailmen 936 kWh/th, "BMS 68 %", cut-off, serta ekonomi (payback, NPV, IRR) dikoreksi.
- ~~TUGAS TERTUNDA ringkasan per bulan~~: **sebagian besar sudah dijawab `analisis-data-dess.pdf`** (19 Okt 2026).
- ✅ **Terjawab 20 Okt 2026 oleh CSTC v2 (bagian 4)**; dua butir di bawah disimpan sebagai riwayat analisis.
- **Temuan simulasi CSTC (17 Okt 2026, untuk Zhafran):** aturan 2 ("I ≥ 0 → coba kanal berikutnya")
  membuat kanal **nyala-mati berulang** tiap waktu tunggu bila daya kanal berikutnya lebih besar dari
  sisa surplus (mis. pemanas 25 W saat surplus ±10 W): ON → kuras → OFF → I ≥ 0 → ON lagi. Usulan
  histeresis: coba kanal berikutnya hanya bila `I × V ≥ watt kanal berikutnya` (atau masih `limit`),
  dan/atau kanal yang baru dilepas karena `kuras` dikunci lebih lama (mis. 3× waktu tunggu). ESP32
  palsu sengaja tetap mengikuti aturan SPEC apa adanya sampai tim memutuskan.
- **Beban ringan atau berat dulu? (pertanyaan Aisya, 19 Okt 2026; kini digantikan CSTC v2):** saat `limit`, arus aki
  ≈ 0 sehingga **besar surplus tidak terukur**; menyalakan beban besar lebih dulu sering tidak muat → kuras →
  nyala-mati. Bukti uji 18 Okt: setelah pompa nyala, sisa surplus terukur hanya ±8–15 W, pemanas (25 W) selalu
  menguras ±20 W. ESP32 palsu kini punya `ATURAN=lama` (bagian 4 apa adanya, bawaan) dan `ATURAN=muat` (usulan):
  1. `limit` → nyalakan kanal AUTO **terkecil** yang belum menyala (seri → ikut prioritas);
  2. sudah ada yang menyala dan `I > 0` → kanal prioritas tertinggi yang **muat**: `V × I ≥ watt ÷ 0,9`;
  3. `kuras` → lepas prioritas terendah (sama), lalu kunci kanal itu **dan semua kanal ≥ wattnya** 3 × waktu tunggu.

  Hasil `npm run esp32-palsu -- --bandingkan` (model kasar, rata-rata 5 hari 08.30–16.00, SoC awal 80%, tunggu
  600 s, cuaca sama):

  | | Tanpa CSTC | Lama (SPEC) | Muat (usulan) |
  |---|---|---|---|
  | Energi surya terbuang (Wh/hari) | 167 | 6 | 17 |
  | Energi dipakai beban AUTO (Wh/hari) | 0 | 143 | 123 |
  | Energi diambil dari aki (Wh/hari) | 0 | 40,5 | 16,4 |
  | Relai nyala/mati otomatis (kali/hari) | 0 | 23,2 | 15,0 |
  | SoC aki pukul 16.00 (%) | 100 | 98 | 100 |

  Bacaan: **lama** menyerap surplus paling banyak (terbuang −96%) tapi pemanas nyala 10 menit / mati 10 menit
  sepanjang siang dan aki ikut menyuplai ±40 Wh/hari (siklus kecil aki). **Muat** sedikit kurang menyerap
  (terbuang −90%) tapi nyala-mati −35% dan pengambilan dari aki −60%; pemanas tidak dicoba lagi setelah terbukti
  tidak muat. Pilihan bergantung pada prioritas tim: serapan maksimum vs umur aki/beban dan perilaku yang tenang
  saat demo. Bagian 4 **belum diubah**.
- **Interval (diputuskan Aisya 20 Okt 2026):** MQTT telemetri tiap **2 detik**, riwayat Firebase tetap tiap **60 detik**
  (rata-rata 30 pembacaan). Estimasi kuota EMQX (1 GB/bulan): payload 2 s dengan kolom AC ±260 MB/bulan untuk ESP32
  + ±260 MB per layar dashboard yang terbuka 24 jam → aman untuk ESP32 + 1–2 layar, **jangan** biarkan banyak layar
  terbuka 24 jam. Firebase ±8,6 MB/bulan (kuota 1 GB tersimpan → ±9 tahun). Jangan simpan tiap 2 s ke Firebase.
- Dokumen lama (`panduan-membangun-dashboard.md`, Rangkuman 2) masih menyebut HiveMQ. Baca sebagai
  EMQX: browser `wss://<Address>:8084/mqtt` (bukan 8884), ESP32 tetap port 8883.
- **Daya beban kini terukur** lewat PZEM-004T (`ac_w`, 20 Okt 2026); `load_w` = `ac_w` ÷ 0,9. Daya panel (`pv_w`) tetap
  **taksiran** (`p` + `load_w` + P_idle), batas bawah saat SCC membatasi. Dashboard memakai nilai firmware bila ada,
  selain itu menaksir sendiri (7.3).
- **Tamu melihat data tiap ±60 detik** (dari Firebase), karena tamu tidak boleh membaca `rahasia/mqtt`. Kalau juri
  perlu realtime: buat akun MQTT ketiga khusus baca (ACL subscribe saja di EMQX) yang boleh dibaca tamu. Perlu keputusan.
- **Usulan "tombol awan" untuk expo (PERLU KEPUTUSAN Zhafran & Heikmal, 20 Okt 2026):** tombol di dashboard memutus
  charger sementara → kuras → CSTC melepas beban bergiliran → charger kembali → beban menyala lagi (siklus 3–5 menit).
  Usulan: relai **IN4** (saat ini **tidak dipakai**, GPIO 32 di PCB final) di kabel + DC keluaran charger, kontak **NC** (ESP32 mati/
  restart = charger tetap tersambung), dengan fuse. Kontrak usulan: `lsh/a02-demo/cmd/awan` web → ESP32
  `{"aktif":true,"durasi_s":120}` / `{"aktif":false}`; firmware **menyambung kembali sendiri** setelah `durasi_s`
  walau dashboard tertutup, hanya menerima saat `pengaturan/mode_demo` = true; `status` boleh menambah `"awan":bool`.
  Setelah disetujui: Claude membuat tombol dashboard (admin/anggota, 30 s / 1 / 2 menit) + dukungan ESP32 palsu.
- ✅ Pengaturan ke firmware: lewat MQTT `config` retained + Firebase (keputusan 20 Okt 2026, 5.1).
- ✅ Kontrak MQTT: firmware mengikuti SPEC 5.1 (keputusan 20 Okt 2026).
- Nilai kalibrasi alat asli (float SCC/charger, P_idle, η, derau arus): diukur dengan `docs/prosedur-kalibrasi.md`,
  hasil di SPEC 3.1.
- Tanggal expo.
- `docs/wiring_esp32.jpeg` rancangan lama (IN3 = "EV", IN4 = GPIO 32 "manual"). Yang berlaku: bagian 3 (PCB final,
  `docs/integrasi-sistem.pdf` Rev 1.0): PZEM-004T di GPIO 16/17, IN3 = LED, IN4 tidak dipakai.
- Nama beban: firmware lama menulis CH3 "EV Charger", proposal "pompa perkebunan"; yang dipakai **CH3 Lampu LED**
  (SPEC & maket). Maket/poster menulis inverter 500 W: **salah, yang benar 300 W** (koreksi di file maket).
- **Git LFS:** `.gitattributes` bawaan Figma Make menyimpan `*.png/jpg/jpeg/pdf` (dan aset biner
  lain) lewat Git LFS. Saat ini tidak ada gambar yang dipakai kode `src/`. Kalau nanti ada, aktifkan
  **Git LFS** di pengaturan proyek Vercel (Bagian 8), kalau tidak gambar tampil rusak.
- `docs/panduan-membangun-dashboard.md` menyebut contoh `data/dess-2026-10-05_06.csv`, tapi file itu
  belum ada di repo (baru skripnya). Jalankan `bersihkan_dess.py` pada Excel 5–6 Okt untuk membuatnya.

## 10. Lokasi dokumen pendukung (simpan di folder `docs/`)

`Rangkuman 2 - Sistem Load Shifting Otomatis.pdf`, `panduan-membangun-dashboard.md`,
`tutorial-dari-nol.md` (Bagian 4 diganti `tutorial-bagian-4-emqx.md`), `analisis-data-logger.md`, `prompt-figma-make.md`, daftar komponen
(`Progress.pdf`, ±25 MB, **tidak ada di repo** karena masuk `.gitignore`; minta ke Aisya / Google
Drive tim), `Sample Dashboard.jpg` (inspirasi tampilan),
`wiring_esp32.jpeg` (rancangan lama, lihat bagian 9), `serah-terima.md` (rangkuman untuk pindah akun /
sesi baru, 18 Okt 2026), `kontrak-firmware.md` (panduan firmware untuk Zhafran, 19 Okt 2026), `checklist-expo.md` (hari-H expo).
`analisis-data-dess.pdf` (analisis data Dess 1 tahun, 19 Okt 2026), `prosedur-kalibrasi.md` (kalibrasi alat asli,
20 Okt 2026), `analisis-waktu-tunggu.md` (pilihan `waitSec` skala purwarupa/expo/rumah tangga, 22 Okt 2026), `daftar-software.md` (rincian software & layanan untuk bab Alat dan Bahan laporan, 16 Nov 2026). **Dokumen kelompok yang disepakati (20 Okt 2026):**
`integrasi-sistem.pdf` Rev 1.0 (PCB final ↔ perangkat, PZEM-004T, CSTC v2), `panjang-kabel.pdf` Rev 1.2,
`gambar-kerja-dudukan-hemat-rev4.pdf` Rev 4.0, `maket/` (poster PDF, maket 3D `maket-load-shifter-offline.html` +
`.glb` via Git LFS; menulis inverter 500 W, yang benar 300 W). ZIP data Dess **tidak** di repo (nomor seri) dan akan
diganti data terbaru (mis. s.d. 31 Okt 2026) untuk expo: ulangi perintah di 5.3. Skrip:
`data/bersihkan_dess.py`, `data/profil_langit.py`, `data/bandingkan_satelit.py` (lihat 5.3). Firmware: folder `firmware/`.
`logo/` (usulan logo tim **A-02**, 20 Okt 2026, belum disepakati tim): `logo-a02.svg/.png` (latar transparan, untuk
latar terang) dan `logo-a02-gelap.svg/.png` (latar navy). Kaki huruf A = penyangga panel surya, angka 0 = aki penuh
3 segmen (3 kanal beban); warna sama dengan dashboard (navy #0B2545, biru #1E88E5, hijau #22C55E, oranye #F59E0B).
Revisi (permintaan Aisya, 20 Okt 2026): **A = rumah A-frame** bertembok oranye (kontras dengan huruf navy/putih) +
panel surya di atap (PLTS atap); **angka 2** dua pilihan: `pilihan-2-esp32` (jalur PCB + chip ESP32 = otak CSTC) dan
`pilihan-2-steker` (kabel berujung steker = relai menyalurkan ke beban), masing-masing SVG/PNG terang & gelap. Pilihan
akhir menggantikan `logo-a02*`.

## 11. Aturan memperbarui file ini

1. Setiap bagian tutorial selesai → ubah status di bagian 7.
2. Setiap keputusan baru → tulis di bagian 8, hapus dari bagian 9 bila terjawab.
3. Setiap perubahan bentuk data (MQTT, Firebase, CSV) → perbarui bagian 5 **dulu**, baru kode.
4. Tambah satu baris di Log Perubahan, lalu commit bersama perubahan kodenya.

## 12. Log perubahan

| Tanggal | Oleh | Perubahan |
|---|---|---|
| 13 Okt 2026 | Claude | SPEC.md dibuat dari Rangkuman 2, panduan v2, tutorial, analisis data logger, prompt Figma Make |
| 13 Okt 2026 | Claude | Instruksi "baca & perbarui SPEC.md" ditambahkan di atas CLAUDE.md dan AGENTS.md. Bagian 2: localhost 8443 berjalan, repo GitHub private sudah ada dan commit pertama sudah ter-push (rincian 7.1). Catatan wiring lama dan CSV contoh yang belum ada |
| 13 Okt 2026 | Claude | Bagian 3.1–3.4 selesai. Tambah `firebase/database.rules.json` dan `firebase/data-awal.template.json`; catatan bahwa peran disimpan di Realtime Database, bukan Authentication |
| 13 Okt 2026 | Claude | Bagian 3.5–3.8 selesai (4 akun, Import data awal, web app terdaftar, `.env.local`). Nama variabel di 6.5 disamakan dengan tutorial (`VITE_FB_*`) |
| 13 Okt 2026 | Claude | HiveMQ diganti EMQX Cloud Serverless (HiveMQ Serverless Free pensiun). Tambah `docs/tutorial-bagian-4-emqx.md`, tandai Bagian 4 lama sebagai arsip. Usulan interval telemetri 5 s (MQTT) / 60 s (Firebase) |
| 17 Okt 2026 | Claude | Bagian 4.1–4.3 selesai (project EMQX `capstone-a02`, broker `lsh-a02`, alamat broker di bagian 5). Tutorial 4.2 disesuaikan dengan console EMQX baru (menu EMQX Brokers) |
| 17 Okt 2026 | Claude | Bagian 4 selesai. Tambah rencana kerja tanpa ESP32 (bagian 7.0) |
| 17 Okt 2026 | Claude | Bagian 3 selesai (Rules Playground lulus). Pilihan bulan/interval data Dess dicatat sebagai belum diputuskan |
| 17 Okt 2026 | Claude | Bagian 5: login Firebase + peran (rincian 7.2), pasang `firebase@^13`. Catat tugas tertunda analisis Dess dan masalah dua lockfile |
| 17 Okt 2026 | Claude | Bagian 5 ✅. Tambah ESP32 palsu (`tools/esp32-palsu.mjs`, paket `mqtt`), rincian retain/QoS/`ts` di 5.1, temuan nyala-mati berulang CSTC di bagian 9 |
| 18 Okt 2026 | Claude | Tambah `docs/serah-terima.md` untuk migrasi ke akun Claude Code lain. ESP32 palsu belum di-commit dan belum diuji online (`.env.esp32` belum dibuat) |
| 18 Okt 2026 | Claude | ESP32 palsu lulus uji online. Bagian 6A: `src/services/sumberAsli.ts` (MQTT EMQX + Firebase), `mulaiData()`, Mode DEMO per browser, kejadian pengguna ditulis dashboard (5.1), rincian 7.3. ESP32 palsu mengikuti perubahan pengaturan |
| 18 Okt 2026 | Claude | Kontrak `status` (5.1) ditambah `want` opsional untuk kanal MANUAL; tanpa itu tombol Kontrol Manual menyorot MANUAL OFF padahal relai ON. ESP32 palsu mengirim `want`, dashboard cadangan `want = on` |
| 18 Okt 2026 | Claude | Bagian 6A ✅ diuji Aisya. Perbaikan isian angka Pengaturan (koma hilang) + pemeriksaan nilai sebelum simpan. Catat temuan grafik/jam untuk 6B dan rencana simulator matahari & musim (bagian 9) |
| 19 Okt 2026 | Claude | Bagian 6B kode: `jam.ts` (jam terpusat WIB + koreksi server), `riwayat.ts`, grafik Beranda & Riwayat Data dari Firebase, header jam berdetik + umur data. Rincian 7.4 |
| 19 Okt 2026 | Claude | Bagian 6 ✅ (6B diuji Aisya). Catatan keterbatasan timeline 1 baris/menit |
| 19 Okt 2026 | Claude | Bagian 8 ✅: Vercel Hobby `lsh-a02` (https://lsh-a02.vercel.app), `pnpm-lock.yaml` dihapus (disetujui Aisya), judul tab, domain di Firebase Auth, rincian 7.5. Keterangan kartu MANUAL diperjelas |
| 19 Okt 2026 | Claude | ESP32 palsu: `ATURAN=lama/muat` dan mode `--bandingkan` (tabel 3 skenario, cuaca berbenih). Analisis beban ringan vs berat + hasil di bagian 9, menunggu keputusan tim |
| 19 Okt 2026 | Claude | Tambah `docs/kontrak-firmware.md` dan folder `firmware/` (README, `rahasia.example.h`; `rahasia.h` & `.pio/` di-gitignore). Catatan ESP32 palsu vs asli tidak boleh bersamaan (5.1) |
| 19 Okt 2026 | Claude | Rules Firebase: validasi nilai `pengaturan` dan `kejadian` di server (5.2). Penjelasan sederhana CSTC di `kontrak-firmware.md`. Lulus uji REST (7/7) |
| 19 Okt 2026 | Claude | Expo memakai laptop, bukan TV (bagian 1, 6.2). Cek tata letak 1366×768 / 1536×730 |
| 19 Okt 2026 | Claude | Persiapan expo laptop (7.6): `docs/checklist-expo.md`, fitur "Layar tetap menyala" (`src/services/layar.ts`, sakelar di Pengaturan dengan status) |
| 19 Okt 2026 | Claude | "Layar tetap menyala" terbukti Aktif di Chrome laptop Aisya (7.6) |
| 19 Okt 2026 | Claude | Zoom grafik Riwayat (7.4). Keputusan: password admin tidak diganti, QR dibuat Aisya sendiri, undangan GitHub ke 3 anggota (bagian 8, 2.8) |
| 19 Okt 2026 | Claude | Temuan `analisis-data-dess.pdf` (data 1 Agu 2025–31 Agu 2026) masuk SPEC 2, 5.3, 9: "Battery Capacity %" bukan SoC, aki penuh 44 hari, kurtailmen ≤180 kWh/th; catatan lama "tidak pernah penuh" dikoreksi; jam selesai jendela & landasan masalah perlu keputusan tim |
| 19 Okt 2026 | Claude | Profil langit dari data Dess 1 tahun (`data/profil_langit.py` → 3 CSV) + validasi NASA POWER/ERA5 (`data/bandingkan_satelit.py`, r = +0,82). `docs/analisis-data-dess.pdf` masuk repo. Data mentah di `C:\capstone\data-dess\` (luar repo) |
| 19 Okt 2026 | Claude | Simulator matahari/musim/awan di ESP32 palsu (`SIMULASI=profil`, `tools/profil-langit.mjs`, 7.7): riwayat ke CSV `hasil-simulasi/` (keputusan Aisya), topik MQTT `simulasi` (5.1) + badge jam simulasi di dashboard. `--bandingkan` bisa dengan cuaca asli |
| 20 Okt 2026 | Claude | Pilihan waktu Langsung/Historis (7.8): grafik Beranda, Riwayat, replay Otomatis ikut satu tanggal; hari tanpa riwayat alat = simulasi purwarupa cuaca asli Dess. Inti profil langit dipisah (`tools/profil-langit-inti.mjs`) dan dipakai bersama ESP32 palsu & dashboard |
| 20 Okt 2026 | Claude | Keputusan expo A+B (charger sebagai matahari + cerita cuaca via Historis/Replay) di bagian 8; usulan tombol awan (IN4, `cmd/awan`) di bagian 9; langkah di checklist expo |
| 20 Okt 2026 | Claude | Sinkron dokumen kelompok (7.9): CSTC v2 di SPEC 4 + inti bersama (ESP32 palsu, twin, grafik historis), telemetri 2 s + PZEM-004T (5.1), topik `config`, pin PCB final (3), dokumen kelompok di `docs/` + `docs/maket/` (`*.glb` via LFS), panduan firmware diperbarui |
| 20 Okt 2026 | Claude | Uji `config` dashboard → ESP32 palsu lulus (Simpan, prioritas, retained setelah restart), 7.9 |
| 20 Okt 2026 | Claude | Tambah `docs/prosedur-kalibrasi.md` (10 langkah + lembar isian + uji fungsi CSTC v2) dan tabel hasil kalibrasi SPEC 3.1 |
| 20 Okt 2026 | Claude | Jendela operasi 07.30–15.45 dari rata-rata setahun data Dess (bagian 8, 7.10, angka `waitSec` setahun di bagian 4); kartu Pengukuran Listrik di Beranda (DC INA226/PZEM-015 + AC PZEM-004T), DEMO mengirim `ac_*` tiruan |
| 20 Okt 2026 | Claude | Grafik Produksi & Konsumsi: garis kursor jam:menit + penanda batas jendela interaktif (7.10) |
| 20 Okt 2026 | Claude | Usulan logo tim A-02 (panel surya + aki) di `docs/logo/` (SVG + PNG, versi terang & gelap), bagian 10 |
| 20 Okt 2026 | Claude | Revisi logo: A rumah A-frame + PLTS atap, angka 2 dua pilihan (ESP32 / steker) di `docs/logo/pilihan-2-*` |
| 20 Okt 2026 | Claude | Kartu Cuaca Setahun (Dess vs NASA: kecerahan, hujan, sebaran r = 0,82) di Riwayat Data (7.11); kolom `nasa_hujan_mm` di `pembanding-harian.csv` (5.3) |
| 22 Okt 2026 | Claude | Penanda perubahan kanal di Beranda: keterangan jenis·jam·alasan, sorot 5 detik, notifikasi pojok (7.12) |
| 22 Okt 2026 | Claude | Kartu Kinerja Load Shifting (sesi ini & sejak pertama; Wh/jam, kali/jam, Wh/hari; alat asli vs ESP32 palsu) di Beranda (7.13); ESP32 palsu menulis `palsu: true` (5.2) |
| 22 Okt 2026 | Claude | `docs/analisis-waktu-tunggu.md`: `waitSec` 30–900 s skala purwarupa, expo, rumah tangga; rekomendasi 300 s (+60 s saat presentasi juri), bagian 9 |
| 28 Okt 2026 | Claude | Grafik riwayat hanya data alat asli (pilihan per browser "Tampilkan data uji & simulasi", bawaan mati), cache Kinerja dibersihkan bila riwayat Firebase berubah, langkah bersihkan Firebase (7.14); checklist expo strategi B |
| 28 Okt 2026 | Claude | Mode terang/gelap (tombol header) dan replay Otomatis bergaya dashboard kelompok: jam simulasi, geser saat jeda, 1–16×, tanpa prediksi (7.15, 6.2, 8) |
| 28 Okt 2026 | Claude | Replay Otomatis: 00.00–24.00, langsung jalan, berulang (siklus), 1× bawaan, kecepatan menurut waktu nyata (7.15) |
| 28 Okt 2026 | Claude | Mode Langsung \| Request: replay global 5 menit lintas hari 1×–16× bertanggal, seluruh dashboard ikut simulasi, kontrol tetap alat asli (7.16); Historis diganti Request; checklist expo strategi B |
| 29 Okt 2026 | Claude | Favicon logo A-02 (chip ESP32) terang/gelap mengikuti tema + apple-touch-icon (7.17) |
| 29 Okt 2026 | Claude | Uji alat: relai CH1–CH3 tertukar (pin firmware, bukan dashboard) → `RELAY_PINS {32,33,25}`; dialog konfirmasi pemanas dihapus; catatan logika firmware ≠ CSTC v2 (7.18) |
| 29 Okt 2026 | Claude | Logo A-02 di sidebar & halaman login menggantikan ikon matahari (7.17) |
| 29 Okt 2026 | Claude | Beban dari PZEM-004T di Alur Energi, Kontrol Perangkat, kartu Beban, Kontrol Manual (total terukur, per kanal dibagi rating bila >1 menyala) (7.19) |
| 29 Okt 2026 | Claude | Firmware tim masuk `firmware/lsh_a02/lsh_a02.ino` tanpa password (rahasia.h lokal, di-gitignore), pin relai {32,33,25} (7.20) |
| 29 Okt 2026 | Claude | Kartu Kinerja: pilihan Uji ESP32 palsu dihapus, hanya alat asli (7.21) |
| 29 Okt 2026 | Claude | Font Plus Jakarta Sans + ukuran & kontras teks ≥ 4,5:1 (6.2); beban tampil "—" bila PZEM tidak terbaca, diagnosis uji ESP32 asli (7.22) |
| 30 Okt 2026 | Claude | Notifikasi pindah ke kanan atas; grafik Realtime 30 menit dari telemetri ESP32 (pv_w, ac_w); Kontrol Perangkat dihapus dari Beranda (7.23) |
| 30 Okt 2026 | Claude | Notifikasi proteksi aki dimatikan; banner proteksi & log kejadian tetap (7.24) |
| 3 Nov 2026 | Claude | Menu Simulasi Beban Rumah: demo proteksi beban lebih skala 1 : 99, relai nyata diputus/dipulihkan (6.1, 7.25, bagian 8) |
| 3 Nov 2026 | Claude | Simulasi Beban: profil beban harian per jam dari kurva beban 2014 (6 hari), jam simulasi + Putar; alat besar jadi beban tambahan (7.25) |
| 3 Nov 2026 | Claude | Kurva Natal dihapus dari profil beban harian, tersisa 5 (7.25) |
| 3 Nov 2026 | Claude | Header Langsung \| History: tombol Request diganti History + pemilih tanggal; Request tetap dari Simulator Otomatis (7.26) |
| 3 Nov 2026 | Claude | Samakan SoC dengan layar PZEM-015 (`cmd/soc`) + tabel pembanding PZEM-015 vs INA226 di Pengaturan (5.1, 7.27) |
| 3 Nov 2026 | Claude | Alur Energi: angka Panel Surya & SCC (taksiran `pv_w`) dihapus, simpul Panel + SCC/Charger Aki berstatus dari INA226 (7.28) |
| 3 Nov 2026 | Claude | Rencana sensor sumber INA226 #2 0x41 + shunt #2 10 A/75 mV, maket 3D Rev 4.1 (+ charger expo, inverter 300 W), panduan pemasangan (3, 7.29) |
| 3 Nov 2026 | Claude | Panduan wiring 3D 8 langkah sensor sumber (`docs/maket/papan-uji-sensor-sumber-3d.html`, format papan uji kelompok) (7.29) |
| 3 Nov 2026 | Claude | Firmware membaca INA226 #2 (opsional, `pv_v`/`pv_i`/`pv_w`/`pv_ukur`), ESP32 palsu & DEMO ikut; dashboard menampilkan sumber terukur (kartu, Alur Energi, garis Sumber) hanya bila `pv_ukur` (5.1, 5.2, 7.29) |
| 3 Nov 2026 | Claude | Perkiraan SoC dari tegangan disamakan dengan PZEM-015: linear 10–14 V (keputusan Aisya, 7.31) |
| 3 Nov 2026 | Claude | 7.31 dibatalkan: SoC dashboard kembali mengikuti firmware (coulomb counting; cadangan tabel VRLA firmware), bukan PZEM-015 |
| 4 Nov 2026 | Claude | ESP32 palsu bawaan tidak menyimpan data (Firebase riwayat/kejadian & CSV mati), `--simpan` untuk menyimpan (7.7) |
| 4 Nov 2026 | Claude | ESP32 palsu: opsi `npm run esp32-palsu -- --uji --nyata` (tanpa internet, kecepatan nyata ×1, 1 langkah tiap 2 detik, terus sampai q/Ctrl+C); `--uji` biasa tetap 120 langkah cepat (7.7) |
| 3 Nov 2026 | Claude | Tegangan aki 0 V = VBS INA226 lepas: firmware fail-safe + `v_ok:false`, dashboard banner & "—" (bukan SoC 0%), arah arus pita mati ±0,1 A (5.1, 7.30) |
| 3 Nov 2026 | Claude | Keputusan kelompok: INA226 #2 + shunt #2 tidak dipakai; dokumen & 3D sensor sumber jadi arsip (3, 7.29, bagian 8) |
| 3 Nov 2026 | Claude | Unduh CSV data sensor asli (INA226, SoC, PZEM-004T, INA226 #2 bila ada, relai) sejak halaman dibuka; firmware & ESP32 palsu menulis `ac_*` ke riwayat Firebase (5.2, 7.33) |
| 3 Nov 2026 | Claude | Grafik Riwayat Data kosong: `FB_API_KEY`/`FB_DATABASE_URL` di rahasia.h diisi dari .env.local (perlu upload firmware); Riwayat Data menggabungkan data langsung per menit sejak halaman dibuka (7.32) |
| 3 Nov 2026 | Claude | Setelan PZEM-015 (50 A, full 12,7 V, cut-off 11,4 V) dicatat di 3.1: hanya rentang arus yang sama dengan firmware; bagian CSV dipindah ke 7.33 (nomor 7.31 bentrok) |
| 3 Nov 2026 | Claude | SoH dihapus (kartu Baterai, kotak SoH, hambatan dalam, uji kapasitas); kapasitas aki & SoC tetap (7.34) |
| 3 Nov 2026 | Claude | Rencana uji 1 hari 4 Nov 2026 (`docs/rencana-uji-4-nov-2026.md`): baseline dihitung + divalidasi, AUTO dilog (7.35) |
| 3 Nov 2026 | Claude | Rencana uji 4 Nov disesuaikan dengan hardware/firmware aktual: keadaan aki sepanjang hari, profil daya sistem T3a/T3b, baseline = laju terbuang Blok A, charger di BUS & float charger (7.35) |
| 3 Nov 2026 | Claude | Rencana uji 4 Nov: kondisi komponen, pengaturan, langkah inisialisasi, jadwal charger/beban, tugas tim; charger 2 A 13,8 V (±27 W), perkiraan Blok B aki ikut menyuplai (7.35) |
| 3 Nov 2026 | Claude | Rencana uji 4 Nov dijadikan satu dokumen bersama (Claude Docs: https://claude.ai/artifact/3cCoRcmKBDqa5VyckECxT7): kondisi, inisialisasi, skema uji, lembar catatan, rumus, hasil; isi sama dengan `docs/rencana-uji-4-nov-2026.md` (7.35) |
| 3 Nov 2026 | Claude | Kartu Panel Surya dihapus; grafik Beranda "Daya Aki & Konsumsi" (daya aki v × i INA226 menggantikan taksiran panel); Simulasi Beban tanpa taksiran panel (7.28) |
| 3 Nov 2026 | Claude | SoC coulomb counting di firmware & ESP32 palsu, kartu Baterai (SoC) + SoH + hambatan dalam, kartu Pengisian Aki, sumber pengisian Panel/Charger, Rules `kapasitas_ah`/`sumber_isi` (5.1, 5.2, 7.27, bagian 8) |
| 4 Nov 2026 | Claude | UI gaya editorial ala BlackRock: font Archivo (judul & angka padat), label eyebrow, sudut tegas, bayangan → garis tipis; palet warna tetap (6.2) |
| 4 Nov 2026 | Claude | Header hanya di Beranda & Otomatis; status, akun, tema pindah ke sidebar bawah (HP: bilah ringkas) (6.1) |
| 4 Nov 2026 | Claude | Simulasi Beban: pilihan Sekarang (jam asli, tanpa Putar) / Hari history (seandainya pada rekaman alat + beban tambahan berjam, tanpa relai) (7.36) |
| 4 Nov 2026 | Claude | Kurva profil "Rumah Dess" (rata-rata per jam beban terukur Dess setahun) jadi bawaan, konsumsi 21,6 kWh/hari (7.37) |
| 4 Nov 2026 | Claude | Keterangan grafik profil beban rumah diringkas jadi satu kalimat sumber data (7.38) |
| 4 Nov 2026 | Claude | Riwayat jalan dengan ESP32 asli: salinan per menit di browser (14 hari) digabung per menit dengan Firebase, VBS 0 V tidak digambar; Beranda History: unduh data & log + tautan ke/dari Riwayat Data; nomor 7.34–7.36 (4 Nov) digeser ke 7.36–7.38 (7.39) |
| 4 Nov 2026 | Claude | Grafik rata-rata beban & aki rumah Dess 1 tahun / 13 bulan di Riwayat Data (`data/beban_aki_dess.py`, `BebanAkiDess.tsx`) (7.40) |
| 4 Nov 2026 | Claude | Firmware: keputusan load shifting berbasis SoC (nyala ≥ 95 % + arus ≥ −0,1 A, lepas < 80 %, pengaman 12,0 V, cadangan tegangan sebelum terkalibrasi); dashboard: ambang SoC di Pengaturan, Rules `soc_nyala`/`soc_lepas`, telemetri `dasar` (4, 5.1, 5.2, 7.41, 8) |
| 4 Nov 2026 | Claude | Saran isi 2 poster A3 pendukung X-Banner; catatan beda ambang banner vs firmware & filter INA226 belum di repo (9) |
| 4 Nov 2026 | Claude | UI: sidebar diganti navigasi atas dengan menu berkolom (Notion/XM) + panel navy layar penuh di HP (Harvard); header datar tanpa status/akun ganda (6.1, 6.2, 7.42) |
| 4 Nov 2026 | Claude | Draf 2 poster A3 (`docs/poster/`: cara kerja & bukti-dampak, HTML + PDF); isian hasil uji, testimoni, QR masih kosong (7.43) |
| 4 Nov 2026 | Claude | Simulasi Beban: kurva "Rumah tangga Indonesia" (gambar kiriman Aisya) jadi bawaan; jam profil bisa dipercepat 1/2/4/8/16× (7.44) |
| 4 Nov 2026 | Claude | Energi per beban (Wh & berapa kali nyala) satu rumus untuk Ringkasan Beranda & Riwayat; kartu Dess tulis rentang tanggal asli + keterangan bulan belum diunduh; fitur Hapus Data admin dengan konfirmasi (5.2, 5.3, 7.45) |
| 4 Nov 2026 | Claude | Menu Otomatis → "Status Aki dan Prioritas Beban": status logika SoC + rumus coulomb counting; firmware pakai SoC begitu ada; SoC PZEM-015 & keterangan sumber pengisian dihapus dari Pengaturan (6.1, 7.46) |
| 4 Nov 2026 | Claude | Notifikasi pojok layar tiap perpindahan relai dihapus (sumber otomatis/pengguna belum bisa dibedakan) (7.47) |
| 4 Nov 2026 | Claude | Teks bilah atas jadi "Load Shifter PLTS 50 Wp · JDSS EMS: Manajemen Energi Sisi Beban PLTS Off-grid · Capstone A-02 DTETI UGM" (6.1) |
| 4 Nov 2026 | Claude | Simulasi Beban: grafik Produksi PV, Beban & Baterai rumah Dess (data terukur terbaru per 10 menit, tanpa prediksi) + simulasi load shifting LSH skala rumah (5.3, 7.48) |
| 4 Nov 2026 | Claude | Profil beban harian rumah = rata-rata Dess Agustus 2026 per 30 menit; kurva PLN/Indonesia/Dess setahun dihapus (7.49) |
| 4 Nov 2026 | Claude | Simulasi Beban: grafik Dess skala purwarupa (÷99, daya aki), kartu profil beban harian dihapus, meter memakai beban rumah Dess hari terpilih (7.50) |
| 4 Nov 2026 | Claude | Grafik Dess tanpa kata prediksi/perkiraan; Pengaturan: ambang kuras, tegangan proteksi, jendela operasi dihapus dari layar (7.51) |
| 4 Nov 2026 | Claude | Firmware diganti versi Aisya (SoC coulomb counting + Peukert, nyala saat aki PENUH, lepas SoC < 90 %); password dipindah ke rahasia.h; pin relai {27,26,25} (7.52) |
| 4 Nov 2026 | Claude | Dashboard disesuaikan firmware 4 Nov: Status Aki (aturan PENUH/SoC < 90 %, rumus Peukert), Pengaturan tanpa isian SoC & kapasitas, kontrak firmware (7.53) |
| 4 Nov 2026 | Claude | Kotak kuning grafik Dess dihapus; kecepatan simulasi sampai 100×; Kontrol Manual tanpa batasan/catatan proteksi aki (7.54) |
| 4 Nov 2026 | Claude | Demo Simulasi Cara Kerja Alat: data Dess 5 menit, aki & relai ikut logika firmware, jam 00.00–23.55 1–100×, relai nyata bergantian via MQTT (5.3, 7.55) |
| 4 Nov 2026 | Claude | Demo cara kerja alat: satu hari (29 Agu 2026) tanpa tanggal, data ±5 KB, kotak keterangan relai dihapus; analisis relai nyala-mati karena syarat V < 12,7 V (7.56) |
| 4 Nov 2026 | Claude | Pengaman tegangan firmware & demo 12,7 → 12,0 V: relai bertahan sampai SoC < 90 % (Pompa 15.05–16.50 di demo) (7.57) |
| 4 Nov 2026 | Claude | Demo: aki purwarupa mengikuti aki rumah Dess terukur, Pompa langsung ON 13.15 saat PV dipangkas, OFF 16.05 saat SoC < 90 % (7.58) |
| 4 Nov 2026 | Claude | Firmware & teks kembali 12,7 V; demo melepas beban hanya saat SoC < 90 % + catatan batas 12,7 V di alat (7.59) |
| 5 Nov 2026 | Claude | Simulasi Beban: opsi Hari history dihapus (SimulasiHistory dihapus); beban tambahan jadi satu panel "Beban tambahan" 30 W (rencana kipas angin) (7.60) |
| 5 Nov 2026 | Claude | Menu khusus Rumah PLTS 4,95 kWp (RumahUser.tsx): kartu Rata-rata Beban & Aki Rumah Dess dan Cuaca Setahun pindah dari Riwayat Data; menu atas/HP dipisah dari purwarupa (7.61) |
| 5 Nov 2026 | Claude | Pengaturan hanya tarif listrik (+ data uji); menu atas Beranda/Kontrol Beban/Riwayat Data/Tentang/Pengaturan dengan dropdown bertingkat ke bagian halaman; Kinerja Load Shifting diganti kartu Filter MA vs EMA (7.62) |
| 5 Nov 2026 | Claude | Status Aki & Prioritas Beban digabung ke Pengaturan; Simulator Replay, sakelar data uji, dan daya per beban di Kontrol Beban dihapus (7.63) |
| 5 Nov 2026 | Claude | Logika kendali diserahkan ke firmware: dashboard berhenti mengirim MQTT config, prioritas jadi tampilan saja, hitung mundur keputusan dihapus; kartu Filter MA/EMA dihapus (7.64) |
| 5 Nov 2026 | Claude | Firmware MODE_UJI (bawaan 0): uji mode otomatis saat aki tidak penuh, SoC acuan − 5 %, tetap 12,7 V; dashboard menampilkan peringatan MODE UJI (7.65) |
| 5 Nov 2026 | Claude | Simulasi Beban jadi menu sendiri (Tentang dihapus); alasan tombol Kendalikan relai nyata mati ditampilkan; relai mati karena alat offline (7.66) |
| 5 Nov 2026 | Claude | Firmware baru tim dipasang (tanpa password, pakai rahasia.h): filter EMA tegangan, mode uji Serial uji on/off menggantikan MODE_UJI, pin relai {33,25,26}; teks dashboard disesuaikan (7.67) |
| 5 Nov 2026 | Claude | Simulasi Cara Kerja Alat memakai hari contoh karangan (hariContoh.ts, tanpa tanggal); urutan contoh LED → Pompa → Pemanas, ketiga beban menyala 12.00–12.06 (7.68) |
| 5 Nov 2026 | Claude | Grafik cara kerja alat kembali ke bentuk kurva sebelumnya, urutan beban ikut firmware, teks "contoh simulasi" tanpa tanggal/terukur; hariContoh.ts dihapus (7.69) |
| 5 Nov 2026 | Claude | Kartu Beban total vs batas dihapus; simulasi penuh (ambang mode uji 12,5 V/10 s saat PENUH) menyalakan Pompa, Pemanas, LED, lepas SoC < 90 %; firmware mode uji ikut lepas di SoC 90 % (7.70) |
| 5 Nov 2026 | Claude | Grafik cara kerja alat disamakan persis dengan versi lama: aturan normal firmware nilai bawaan, Pompa 13.15–16.05, sumbu 0–50 W (7.71) |
| 5 Nov 2026 | Claude | Simulasi nyala-lepas bertahap: Pompa 13.15, Pemanas 13.20, LED 13.25, lepas LED 13.35 & Pemanas 13.40 (SoC < 98 %), Pompa 15.30 (SoC < 90 %) (7.72) |
| 6 Nov 2026 | Claude | Simulasi bertahap jarak 10 menit: Pompa 13.15, Pemanas 13.25, LED 13.35, lepas LED 13.40 & Pemanas 13.45, Pompa 15.35 (7.73) |
| 6 Nov 2026 | Claude | Ringkasan Hari Ini: Wh per kanal dihapus (PZEM-004T hanya mengukur total) (7.73) |
| 6 Nov 2026 | Claude | Energi dialihkan dari daya terukur PZEM-004T (ac_w per menit, relai AUTO), grafik Riwayat Data satu batang total; firmware kembali menulis ac_w ke riwayat Firebase (7.74) |
| 6 Nov 2026 | Claude | Simulasi Beban: kartu Beban tambahan & Kejadian simulasi dihapus (beban rumah tambahan batal) (7.76) |
| 6 Nov 2026 | Claude | Lama menyala tiap beban sampai detik dari Log Kejadian (j/m/d) di Ringkasan & Riwayat Data; catatan SPEC menyusul (7.75) |
| 6 Nov 2026 | Claude | Firmware: koreksi SoC dari tegangan istirahat (diam 30 menit, selisih ≥ 15 %); penjelasan SoC 65 % & AUTO tidak menyala (7.77) |
| 16 Nov 2026 | Claude | Capstone Expo selesai; mulai tahap laporan C501/C601 & PPT sidang. Tambah `docs/daftar-software.md` (bagian 10) |
| 17 Nov 2026 | Claude | Firmware diganti versi tim dari Ivan (ambang 98 %, proteksi tegangan rendah, riwayat AC); akun tetap di rahasia.h (7.78) |
| 17 Nov 2026 | Claude | Draf laporan C-501 bagian Aisya (.docx + skrip hitung ekonomi & gambar) di `laporan/c501-aisya/` (7.79) |
| 17 Nov 2026 | Claude | Draf C-501 Aisya: 4 tangkapan layar dashboard versi akhir dimasukkan; temuan ambang 90 % di kartu Status Logika (7.79) |
| 17 Nov 2026 | Claude | Dashboard: ambang lepas 90 → 98 % di Status Logika & Simulasi Cara Kerja Alat, ikut firmware 7.78 (7.80) |
| 17 Nov 2026 | Claude | Daftar 29 screenshot + 2 file JSON untuk uji ESP32 asli: `laporan/c501-aisya/daftar-screenshot-uji.md` (protV uji K6 lewat MQTTX ke topik config) |
| 17 Nov 2026 | Claude | Panduan screenshot bergambar (`laporan/c501-aisya/Panduan_Screenshot_Uji.html`, contoh saat offline + ilustrasi) dan 2 contoh JSON `data-uji/contoh/`; Simulasi Beban tetap (dipakai demo sidang di ruang tertutup) |
| 17 Nov 2026 | Claude | Panduan screenshot: bagian G, bukti pengganti Serial Monitor (EMQX Clients, MQTTX Web subscribe `lsh/a02-demo/#`, Firebase) |
| 17 Nov 2026 | Claude | Draf C-501 Aisya: tambahan impor PLN dihapus (tidak bisa diukur alat), payback S5 18,8 th, referensi [A…], RAB sesuai PDF (7.81) |
| 17 Nov 2026 | Claude | ESP32 palsu disembunyikan (badge, teks); `?skenario=` dihapus; laporan: matriks kualitatif, Simulasi Beban + perhitungan indeks awan (7.82) |
| 17 Nov 2026 | Claude | Simulasi Cara Kerja Alat kembali ke aturan 7.72 (lepas mulai 98 %, pompa sampai 90 %); kartu skala pakai aki asli 24 kWh & coulomb counting (7.83) |
| 17 Nov 2026 | Claude | Firmware: lepas bertahap < 98 % (pompa disisakan), semua AUTO lepas < 90 %; dashboard & laporan disesuaikan (7.84) |
| 17 Nov 2026 | Claude | Laporan C-501 Aisya 4.3.5.7: alasan pompa prioritas 1 (5 butir + tabel arus aki 1,1 A vs 7,6 A); `npm run esp32-palsu` harus dari folder dashboard-load-shifting |
| 17 Nov 2026 | Claude | Draf C-501 Aisya versi SEMENTARA (`VERSI=simulasi`): screenshot & tabel dari ESP32 palsu, berlabel jelas (7.85) |
| 17 Nov 2026 | Claude | Laporan C-501 Aisya: Tabel 5.1 diisi bukti log kejadian Firebase (1.882 kejadian 28 Okt–7 Nov; 23 AUTO OFF firmware saat expo 6–7 Nov), sel "–" Tabel Rules diisi, alasan pemanas sebelum LED |
| 17 Nov 2026 | Claude | Laporan C-501 Aisya: draf biasa ikut memakai screenshot simulator (berlabel); Tabel 5.3 & Gambar 5.1 diisi simulasi hari contoh 29 Agu dengan logika dashboard = firmware (PV terbuang 32,3 → 2,6 Wh, pompa 13.15–15.35); `before_after_simulasi.json`; build `VERSI=asli` = tanpa data simulator |
| 17 Nov 2026 | Claude | Navigasi atas: halaman aktif pil biru cerah bertulisan putih; laporan RAB: aki ketiga pribadi (7.86) |
| 17 Nov 2026 | Claude | Laporan 1.5.5: skenario hipotetis "setiap bulan seperti Juli 2026" (bulan puncak: 13 hari aki penuh) → ±201 kWh/th, Rp252 rb/th, payback 4,2 th; angka utama tetap 62 kWh/th (7.87) |
| 18 Nov 2026 | Claude | Firmware Ivan 18 Nov dibandingkan; repo firmware: + aturan pompa 7.84, MQTT `cmd/uji`, bendera `uji`; dashboard menu Mode Alat (Fast-forward, Simulasi AUTO firmware, Aktual), riwayat pakai `on1..on3` (5.1, 5.2, 7.88) |
| 18 Nov 2026 | Claude | Proteksi tegangan rendah hanya kanal AUTO, MANUAL tetap bisa (firmware repo + banner proteksi menulis penyebab sebenarnya) (7.89) |
| 18 Nov 2026 | Claude | Tampilan dashboard (`src/`) dikembalikan ke versi expo, commit 0982b9d (7.90) |
| 18 Nov 2026 | Claude | Banner proteksi (versi expo) menulis penyebab sebenarnya: tegangan atau SoC, plus syarat pulih (7.91) |
| 18 Nov 2026 | Claude | Dashboard membaca lama nyala per kanal (`on1..on3`) & rata-rata daya AC dari riwayat Firebase; kolom CSV baru (7.92) |
| 18 Nov 2026 | Claude | Laporan C-501 Aisya: 12 tangkapan layar dashboard saat terhubung ESP32 asli + Firebase Console (`laporan/c501-aisya/gambar/uji/`) masuk Bab 4.3.5 dan Lampiran G baru; EMQX belum (belum login). Temuan: pembacaan PZEM pertama setelah inverter menyala bisa berupa lonjakan palsu ±3,5×10⁸ W di grafik realtime |
| 18 Nov 2026 | Claude | Kartu Latensi Data di Beranda (rata-rata/P95 100 pesan, rumus L = t_terima − ts); firmware ts milidetik (7.93) |
| 18 Nov 2026 | Claude | CSV riwayat + kolom limit/kuras; skrip before-after purwarupa tanpa cuaca; laporan C-501 Aisya: basis Juli Metode B × 12 = 434 kWh/th, RAB per bagian, Lampiran F website, Tabel 5.1 berhasil (7.94) |
| 18 Nov 2026 | Claude | Firmware Ivan 18 Nov malam digabung (putus keras MANUAL 11,5 V, pulih +0,3 V, protSebab) + banner membaca info proteksi firmware; before-after satu hari dua sesi; laporan: Tabel 1.6 Juli, RAB 2 tabel per sumber dana (7.95) |
| 18 Nov 2026 | Claude | Keputusan tim: before-after di rumah studi kasus, bukan purwarupa; Tabel 5.3 & gambarnya dikosongkan di laporan Aisya (7.95) |
| 18 Nov 2026 | Claude | Firmware Ivan (3) = repo (panduan tambahan sudah diterapkan); rahasia.h lokal disamakan (7.95) |
| 18 Nov 2026 | Claude | Cek silang draf Zhafran/Ivan terbaru; catatan [CEK] usang di draf Aisya dirapikan. Temuan: kartu Latensi (79 pesan) masih ts per detik → ESP32 kemungkinan belum menjalankan firmware_a02 (3) (7.95) |
| 19 Nov 2026 | Claude | `laporan/c501-gabungan/`: draf Zhafran, Ivan, Aisya, Heikmal digabung ke LaTeX template DTETI (skrip Python tanpa pandoc) + PDF 186 halaman dikompilasi Tectonic; subbab menurut pemilik di pembagian tugas, nomor subbab dipertahankan, gambar/tabel/sitasi dirujuk otomatis |
| 19 Nov 2026 | Claude | Gabungan C-501: sampul & halaman pengesahan format C-251 (Zhafran, Aisya, Ivan, Heikmal; NIP pembimbing), Bukti Bebas Plagiasi dihapus, jangkar \phantomsection untuk tiap entri daftar isi + hypersetup (tautan & bookmark benar), 181 halaman |
| 19 Nov 2026 | Claude | Grafik sensitivitas payback S5 tanpa tulisan "seperti Juli 2026": titik perkiraan 2 bulan, 6 bulan, 1 tahun; judul grafik payback alternatif "Basis kurtailmen 434 kWh/tahun" (a_01/a_02 di Overleaf, laporan Aisya, slide) |
| 19 Nov 2026 | Claude | Laporan C-501: merge 3 arah dengan sumber Overleaf (editan tim dipertahankan), lampiran dihapus dan isinya dipindah ke 1.1.1/4.5/Bab 5, 9 referensi dikembalikan, C0 dan basis Juli di Bab 1/4/6/Intisari; Overleaf = naskah induk (7.99) |
| 19 Nov 2026 | Claude | C0 modul kendali = RAB Rp1.369.740 (keputusan tim): ekonomi S5 dihitung ulang (payback 2,4 th, NPV8 Rp2,64 jt, kriteria C-251 ≤ 2 th belum tercapai) di laporan Aisya, gabungan, dan slide (7.98) |
| 19 Nov 2026 | Claude | Basis Juli 2026 diperluas: bagian Heikmal (Bab 4.1–4.2, Bab 6, Lampiran A, Intisari, Ringkasan), slide presentasi basis Juli, hari demo Simulasi Beban 1 Jul 2026 (7.98) |
| 19 Nov 2026 | Claude | Laporan Aisya: Subbab 4.4.3 RAB modul kendali rumah (harga RAB asli + pasar: Rp1.369.740, Rp1.082.540 tanpa sensor DC; payback S5 2,4 th). Gabungan: Lampiran D = pembagian tugas resmi, surat pernyataan dihapus, referensi 127 -> 69 (kembar disatukan, dicek daring, 3 koreksi), 178 halaman |
| 19 Nov 2026 | Claude | `laporan/c501-presentasi/`: presentasi 43 slide untuk dosen pembimbing dari laporan gabungan, gaya template sidang A-02 (dibangun via PowerPoint COM), lampiran A1–A7 berisi perhitungan |
| 19 Nov 2026 | Claude | Basis Juli 2026: laporan Bab 1/Bab 4 Aisya tanpa data 12 bulan, sensitivitas per jumlah bulan seperti Juli, indeks awan Juli; dashboard menu Rumah & Simulasi Beban memakai pola Juli (7.97) |
| 18 Nov 2026 | Claude | Laporan Aisya: [CEK] paket/harga diverifikasi dari internet (Firebase Spark, ThingSpeak 3 jt pesan/th & 15 s, Pasal 13 Permen ESDM 2/2024, tarif TW IV 2026 tetap, DOI & nama penulis referensi, harga PZEM-017 & kontaktor 25 A untuk modul rumah, ukuran catatan riwayat ±240 B) dan warna kuningnya dihapus |
| 19 Nov 2026 | Claude | C-501: versi Overleaf tim (C0 Rp1.001.910, per bulan, lampiran A–D) dipakai dan diperbaiki: 9 referensi, kurung Revisi_00, path flowchart, data 12 bulan Bab 4/5, rujukan lampiran, grafik a_01/a_02 tanpa "seperti Juli" (7.100) |
| 19 Nov 2026 | Claude | C-501: sisa data di luar Juli (indeks awan 299/267 hari, gambar a_03/a_13/a_14 lama, Simulasi Beban 29 Agu) diperbaiki; slide disinkronkan ke versi tim C0 Rp1.001.910 per bulan, judul final, diagram alir baru (7.100) |
| 19 Nov 2026 | Claude | C-501: persamaan Bab 1–6 dalam math mode LaTeX; istilah sensitivitas menjadi bulan kurtailmen per tahun (laporan + slide); PDF/PPT dikeluarkan dari repo dan di-.gitignore (7.100) |
| 20 Nov 2026 | Claude | C-501 revisi pembimbing: judul frasa benda, Subbab 1.2 mengalir, tampilan tabel tegas, catatan revisi V.0.1 / nomor revisi 01; untuk_overleaf berisi semua .tex (7.100) |
| 20 Nov 2026 | Claude | C-501: kuantifikasi kurtailmen hanya memakai metode hari referensi ("Metode B"), pembanding Metode A dihapus; versi bertanda merah di `laporan/c501-gabungan/untuk_overleaf_merah/`. Slide masih menyebut Metode A/B |
| 20 Nov 2026 | Claude | C-501: analisis enam alternatif (1.5.1–1.5.5) dipindah ke Bab 3 sebagai 3.1–3.3 dengan tahapan cara kerja -> ekonomi -> penyaringan -> matriks berbobot -> keputusan S5; Bab 1.5 = kelayakan & sasaran; rujukan disesuaikan (7.101) |
| 20 Nov 2026 | Claude | C-501 Bab 3: nama alternatif S1–S6 dan kriteria Tabel 3.7/3.9 diseragamkan, konversi kata ke angka dijelaskan, istilah baterai; grafik a_01 ikut (7.101) |
| 20 Nov 2026 | Claude | C-501: Intisari diringkas dari 447 menjadi 280 kata (empat paragraf: masalah, solusi, hasil uji, ekonomi) |
| 20 Nov 2026 | Claude | C-501: Intisari satu paragraf 276 kata tanpa kata kunci (sesuai templat: ≤ 300 kata, satu paragraf, komponen C-251 -> C-501); Ringkasan Eksekutif ditulis ulang untuk pembaca awam, 740 kata, bahasa baku |
| 20 Nov 2026 | Claude | C-501 di atas zip Overleaf (3)(2): pemindahan 1.5 ke Bab 3 belum dipakai tim, jadi 1.5 tetap di Bab 1; 1.5.5 Langkah 1–4 diganti flowchart `a_alur_payback.png` (TikZ, `skrip/overleaf/flowchart/alur_payback.tex`); Bab 1 tanpa sebutan Metode A/B; Bab 6 payback ±12 -> ±21 bulan; Intisari & Ringkasan baru disertakan |
| 20 Nov 2026 | Claude | Keputusan Aisya: analisis enam alternatif tetap di Bab 1 (Subbab 1.5); pemindahan ke Bab 3 dibatalkan (7.101) |
| 20 Nov 2026 | Claude | C-501 perbaikan bagian Aisya dari daftar tinjauan (Bab 1.5, 2.9.3–2.9.4, 3.4, Bab 4, Lampiran A–C, Intisari, Ringkasan, Referensi): rujukan `\ref`, sitasi, catatan internal dihapus, angka disamakan dengan firmware 18 Nov, ± bermakna "kira-kira" diganti "sekitar" (7.101) |
| 20 Nov 2026 | Claude | C-501 permintaan Aisya: tabel penilaian kualitatif (Tabel 1.9 S1–S6, Tabel 3.5 platform dashboard) diganti matriks keputusan berbobot skor 1–5 seperti Subbab 3.6; S5 4,30, Firebase 4,60 (7.101) |
| 20 Nov 2026 | Claude | C-501 perbaikan bagian Aisya dari QC Naskah V.0.1 (Ivan): Bab 4 disamakan dengan firmware 18 Nov (MANUAL saat proteksi, ts ms, langkah 3 dashboard = syarat lepas), 230 V, rujukan 5.2.7/5.1.10/4.2.3, Tabel 4.23 arus terukur, 4.3.5.7 indeks langit cerah; Bab 1.5 S2 Rp0, JDSS EMS, nilai tarif; Lampiran A; Intisari awam (7.101) |
| 20 Nov 2026 | Claude | C-501 di atas zip Overleaf (3)(3): semua perbaikan bagian Aisya diterapkan ulang, hanya pada wilayah Aisya (bagian anggota lain sama dengan zip); matriks platform dashboard dipindah ke Subbab 3.6.4 baru (rubrik + matriks skor 1–5, format Zhafran), Tabel 1.9 diberi rubrik; nama Narasumber 2 di 1.5.4 dihapus (7.101) |
| 20 Nov 2026 | Claude | C-501 permintaan Aisya: pembahasan cuaca dihapus dari Subbab 4.3.5 (Kartu Cuaca, kategori hari, validasi satelit/reanalisis, Gambar a_14, referensi a-A46); bab lain tidak diubah (7.101) |
| 20 Nov 2026 | Claude | C-501: semua sebutan cuaca di bagian Aisya dihapus (Bab 1.5, Bab 4, 5.1.9–5.1.10, Intisari, Ringkasan; "indeks langit cerah" menjadi "indeks produksi PV"; referensi Open-Meteo dihapus); judul sampul dan pengesahan kini memakai \judul/\title dari Data_Capstone.tex sehingga istilah asing miring (7.101) |
| 20 Nov 2026 | Claude | C-501: Gambar 1.7 dan tabel sensitivitas payback diberi nama jelas ("Kurtailmen 12 bulan/tahun (skenario dasar) → balik modal 21 bulan", kolom "Waktu balik modal") agar tidak terbaca "1 tahun = 21 bulan"; Lampiran D tanpa tangkapan mode gelap dan Beranda ponsel (7.101) |
| 20 Nov 2026 | Claude | C-501: perataan 44 tabel bagian Aisya diseragamkan (judul abu-abu tengah, kata kiri, uang kanan, angka tengah) (7.101) |
| 20 Nov 2026 | Claude | C-501: halaman pengesahan diganti hasil pindaian bertanda tangan (`fig/Halaman_Pengesahan.pdf` via pdfpages, tidak di-push karena berisi tanda tangan); tabel LaTeX lama dinonaktifkan dengan \iffalse (7.101) |
| 20 Nov 2026 | Claude | C-501 zip (3)(4): isi zip tidak diubah; hanya urutan entri Referensi.tex disusun menurut kutipan pertama ([1]–[69] berurutan, z-Z30 dan z-Z36 tidak dikutip di akhir). Catatan: zip gagal kompilasi karena salinan terpotong Subbab 4.3.5 di BAB_04 baris 901–938 (tidak diperbaiki atas permintaan) (7.101) |
| 20 Nov 2026 | Claude | C-501 zip (3)(4): HalamanAwal.tex kembali memuat halaman pengesahan hasil pindaian (`fig/Halaman_Pengesahan.pdf`, tidak di-push); isi lain zip tetap (7.101) |
| 1 Des 2026 | Claude | C-601 Aisya (laporan individu) di `laporan/c601-aisya/`: template C601, Bab 1-6 dari bagian Aisya di C-501, Bab 7 kontribusi (peran manajer proyek organik, sebutan "penulis"/"anggota tim lainnya", grafik dan tabel commit asli, bukti B1-B8), Lampiran A tangkapan WhatsApp (tempat gambar), referensi Grid Neutral; tanpa sebutan cuaca, data 12 bulan, atau ESP32 palsu; zip di `C:\capstone\C601_Aisya_A-02.zip` (7.101) |
| 1 Des 2026 | Claude | Dashboard: kartu Jeda Kendali Dashboard → Relai di Kontrol Beban (`jedaKendali.ts`, pulang-pergi perintah MANUAL → balasan status ESP32, rata-rata & P95); belum diukur di alat (7.102) |
| 1 Des 2026 | Claude | C-601 Aisya versi 2: dari C-501 final zip (3)(5) (= A02_C501.pdf), Bab 1-6 & Lampiran A-D & referensi [1]-[67] tetap; teori tambahan 2.5.4, 2.9.6-2.9.7, 2.10-2.12; Bab 7 Kontribusi baru; Kesimpulan jadi Bab 8 (+kontribusi); Lampiran E WhatsApp; "Bab 7" saran -> Bab 8; 3 perbaikan kompilasi C-501 (caption Gb 4.1, jalur diagram_catu_daya, salinan ganda 4.3.5) (7.101) |
| 1 Des 2026 | Claude | C-601: 2.5.4 Solar Power Diverter dan referensi Grid Neutral dihapus; 2.10 Analisis Ekonomi Teknik ditulis ulang dengan penurunan (deret geometri, T_d tertutup, IRR numerik) dan dicek cocok dengan angka 1.5.5; catatan revisi V.0.0/V.1.0/V.2.0 (NoRev 02); Bukti Bebas Plagiasi dibatasi 1 halaman (7.101) |
| 12 Des 2026 | Claude | Dashboard halaman Rumah 4,95 kWp hanya Juli 2026: grafik per bulan dihapus, kartu Cuaca Juli 2026 per hari (7.103) |
| 12 Des 2026 | Claude | Data repo hanya Juli 2026: CSV dipangkas/dihapus, skrip olah data & penyusun laporan hanya di laptop, `tanggalData` memakai Juli untuk semua bulan (7.104) |
