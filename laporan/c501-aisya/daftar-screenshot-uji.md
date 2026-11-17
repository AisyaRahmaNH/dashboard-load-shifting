# Daftar screenshot untuk uji dengan ESP32 asli

Untuk laporan C-501 bagian Aisya (draf `C501_A-02_Aisya_Draf.docx`).

> **Contoh bergambar:** buka **`Panduan_Screenshot_Uji.html`** (klik dua kali, terbuka di Chrome). Setiap baris di bawah
> punya contoh screenshot saat alat offline dengan **kotak merah** di bagian yang harus terlihat. Contoh file data JSON ada
> di `data-uji/contoh/`. Setiap baris menyebut **kapan diambil**, **apa yang
harus terlihat**, dan **dipakai di mana**. Centang ☐ → ☑ setelah selesai.

Simpan semua gambar di folder **`laporan/c501-aisya/gambar/uji/`** dengan nama file persis seperti kolom "Nama file",
lalu bilang ke Claude "screenshot uji sudah ada". Claude akan memasukkannya ke draf dan mengisi tabel hasil uji.

---

## 0. Cara memotret supaya hasilnya rapi

1. Pakai **Chrome/Edge biasa** di laptop (bukan panel browser Claude), buka https://lsh-a02.vercel.app, login akun admin.
2. Layar penuh: tekan **F11**. Zoom browser **100 %** (Ctrl + 0). Mode **terang** (tombol matahari/bulan di kanan atas),
   kecuali screenshot mode gelap.
3. Potret: **Win + Shift + S** → pilih **Jendela** (atau Persegi panjang untuk bagian tertentu) → buka notifikasi yang muncul
   → **Simpan** sebagai PNG.
4. Halaman panjang: potret beberapa kali sambil menggulir, beri akhiran `_a`, `_b` (contoh `B2_beranda_a.png`,
   `B2_beranda_b.png`). Claude akan menyambungnya.
5. Pastikan **jam di header** dan **status "Online"** terlihat bila ada, supaya juri tahu kapan data diambil.
6. **Jangan** memotret layar yang menampilkan password, isi `rahasia.h`, atau data Firebase berisi email lengkap.
7. Serial Monitor (Arduino IDE): potret jendela Serial Monitor saja, baud **115200**.

---

## A. Persiapan alat (sekali, setelah firmware baru di-upload)

| ☐ | Nama file | Kapan / cara | Yang harus terlihat | Dipakai di |
|---|---|---|---|---|
| ☐ | `A1_serial_boot.png` | Setelah upload firmware, buka Serial Monitor, tunggu ±1 menit (Serial tidak bisa dibuka? pakai **G1/G2**) | Baris `[WiFi]`, `[MQTT] Subscribed…`, `[FB] Login OK. Rumah: rumah1`, `[SOC] …` | Bukti firmware 14 Nov berjalan (5.1.10 fitur 18) |
| ☐ | `A2_serial_riwayat.png` | Tunggu 2–3 menit (atau **G3**) | Baris `[FB] Riwayat tersimpan.` muncul tiap menit, **tanpa** `Gagal menyimpan riwayat (HTTP 401/403)` | 5.1.10 fitur 18 |
| ☐ | `A3_firebase_kunci_baru.png` | Firebase Console → Realtime Database → Data → `rumah` → `rumah1` → `telemetri` → tanggal hari ini → buka 1 catatan | Kunci `ac_w`, `ac_kwh`, `ac_n`, `on1`, `on2`, `on3`, `proteksi` ada | 4.3.5.3 & 5.1.10 fitur 18 |

---

## B. Tampilan tiap halaman (gambar Bab 4.3.5, menggantikan gambar saat alat offline)

Ambil saat **alat online**, siang hari, aki sedang mengisi dari panel (arus aki positif).

