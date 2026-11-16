# Daftar Software & Layanan — Capstone A-02 (Smart Energy Load Shifter)

Disusun 16 Nov 2026 dari isi repo (`package.json`, `firmware/`, `data/`, `tools/`, `SPEC.md`). Dipakai sebagai bahan
bab **Alat dan Bahan / Metodologi** laporan C501 & C601. Baris bertanda **(perlu dikonfirmasi)** belum terlihat di
repo; tanyakan ke anggota yang bersangkutan.

## 1. Pengembangan & kolaborasi

| Software / layanan | Kegunaan di proyek | Pengguna utama |
|---|---|---|
| Visual Studio Code | Editor kode dashboard, skrip data, dokumen Markdown | Semua |
| Git + GitHub (repo private `AisyaRahmaNH/dashboard-load-shifting`) | Penyimpanan & riwayat versi kode, kolaborasi tim | Semua |
| Figma Make | Membuat rancangan awal tampilan dashboard (kode React awal diekspor dari sini) | Aisya |
| Claude Code (asisten AI) | Membantu menulis kode dashboard, skrip analisis, dokumentasi (`SPEC.md`) | Aisya |
| Google Drive | Berbagi dokumen besar (mis. `Progress.pdf`) | Semua |

## 2. Dashboard web (frontend)

| Software / pustaka | Versi | Kegunaan |
|---|---|---|
| Node.js + npm | Node 22 | Menjalankan & membangun (build) dashboard di laptop |
| React + React DOM | 19 | Kerangka antarmuka (komponen halaman) |
| TypeScript | 5.7 | Bahasa pemrograman dashboard (JavaScript bertipe) |
| Vite | 8 | Server pengembangan (`localhost:8443`) & build produksi |
| Tailwind CSS | 4 | Gaya tampilan |
| Recharts | 3 | Grafik (tegangan, arus, daya, energi, cuaca) |
| lucide-react | 1.x | Ikon |
| Firebase JS SDK | 13 | Login (Auth) & baca/tulis Realtime Database |
| MQTT.js (`mqtt`) | 5 | Koneksi realtime ke broker EMQX lewat WebSocket (WSS :8084) |
| oxfmt | 0.2 | Perapian format kode |

## 3. Layanan cloud (backend)

| Layanan | Paket | Kegunaan |
|---|---|---|
| **Firebase Authentication** | Spark (gratis) | Akun & peran pengguna (admin, anggota, tamu, perangkat ESP32) |
| **Firebase Realtime Database** (Singapore) | Spark (gratis) | Riwayat telemetri per menit, log kejadian, pengaturan; Rules keamanan di `firebase/database.rules.json` |
| **EMQX Cloud Serverless** (broker `lsh-a02`) | Gratis, Spend Limit 0 | Broker MQTT: ESP32 ↔ dashboard secara realtime (TLS :8883 untuk ESP32, WSS :8084 untuk browser) |
| **Vercel** | Hobby (gratis) | Hosting dashboard di https://lsh-a02.vercel.app, deploy otomatis tiap push ke `main` |
| MQTTX Web | Gratis | Uji kirim/terima pesan MQTT tanpa ESP32 |

## 4. Firmware ESP32

| Software / pustaka | Kegunaan |
|---|---|
| Arduino IDE (+ paket board ESP32) | Menulis & mengunggah firmware `firmware/lsh_a02/lsh_a02.ino` |
| PubSubClient | Klien MQTT di ESP32 |
| ArduinoJson | Menyusun/membaca payload JSON |
| INA226_WE | Membaca sensor tegangan/arus aki INA226 (I²C) |
| PZEM004Tv30 | Membaca meter AC PZEM-004T (UART2) |
| WiFi, WiFiClientSecure, HTTPClient, Preferences (NVS), Wire, time (NTP) | Pustaka bawaan ESP32: Wi-Fi, TLS, REST Firebase, penyimpanan pengaturan, I²C, jam |
| Serial Monitor (Arduino IDE) | Melihat log & perintah mode uji (`uji on/off`) |
| PlatformIO (opsional) | Alternatif Arduino IDE di VS Code (disiapkan di README firmware) |

## 5. Analisis data & simulasi

| Software / sumber data | Kegunaan |
|---|---|
| Python 3 + pandas, NumPy, openpyxl | Skrip `data/bersihkan_dess.py`, `profil_langit.py`, `beban_aki_dess.py`, `hari_dess.py`, `bandingkan_satelit.py` |
| DESS Monitor (portal inverter hybrid rumah) | Sumber data Excel 1 Agu 2025 – 31 Agu 2026 (rumah PLTS 4,95 kWp) |
| NASA POWER (CERES SYN1deg, MERRA-2) | Validasi radiasi & hujan harian |
| Open-Meteo (ERA5) | Validasi tutupan awan & radiasi |
| Algoritma NOAA/NREL SPA | Elevasi matahari (Yogyakarta) untuk profil langit |
| Node.js — `tools/esp32-palsu.mjs` | "ESP32 palsu": simulator alat yang mengirim telemetri MQTT & menulis Firebase untuk uji tanpa hardware |

## 6. Desain hardware & dokumentasi

| Software | Kegunaan |
|---|---|
| Software desain PCB **(perlu dikonfirmasi ke Heikmal, mis. EasyEDA / KiCad)** | PCB baseboard ESP32 (`docs/integrasi-sistem.pdf`) |
| three.js / model `.glb` (HTML) | Maket 3D load shifter (`docs/maket/`) |
| Software desain poster/banner **(perlu dikonfirmasi, mis. Canva / Figma)** | X-Banner & poster expo |
| Microsoft Word / Google Docs, PowerPoint | Laporan C501/C601 & slide sidang |
| Software video **(perlu dikonfirmasi, mis. CapCut)** | Video capstone untuk expo |
