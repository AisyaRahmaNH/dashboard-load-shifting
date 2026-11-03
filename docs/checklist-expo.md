# Checklist Expo: Dashboard Load Shifting A-02

Dashboard ditampilkan dari **laptop** (bukan TV) di **https://lsh-a02.vercel.app**. Juri/pengunjung boleh membuka
alamat yang sama dari HP. Tanggal expo: *belum ditentukan* (SPEC bagian 9).

**Tidak ada password di file ini.** Password ada di catatan pribadi Aisya.

---

## Seminggu sebelum (H-7)

- [ ] **Tentukan internet expo.** Laptop **dan** ESP32 sama-sama butuh internet (data lewat EMQX & Firebase di cloud).
      Wi-Fi acara sering memakai halaman login (*captive portal*) yang **tidak bisa dipakai ESP32**.
      → Pakai **hotspot HP salah satu anggota** untuk laptop + ESP32. HP siapa: ______________
- [ ] Nama & password hotspot itu dimasukkan Zhafran ke `WIFI_SSID` / `WIFI_PASSWORD` di `firmware/rahasia.h`, lalu ESP32 di-flash ulang.
- [ ] Kuota data: pemakaian sangat kecil, kira-kira **< 50 MB per hari** untuk ESP32 + 1–2 layar dashboard (SPEC bagian 9).
      Pastikan paket data HP hotspot masih ada.
- [ ] **Uji lengkap di rumah memakai hotspot itu**: ESP32 asli + laptop. Header dashboard "Online", angka berubah tiap 5 detik,
      tombol MANUAL menggerakkan relai, grafik Riwayat terisi.
- [ ] **ESP32 palsu tidak dijalankan** selama ESP32 asli dipakai (SPEC 5.1). Kalau tetap perlu, `MQTT_PREFIX=lsh/a02-palsu`.
- [ ] **Kalibrasi alat asli** selesai mengikuti `docs/prosedur-kalibrasi.md` (hasil di SPEC 3.1), dan nilainya sudah
      diisi admin di **Pengaturan**. Uji fungsi CSTC v2 (bagian 10 prosedur) lulus.
- [ ] **Charger aki sebagai "matahari" (strategi A, SPEC 8)**, cek bersama Heikmal & Zhafran:
  - arus charger **±2–3 A** (mirip panel 50 Wp). Charger besar (mis. 10 A) membuat semua beban menyala terus;
  - **tegangan float charger** dicatat dan diisi sama persis di Pengaturan → Tegangan float;
  - charger dipasang di **BUS** (titik keluaran SCC), **bukan** langsung di kutub aki, supaya arusnya terbaca shunt INA226;
    sensor sumber INA226 #2 **tidak dipakai** (keputusan kelompok 3 Nov 2026), jadi charger cukup + ke BUS + (disarankan
    lewat fuse inline 5 A), − ke BUS −;
  - uji sekali: aki penuh → header/Otomatis menunjukkan *limit* → beban menyala bergiliran.
- [ ] **Firmware SoC (SPEC 7.27)** sudah di-upload, lalu aki diisi **penuh sekali** (arus charger < 0,3 A selama 5 menit)
      supaya SoC terkalibrasi 100%. Beranda → kartu Baterai harus menulis "coulomb counting ESP32" (bukan "belum kalibrasi").
- [ ] **Rules Firebase terbaru** (`firebase/database.rules.json`) sudah di-Publish di Firebase Console, supaya kapasitas aki
      & sumber pengisian bisa disimpan.
- [ ] Akun **tamu** (`juri.expo@rumah.local`) bisa login dari HP lain. Catatan: tamu melihat data yang diperbarui tiap **±60 detik**, bukan realtime.
- [ ] Windows: **Pause updates** 1 minggu (Settings → Windows Update) supaya laptop tidak restart sendiri saat expo.

## Sehari sebelum (H-1)

- [ ] Laptop, HP hotspot, dan power bank **terisi penuh**; bawa charger laptop + kabel/adaptor ESP32.
- [ ] Buka https://lsh-a02.vercel.app di **Chrome/Edge** laptop, login **admin**, biarkan tersimpan (tidak perlu login ulang besok).
- [ ] Cek versi terbaru sudah online: Vercel → Deployments → paling atas berstatus **Ready**.
- [ ] Coba **Mode DEMO** sekali (Pengaturan → Mode DEMO → Simpan) sebagai cadangan, lalu **matikan lagi**.

## Hari-H, 30 menit sebelum mulai

Urutan menyalakan: **hotspot → ESP32 → laptop**.

- [ ] Nyalakan hotspot HP. Nyalakan alat (ESP32 tersambung ke hotspot).
- [ ] Laptop tersambung ke hotspot yang sama; buka https://lsh-a02.vercel.app.
- [ ] Header: **Online** + tulisan **"data … dtk lalu"** yang angkanya kecil dan terus berganti.
- [ ] **Pengaturan → Layar Perangkat Ini → Layar tetap menyala: ON**. Pastikan muncul tulisan hijau **"Aktif"**.
      (Kalau "Ditolak browser": pakai Chrome/Edge biasa. Cadangan: Settings Windows → System → Power → Screen
      "When plugged in, turn off after: **Never**".)