| ☐ | Nama file | Halaman / bagian | Yang harus terlihat | Menggantikan |
|---|---|---|---|---|
| ☐ | `B1_beranda_atas.png` | Beranda, bagian atas | Kartu Baterai (SoC), Arus Aki, Beban Saat Ini **tanpa** lapisan "Alat terputus"; status **Online** hijau; alur energi bergerak | Gambar 4.5 (contoh lama: [as_beranda.png](gambar/as_beranda.png)) |
| ☐ | `B2_beranda_bawah.png` | Beranda, gulir ke bawah | Kartu **Pengukuran Listrik** (DC INA226 + AC PZEM-004T terisi angka) dan grafik **Daya Aki & Konsumsi** tab *Realtime 30 menit* sudah bergaris | Gambar baru 4.3.5.4 |
| ☐ | `B3_kontrol_online.png` | Kontrol Beban | Tiga kartu kanal jelas (tanpa abu-abu), tombol AUTO/MANUAL aktif | Gambar 4.7 (contoh lama: [as_kontrol.png](gambar/as_kontrol.png)) |
| ☐ | `B4_riwayat_berisi.png` | Riwayat Data → **Hari ini** (sore, setelah beberapa jam uji) | Grafik tegangan & arus **berisi garis**, timeline CH1–CH3 ada warna hijau bila beban sempat menyala | Gambar 4.6 (contoh lama: [as_riwayat.png](gambar/as_riwayat.png)) |
| ☐ | `B5_pengaturan_status.png` | Pengaturan → Status Logika (SoC) | Salah satu langkah 1–3 berlabel **AKTIF** (bukan langkah 4 "Data aki hilang"); "SoC sekarang" berisi angka | Gambar 4.8 |
| ☐ | `B6_rumah.png` | Menu **Rumah 4,95 kWp** | Grafik rata-rata beban & aki dan kartu Cuaca Setahun | Gambar baru 4.3.5.5 (opsional) |
| ☐ | `B7_simulasi_cara_kerja.png` | Simulasi Beban → Simulasi Cara Kerja Alat, tekan **Putar** sampai siang | Grafik PV/beban/SoC dengan beban menyala bertahap | Gambar baru 4.3.5.7 (opsional) |

---

## C. Uji fungsionalitas dashboard (Tabel 5.1, Subbab 5.1.10)

Nomor "Fitur" sama dengan nomor baris di Tabel 5.1 draf.

| ☐ | Nama file | Fitur | Langkah | Yang harus terlihat |
|---|---|---|---|---|
| ☐ | `C1_login_salah.png` | 1 | Keluar, masuk dengan password salah | Pesan galat Bahasa Indonesia di form login |
| ☐ | `C2_manual_on.png` | 9 | Kontrol Beban → CH1 Pompa → **MANUAL ON** | Kartu CH1: **RELAI ON**, mode MANUAL |
| ☐ | `C3_manual_beranda.png` | 9 | Langsung buka Beranda | "Beban Saat Ini" menunjukkan daya pompa (W) dari PZEM-004T |
| ☐ | `C4_kembali_auto.png` | 10 | Kontrol Beban → CH1 → **AUTO** | Mode kembali AUTO; relai mengikuti firmware |
| ☐ | `C5_log_kejadian.png` | 9, 14 | Riwayat Data → Log Kejadian (Hari ini) | Baris **MANUAL ON** dan **Kembali ke AUTO** dengan nama pengguna dan jam |
| ☐ | `C6_unduh_csv_excel.png` | 14 | Riwayat Data → **Unduh CSV**, buka di Excel | File CSV terbuka rapi per kolom |
| ☐ | `C7_tamu.png` | 11 | Keluar, login akun **tamu** (Juri Expo), buka Kontrol Beban | Tombol nonaktif, tulisan **Mode lihat saja** |
| ☐ | `C8_alat_terputus.png` | 7 | Login admin lagi. Matikan ESP32 (cabut F4/USB), catat jamnya, tunggu | Lapisan **Alat terputus** muncul; tulis di nama file atau catatan berapa detik sampai muncul |
| ☐ | `C9_history.png` | 8 | Nyalakan lagi. Beranda → **History** → pilih tanggal hari uji kemarin | Spanduk biru mode History, grafik tanggal itu |
| ☐ | `C10_tarif.png` | 15 | Pengaturan → ubah tarif (mis. 1500) → Simpan → Beranda | Angka Rp di Ringkasan Hari Ini berubah. **Kembalikan tarif ke 1444,7 setelahnya** |
| ☐ | `C11_ponsel.png` | 21 | Buka dashboard di HP, login | Tampilan HP tidak terpotong (menu jadi tombol **Menu**) |
| ☐ | `C12_mode_gelap.png` | 21 | Klik tombol bulan (Gelap) | Beranda mode gelap terbaca jelas |

