# Serah Terima Sesi: Dashboard Load Shifting A-02

Ditulis 18 Okt 2026 untuk pindah ke akun Claude Code lain. Riwayat chat **tidak ikut pindah**; semua
yang penting ada di file ini, `SPEC.md` (sumber kebenaran), dan `CLAUDE.md`/`AGENTS.md`.
**Tidak ada password di file ini.**

---

## 1. Cara melanjutkan di akun baru

1. Login Claude Code dengan akun baru, buka folder **`C:\capstone\dashboard-load-shifting`**.
2. `CLAUDE.md` otomatis menyuruh Claude membaca `SPEC.md` dulu. Kirim pesan pertama, misalnya:
   > Baca SPEC.md dan docs/serah-terima.md. Aku pemula, jelaskan setiap perintah sebelum dijalankan.
   > Lanjutkan dari bagian "Posisi terakhir".
3. Kalau pindah **laptop** juga: `git clone https://github.com/AisyaRahmaNH/dashboard-load-shifting.git`,
   `npm install`, lalu salin manual file lokal di bagian 4 (lewat flashdisk / chat pribadi, bukan GitHub).

## 2. Proyek dalam 5 kalimat

Capstone A-02 DTETI UGM: **Sistem Load Shifting Otomatis** pada PLTS mini 12 V (panel 50 Wp, aki
3×9 Ah, ESP32 + INA226 + relai 4 kanal). Saat aki penuh dan ada surplus surya, ESP32 menyalakan
beban akuarium bergiliran (CH1 pompa 25 W → CH2 pemanas 25 W → CH3 LED 10 W) dengan logika **CSTC**.
Dashboard web (React + Vite + Tailwind dari Figma Make) menampilkan data realtime lewat **MQTT
(EMQX Cloud)** dan menyimpan akun/riwayat/log/pengaturan di **Firebase** (Auth + Realtime Database).
Sudah online di **https://lsh-a02.vercel.app** (Vercel Hobby). Pengguna: Aisya (data + frontend), Ivan (frontend + backend MQTT),
Zhafran (firmware), Heikmal (PCB).

## 3. Progres

| Bagian (tutorial) | Status |
|---|---|
| 1 Akun & alat | ✅ |
| 2 Kode Figma → laptop → GitHub | ✅ kecuali **2.8 undang tim** sebagai collaborator (belum) |
| 3 Firebase (Auth, Realtime DB, Rules, 4 akun, data awal, `.env.local`) | ✅ Rules Playground lulus |
| 4 Broker MQTT | ✅ **EMQX Cloud Serverless** (HiveMQ gratis sudah pensiun). Tutorial: `docs/tutorial-bagian-4-emqx.md` |
| 5 Halaman login + hak akses per peran | ✅ 6 uji lulus, commit `720c312` |
| **ESP32 palsu** (`tools/esp32-palsu.mjs`) | ✅ uji online lulus 18 Okt 2026 |
| 6 Dashboard pakai data asli (MQTT + Firebase) | ✅ 6A + 6B diuji 19 Okt 2026 |
| 7 Firmware ESP32 (Zhafran) | ⏳ menunggu tim |
| 8 Deploy Vercel | ✅ 19 Okt 2026, https://lsh-a02.vercel.app (SPEC 7.5) |

### Posisi terakhir (18 Okt 2026, sesi kedua)
1. ✅ `.env.esp32` dibuat, ESP32 palsu lulus uji online.
2. ✅ Bagian 6A ditulis (SPEC 7.3): dashboard memakai MQTT/Firebase asli setelah login.
3. ✅ Aisya menguji 6A (admin + tamu) — semua sesuai. Commit oleh Aisya.
4. ✅ **Bagian 6B** diuji 19 Okt 2026 (SPEC 7.4). Isinya: halaman Riwayat Data (grafik V/I, gantt kanal, energi per hari) dan grafik
   produksi vs konsumsi 24 jam di Beranda dari `rumah/rumah1/telemetri/<tanggal>`.
5. ✅ **Bagian 8** Vercel online 19 Okt 2026, diuji dari HP lewat 4G.
6. Pilihan berikutnya (tanpa ESP32 asli / data Dess): paket kontrak untuk Zhafran
   (`docs/kontrak-firmware.md`), opsi histeresis di ESP32 palsu untuk diskusi tim, validasi pengaturan di
   Firebase Rules ✅, persiapan expo dari laptop ✅ (`docs/checklist-expo.md`, Layar tetap menyala), undangan GitHub
   ke Zhafran, Ivan, Heikmal terkirim (menunggu diterima), zoom grafik Riwayat. Password admin sengaja tidak diganti;
   QR dibuat Aisya sendiri (SPEC bagian 8).

## 4. Isi folder `C:\capstone`

```
C:\capstone\
├─ akun-dashboard-capstone.txt     RAHASIA, lokal saja (password EMQX & Firebase). Bukan bagian repo.
└─ dashboard-load-shifting\        Repo Git → github.com/AisyaRahmaNH/dashboard-load-shifting (private)
```

### Di dalam repo (ikut ke GitHub)

