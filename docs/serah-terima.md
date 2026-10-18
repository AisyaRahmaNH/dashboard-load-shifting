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
Nanti di-deploy ke **Vercel**. Pengguna: Aisya (data + frontend), Ivan (frontend + backend MQTT),
Zhafran (firmware), Heikmal (PCB).

## 3. Progres

| Bagian (tutorial) | Status |
|---|---|
| 1 Akun & alat | ✅ |
| 2 Kode Figma → laptop → GitHub | ✅ kecuali **2.8 undang tim** sebagai collaborator (belum) |
| 3 Firebase (Auth, Realtime DB, Rules, 4 akun, data awal, `.env.local`) | ✅ Rules Playground lulus |
| 4 Broker MQTT | ✅ **EMQX Cloud Serverless** (HiveMQ gratis sudah pensiun). Tutorial: `docs/tutorial-bagian-4-emqx.md` |
| 5 Halaman login + hak akses per peran | ✅ 6 uji lulus, commit `720c312` |
| **ESP32 palsu** (`tools/esp32-palsu.mjs`) | 🔄 kode selesai, uji `--uji` lulus, **belum di-commit, belum diuji online** |
| 6 Dashboard pakai data asli (MQTT + Firebase) | ⏳ berikutnya |
| 7 Firmware ESP32 (Zhafran) | ⏳ menunggu tim |
| 8 Deploy Vercel | ⏳ (bisa lebih awal) |

### Posisi terakhir (18 Okt 2026)
1. Aisya perlu membuat `.env.esp32`: `Copy-Item tools\esp32-palsu.env.example .env.esp32`, lalu isi
   `ESP32_MQTT_PASSWORD` dan `ESP32_FB_PASSWORD` dari catatan pribadinya.
2. Jalankan `npm run esp32-palsu`, cek di MQTTX Web (`https://mqttx.app/web-client`, langganan
   `lsh/a02-demo/#`) dan di Firebase `rumah/rumah1/telemetri` + `kejadian`. Tombol uji: a/p/f/o/q.
3. Commit: `tools/`, `package.json`, `package-lock.json` (paket `mqtt`), `SPEC.md`, file ini.
4. Lanjut **Bagian 6**: tambah transport MQTT di `src/services/dataService.ts` (sudah ada antarmuka
   `Transport`; `MockTransport` tetap untuk mode DEMO), baca/tulis Firebase (riwayat, kejadian,
   pengaturan). Catatan teknis ada di SPEC bagian 7.0.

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
| `tools/esp32-palsu.mjs`, `tools/esp32-palsu.env.example` | ESP32 palsu + template konfigurasinya (**belum di-commit**) |
| `.claude/launch.json` | Menjalankan dev server (`npm run dev`, port **8443**) dari aplikasi Claude |

### Hanya di laptop (di-`.gitignore`, harus disalin manual kalau pindah laptop)

| File | Isi | Rahasia? |
|---|---|---|
| `.env.local` | 5 variabel `VITE_FB_*` (konfigurasi Firebase web) | Tidak terlalu, tapi jangan di repo |
| `.env.esp32` | Belum dibuat. Akan berisi password `esp32-a02` (EMQX) dan akun ESP32 (Firebase) | **Ya** |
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
| Vercel | akun sudah ada, proyek belum dibuat |

## 6. Hal terbuka (detail di SPEC bagian 9)

- **Histeresis CSTC**: aturan sekarang membuat pemanas nyala-mati berulang. Perlu dibahas dengan Zhafran.
- **Hapus `pnpm-lock.yaml`** sebelum deploy Vercel (tim pakai npm). Menunggu persetujuan Aisya.
- **Data Dess Monitor**: bulan/interval/parameter belum diputuskan tim; semua sampel tidak pernah
  aki penuh. **Tugas tertunda**: analisis SoC per bulan dari Excel di laptop Aisya (saat diminta).
- `pv_w`/`load_w` belum terukur (INA226 hanya arus aki). Kontrak topik MQTT masih usulan.
- Password admin Firebase sebaiknya diganti ke password acak (pola sekarang mudah ditebak).
- Kirim ke Zhafran lewat chat: alamat EMQX, password `esp32-a02`, kontrak MQTT, interval 5 s / 60 s.

## 7. Cara kerja yang disukai Aisya

- Pemula: setiap perintah terminal **dijelaskan dulu** (apa gunanya, efeknya), Bahasa Indonesia.
- Langkah demi langkah, sesuai tampilan layar (sering mengirim screenshot).
- **Tidak mau layanan berbayar** atau uji coba yang datanya hilang.
- Password tidak ditulis di repo, SPEC, atau chat; disimpan di `C:\capstone\akun-dashboard-capstone.txt`.
- Aisya sendiri yang menjalankan `git add .` / `git commit` / `git push` (latihan). Claude menyiapkan
  pesan commit-nya.
- Selalu perbarui `SPEC.md` (status, keputusan, log) setelah tiap langkah selesai.