- [ ] Pengaturan → **Mode DEMO: OFF** (memakai data asli).
- [ ] Pengaturan → **Waktu tunggu keputusan: 20 detik** (siklus CSTC terlihat dalam hitungan menit). *Ini berbeda
      dengan Mode DEMO*: alat tetap asli, hanya jeda keputusannya dipercepat.
- [ ] Header → **Langsung** (bukan History).
- [ ] Pengaturan → **Aki & Pengisian → Sumber pengisian: Charger aki** → Simpan (kartu & alur energi berlabel "Charger Aki").
- [ ] Kondisikan aki **±90–95%** (bukan kosong): charger 2,5 A hanya menaikkan SoC ±8%/jam, jadi aki penuh harus terjadi
      dalam hitungan menit saat demo.
- [ ] Semua kanal di **Kontrol Manual** kembali ke **AUTO** (klik "Kembalikan semua ke AUTO").
- [ ] Tekan **F11** (layar penuh), lalu **Ctrl + −** sekali (zoom 90%) supaya Beranda muat satu layar.
- [ ] Windows: nyalakan **Do not disturb** (Settings → System → Notifications) supaya tidak ada notifikasi muncul.
- [ ] Tutup tab/aplikasi lain; matikan suara notifikasi.

## Urutan presentasi singkat (±3–5 menit)

1. **Beranda**: kondisi aki & arus realtime, alur energi, tulisan "data … dtk lalu" sebagai bukti data hidup.
2. **Otomatis**: langkah CSTC yang sedang aktif, prioritas kanal, hitung mundur keputusan berikutnya.
3. **Kontrol Manual**: nyalakan **LED (CH3)** secara MANUAL → relai berbunyi "klik" (bukti kendali dua arah) → kembalikan ke **AUTO**.
4. **Riwayat Data**: grafik hari ini, timeline kanal, log kejadian.
5. **Demo charging (strategi A, SPEC 7.27)**, di Beranda → kartu **Pengisian Aki**:
   a. Charger **dicabut**, beban menyala → arus aki negatif, tahap **Mengosongkan**.
   b. Charger **dicolok** → arus melompat ±+2,5 A, tahap **Mengisi**, "Masuk sejak …" Ah/Wh bertambah, grafik tegangan naik.
   c. Tegangan mencapai float → tahap **Penuh (float)** → CSTC menyalakan beban bergiliran (energi surplus dialihkan,
      bukan terbuang). Ini inti load shifting.
   d. (Opsional) Charger dicabut lagi = awan/malam → beban dilepas satu per satu. Pakai stopkontak bersaklar.
6. **Cerita matahari, musim, awan (strategi B)**: Otomatis → kartu Simulator → **Mulai mode Request** → di bilah oranye pilih **Tanggal mulai** hari
   cerah (mis. 12 Jul 2026) atau mendung (mis. Januari) → atur kecepatan **4×–16×**. Seluruh dashboard (kartu, alur energi,
   grafik, Otomatis → Simulator) memutar simulasi cuaca asli dengan tanggal & jam simulasi di bilah; **Kontrol Perangkat
   tetap alat asli** (label ALAT ASLI). Kembali ke **Langsung** setelah selesai.
7. Juri yang ingin mencoba di HP: pindai **QR** (dibuat Aisya) atau buka https://lsh-a02.vercel.app, login akun tamu ("Mode lihat saja").

## Kalau ada masalah

| Yang terlihat | Kemungkinan penyebab | Yang dilakukan |
|---|---|---|
| "Alat terputus" / header **Offline** | ESP32 belum tersambung internet | Cek hotspot menyala & ESP32 menyala; tunggu ±30 detik setelah ESP32 dinyalakan |
| Halaman tidak bisa dibuka / login gagal | Laptop tidak ada internet | Cek laptop tersambung ke hotspot |
| Angka melompat-lompat / dua sumber bercampur | ESP32 palsu ikut jalan di laptop | Matikan ESP32 palsu (tekan **q** di terminalnya) |
| Grafik Beranda kosong | Alat baru menyala; riwayat ditulis tiap 60 detik | Tunggu 1–2 menit |
| Layar meredup | "Layar tetap menyala" mati / ditolak | Nyalakan lagi di Pengaturan; atau setel Windows Screen = Never |
| **Internet benar-benar mati** | — | Pengaturan → **Mode DEMO: ON** → Simpan. Jelaskan ke juri bahwa ini data contoh; kembalikan OFF setelah internet pulih |
| Tombol kontrol tidak bisa diklik | Login sebagai tamu | Keluar, login admin |
| Charger tersambung lama tapi beban tidak pernah menyala | Float di Pengaturan ≠ float charger, atau charger di kutub aki (tidak lewat shunt) | Samakan float; pindahkan charger ke BUS |
| Semua beban menyala terus, tidak pernah dilepas | Charger terlalu besar dibanding beban 60 W | Pakai charger ±2–3 A, atau tombol awan |

## Setelah expo

- [ ] Pengaturan → **Layar tetap menyala: OFF**, **Mode DEMO: OFF**, **Waktu tunggu keputusan kembali 600 detik**.
- [ ] Windows: matikan Do not disturb, lanjutkan Windows Update.
- [ ] Catat masalah yang terjadi + perbaikannya di `SPEC.md` (Log perubahan).