| Lokasi | Isi |
|---|---|
| `SPEC.md` | **Sumber kebenaran**: hardware, logika CSTC, topik MQTT, struktur Firebase, status, keputusan, log |
| `CLAUDE.md`, `AGENTS.md` | Aturan untuk AI: baca/perbarui SPEC, tanpa password, jelaskan perintah untuk pemula |
| `docs/` | Rangkuman 2 (PDF), panduan dashboard, tutorial dari nol, tutorial EMQX, analisis data logger, prompt Figma Make, contoh tampilan, wiring lama, **file ini** |
| `data/bersihkan_dess.py` | Pembersih Excel Dess Monitor → CSV 9 kolom |
| `firebase/database.rules.json` | Rules Realtime Database (sama dengan yang di-Publish) |
| `firebase/data-awal.template.json` | Template Import JSON (UID diganti `UID_*`) |
| `src/` | Kode dashboard. Baru dari sesi ini: `lib/firebase.ts`, `services/sesi.tsx`, `pages/Login.tsx` |
| `tools/esp32-palsu.mjs`, `tools/esp32-palsu.env.example` | ESP32 palsu + template konfigurasinya |
| `src/services/sumberAsli.ts` | Koneksi MQTT (EMQX) + Firebase untuk data asli (Bagian 6A) |
| `.claude/launch.json` | Menjalankan dev server (`npm run dev`, port **8443**) dari aplikasi Claude |

### Hanya di laptop (di-`.gitignore`, harus disalin manual kalau pindah laptop)

| File | Isi | Rahasia? |
|---|---|---|
| `.env.local` | 5 variabel `VITE_FB_*` (konfigurasi Firebase web) | Tidak terlalu, tapi jangan di repo |
| `.env.esp32` | Password `esp32-a02` (EMQX) dan akun ESP32 (Firebase) untuk ESP32 palsu | **Ya** |
| `firebase/data-awal.json` | Data awal dengan UID asli (sudah di-Import, hanya arsip) | Tidak |
| `docs/Progress.pdf` | Daftar komponen ±25 MB, dibagikan lewat Google Drive | Tidak |
| `node_modules/`, `dist/` | Dibuat ulang dengan `npm install` / `npm run build` | — |

## 5. Akun & layanan (tanpa password)

| Layanan | Nama / alamat |
|---|---|
| GitHub | `AisyaRahmaNH/dashboard-load-shifting` (private), cabang `main` |
| Firebase | proyek `dashboard-load-shifting`, paket Spark, DB `asia-southeast1`, web app `dashboard` |
| Akun Firebase Auth | admin (Aisya), anggota (Ivan), tamu (`juri.expo@rumah.local`), perangkat (`esp32-a02@rumah.local`). Peran ada di `rumah/rumah1/anggota/<uid>/peran` |
| EMQX Cloud | project `capstone-a02`, broker Serverless `lsh-a02` (Singapore, Spend Limit 0). Alamat di SPEC bagian 5 |
| Akun MQTT | `esp32-a02` (firmware), `dashboard-a02` (website; password-nya disimpan di Firebase `rahasia/mqtt`) |
| Vercel | paket Hobby ("Aisya's Projects"), proyek `lsh-a02`, env `VITE_FB_*` diisi, deploy otomatis dari `main` |

## 6. Hal terbuka (detail di SPEC bagian 9)

- **CSTC v2** sudah disepakati (SPEC 4). Sisa keputusan: nilai `waitSec` (60 s vs 300–600 s; 60 s masih membuat
  pemanas dicoba ulang ±tiap 20 menit). Perbandingan: `npm run esp32-palsu -- --bandingkan`.
- **Data Dess Monitor**: dipakai 1 Agu 2025 – 31 Agu 2026 (ZIP di laptop Aisya, jangan ke repo). Analisis 1 tahun
  ada di `analisis-data-dess.pdf`: "Battery Capacity %" bukan SoC, aki penuh 44 hari, kurtailmen ≤ 180 kWh/th
  (angka proposal ±5× terlalu besar). Menunggu keputusan tim: landasan masalah, jam selesai jendela (SPEC 9).
  Profil langit (matahari, musim, awan) untuk simulator sudah jadi di `data/` + validasi satelit (SPEC 5.3), dan
  sudah dipakai ESP32 palsu: `SIMULASI=profil` + `TANGGAL_SIMULASI` di `.env.esp32` (SPEC 7.7). Dashboard punya
  pilihan waktu **Langsung / Historis** di header; hari tanpa riwayat alat diisi simulasi Dess (SPEC 7.8).
  Data mentah: `C:\capstone\data-dess\` (13 Excel, `dess-bersih.csv`, `pembanding/` NASA & Open-Meteo), di luar repo.
- `pv_w`/`load_w` belum terukur (INA226 hanya arus aki). Kontrak topik MQTT masih usulan.
- **Zhafran**: panduan lengkap sudah di `docs/kontrak-firmware.md` (diperbarui 20 Okt 2026: PCB final, PZEM-004T,
  telemetri 2 s, `config` + NVS, **CSTC v2**; acuan kode `langkahCstcV2` di `tools/profil-langit-inti.mjs`) + folder `firmware/`. Tersisa: Aisya mengundang
  Zhafran (dan Ivan, Heikmal) sebagai collaborator GitHub (2.8), lalu mengirim lewat chat pribadi password
  `esp32-a02`, password akun perangkat Firebase, `apiKey`, `databaseURL`.

## 7. Cara kerja yang disukai Aisya

- Pemula: setiap perintah terminal **dijelaskan dulu** (apa gunanya, efeknya), Bahasa Indonesia.
- Langkah demi langkah, sesuai tampilan layar (sering mengirim screenshot).
- **Tidak mau layanan berbayar** atau uji coba yang datanya hilang.
- Password tidak ditulis di repo, SPEC, atau chat; disimpan di `C:\capstone\akun-dashboard-capstone.txt`.
- Aisya sendiri yang menjalankan `git add .` / `git commit` / `git push` (latihan). Claude menyiapkan
  pesan commit-nya.
- Selalu perbarui `SPEC.md` (status, keputusan, log) setelah tiap langkah selesai.