---

## D. Uji proteksi tegangan rendah (fitur 6 dan 12; uji K6 dari Ivan)

Dashboard tidak lagi mengirim pengaturan ke ESP32, jadi ambang proteksi dinaikkan sementara lewat **MQTTX Web**
(https://mqttx.app/web-client, login broker EMQX dengan akun **dashboard**, bukan akun ESP32).

1. Topik **`lsh/a02-demo/config`**, QoS 1, **Retain dimatikan**, isi pesan: `{"protV":12.6}` → Kirim.
2. Ambil screenshot D1–D3.
3. Setelah selesai, kirim lagi `{"protV":11.9}` ke topik yang sama (kembali normal).

| ☐ | Nama file | Langkah | Yang harus terlihat |
|---|---|---|---|
| ☐ | `D1_proteksi_aktif.png` | CH1 MANUAL ON dulu, lalu kirim `{"protV":12.6}`; tunggu ±12 detik | Beranda: **banner merah proteksi**; semua relai OFF |
| ☐ | `D1_serial.png` | Serial Monitor pada saat yang sama (atau **G4**) | Baris `[PROTEKSI] AKTIF: V … -> semua kanal OFF` |
| ☐ | `D2_manual_ditahan.png` | Selama proteksi aktif, tekan **MANUAL ON** di CH2 | Kartu CH2 tetap **RELAI OFF**; Serial menulis `(ditahan: proteksi tegangan rendah aktif)` |
| ☐ | `D3_proteksi_selesai.png` | Kirim `{"protV":11.9}`, tunggu ±1 menit (V harus ≥ 12,4 V dan SoC ≥ 55 %) | Banner hilang; Serial `[PROTEKSI] SELESAI`; kanal MANUAL yang diminta menyala lagi |

Catat juga: jam kirim pesan, jam banner muncul, dan tegangan saat itu (untuk tabel waktu respons).

---

## E. Uji before-after (Subbab 5.1.11, bagian Aisya)

Dua hari dengan cuaca mirip: **hari 1 EMS mati** (semua kanal MANUAL OFF), **hari 2 EMS aktif** (semua kanal AUTO).
Alat menyala seharian (minimal pukul 08.00–16.00).

| ☐ | Nama file | Kapan | Yang harus terlihat |
|---|---|---|---|
| ☐ | `E1_riwayat_hari_mati.png` | Malam hari 1 → Riwayat Data → Kustom → tanggal hari 1 | Grafik V-I seharian; timeline CH1–CH3 **kosong** (tidak ada beban) |
| ☐ | `E2_riwayat_hari_aktif.png` | Malam hari 2 → Riwayat Data → tanggal hari 2 | Grafik V-I; timeline CH1–CH3 **ada hijau** saat aki penuh |
| ☐ | `E3_log_hari_aktif.png` | Sama, gulir ke Log Kejadian | Baris **AUTO ON / AUTO OFF** dengan jam |
| ☐ | `E4_energi_teralihkan.png` | Riwayat Data → 7 hari | Grafik & tabel **Energi Teralihkan per Hari** (Wh) untuk hari 2 |
| ☐ | `E5_ringkasan_hari_aktif.png` | Sore hari 2 → Beranda → Ringkasan Hari Ini | Energi dialihkan (Wh) dan estimasi hemat (Rp), jumlah × dan lama nyala tiap beban |

**Selain screenshot, kirim juga datanya** (untuk tabel dan grafik before-after yang Claude buat):
Firebase Console → `rumah/rumah1/telemetri/<tanggal>` → ⋮ → **Export JSON**, untuk tanggal hari 1 dan hari 2. Simpan
di **`laporan/c501-aisya/data-uji/`** (contoh `telemetri-2026-11-20.json`). File ini tidak berisi password, tapi
**jangan** ikut menyalin `rumah/rumah1/rahasia`.

---

## G. Alternatif bila Serial Monitor tidak bisa dilihat dari laptopmu

Serial Monitor hanya terbaca di laptop yang tercolok USB ke ESP32. Dari laptopmu sendiri, pakai bukti pengganti ini.
Contoh gambarnya ada di `Panduan_Screenshot_Uji.html` bagian G.

| ☐ | Nama file | Menggantikan | Cara | Yang harus terlihat |
|---|---|---|---|---|
| ☐ | `G1_emqx_client.png` | A1 | EMQX Console → deployment `lsh-a02` → **Monitoring → Clients** (lewati bila menu ini tidak ada di paketmu) | Client ID `esp32-a02-…` berstatus **Connected** |
| ☐ | `G2_mqttx_online.png` | A1 | MQTTX Web → New Connection: `wss://` + alamat broker, port `8084`, path `/mqtt`, akun **`dashboard-a02`** → Connect → Subscribe **`lsh/a02-demo/#`** | Topik `online` berisi `1`; topik `telemetri` muncul tiap ±2 detik |
| ☐ | `G3_firebase_bertambah.png` | A2 | Firebase Console → `rumah → rumah1 → telemetri → tanggal hari ini`, muat ulang halaman tiap menit | Jumlah catatan bertambah 1 tiap menit |
| ☐ | `G4_mqttx_proteksi.png` | D1_serial, Serial di D2 | MQTTX Web tetap tersambung selama uji proteksi (bagian D) | Topik `status` berisi `"proteksi":true`; kanal yang ditekan MANUAL ON berisi `"want":true, "on":false` |

**Hati-hati di MQTTX Web:**
- Hanya **mendengarkan**. **Jangan** mengirim pesan ke topik `telemetri` atau `status` selama ESP32 asli menyala, karena data
  palsu akan tercampur di dashboard. Pesan yang boleh dikirim hanya `{"protV":12.6}` / `{"protV":11.9}` ke `lsh/a02-demo/config` (bagian D).
- Saat screenshot, kolom password jangan terlihat; potret daftar pesannya saja.
- Selesai, klik **Disconnect** supaya kuota gratis EMQX tidak terpakai.

---

## F. Tambahan untuk anggota lain (opsional, bila sekalian)

| ☐ | Nama file | Untuk | Yang harus terlihat |
|---|---|---|---|
| ☐ | `F1_serial_24jam.png` | Uji uptime (Zhafran, 5.1.9) | Serial Monitor setelah ≥ 24 jam: tidak ada baris boot ulang; Firebase hari itu berisi ±1.440 catatan |
| ☐ | `F2_pzem015_vs_dashboard.png` | Uji akurasi INA226 (Ivan, 5.1.1) | Foto layar PZEM-015 (dari depan pintu box) **dan** screenshot kartu **Pengukuran Listrik → Sisi DC · Aki 12 V** di Beranda (gulir ke bawah, kotak kiri berisi Tegangan, Arus, Daya) pada menit yang sama. Gabungkan berdampingan, atau simpan dua file `F2_a_pzem015.jpg` dan `F2_b_dashboard.png` |

---

## Ringkasan jumlah

| Kelompok | Wajib | Opsional |
|---|---|---|
| A Persiapan | 3 | – |
| B Tampilan halaman | 5 | 2 |
| C Uji fungsionalitas | 12 | – |
| D Proteksi | 4 | – |
| E Before-after | 5 + 2 file JSON | – |
| F Anggota lain | – | 2 |
| G Alternatif Serial | – (pengganti A1, A2, D1_serial) | 4 |
| **Total** | **29 screenshot + 2 file JSON** | 4 + G bila perlu |
