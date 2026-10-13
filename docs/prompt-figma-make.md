Buat aplikasi web dashboard IoT bernama **"Smart Home & Aquarium – Monitoring & Control System"** untuk purwarupa *Sistem Load Shifting Otomatis* (PLTS mini 12 V). Dashboard ini akan ditampilkan di monitor/TV saat expo, jadi harus terlihat bersih, modern, mudah dibaca dari jauh, dan terasa "hidup" (angka dan animasi bergerak). Semua teks antarmuka dalam Bahasa Indonesia.

## Gaya visual (ikuti desain expo)
- Layout: sidebar kiri biru navy gelap (#0B2545 → #13315C gradasi halus), area konten terang (#F4F7FB) berisi kartu putih bersudut membulat 16 px dengan bayangan lembut.
- Header di atas area konten: ikon rumah + judul "Smart Home & Aquarium" dan subjudul "Monitoring & Control System". Di kanan header: ikon WiFi, titik indikator hijau "Online" (merah "Offline" bila alat terputus), serta tanggal dan jam yang berjalan (format "6 Okt 2026 16:42").
- Warna aksen: biru #1E88E5 (konsumsi / info), hijau #22C55E (produksi surya, ON, sehat), kuning #F59E0B (peringatan / surplus), merah #EF4444 (proteksi / bahaya). Font: Inter atau Poppins, angka besar tebal.
- Ikon garis sederhana (lucide): panel surya, baterai, petir, rumah, pompa air, termometer/pemanas, lampu.
- Ukuran utama 1920×1080 (landscape, untuk monitor expo), tetap responsif ke tablet dan ponsel (sidebar jadi bottom nav di ponsel).

## Menu sidebar
Beranda · Kontrol Manual · Otomatis · Riwayat Data · Pengaturan. Item aktif disorot biru terang dengan sudut membulat.

## Halaman 1: Beranda
1. **Status Sistem** (baris 4 kartu):
   - Panel Surya: daya W (mis. 38 W), keterangan "dari 50 Wp".
   - Baterai: tegangan V besar (mis. 13,2 V), progress bar hijau dengan perkiraan kapasitas % (mis. 78%), label kecil "perkiraan dari tegangan".
   - Arus Aki: nilai bertanda (mis. +1,8 A) dengan label "Mengisi" (hijau) atau "Terkuras" (oranye) bila negatif.
   - Beban Saat Ini: total daya W (mis. 35 W) dan jumlah kanal yang menyala (mis. "2 dari 3 kanal").
2. **Alur Energi (Realtime)**: diagram horizontal Panel Surya → MPPT/SCC → Baterai → Beban Rumah (Pompa, Pemanas, LED), dengan panah/garis beranimasi titik mengalir. Di bawah tiap ikon tampil daya (W). Panah ke baterai menampilkan "Mengisi Baterai" atau "Baterai Menyuplai" sesuai arah arus. Bila status "Surplus" aktif, beri lencana kuning "Surplus terdeteksi – dialihkan ke beban".
3. **Produksi & Konsumsi Energi**: grafik area 24 jam (06.00–22.00) dua seri: Produksi (hijau) dan Konsumsi (biru), sumbu Y "Watt", legenda di atas, tooltip saat hover. Arsir lembut jendela 09.00–15.30 sebagai "jendela load shifting".
4. **Kontrol Perangkat** (kartu di kanan grafik): satu baris per kanal:
   - CH1 Pompa Akuarium 25 W · CH2 Pemanas Akuarium 25 W · CH3 Lampu LED 10 W
   - Tiap baris: ikon, nama, chip mode "AUTO" (biru) / "MANUAL" (abu-abu gelap), toggle ON/OFF hijau, dan titik status relai aktual.
   - Di bawahnya toggle besar "Mode Otomatis" dan tombol "Semua ke AUTO".
5. **Kartu ringkasan hari ini**: "Energi dialihkan hari ini" (Wh) dan "Estimasi penghematan" (Rp), plus urutan prioritas "Pompa → Pemanas → LED".

## Halaman 2: Kontrol Manual
Tiga kartu besar (satu per kanal) dengan segmented control **AUTO | MANUAL ON | MANUAL OFF**, status relai aktual, daya nominal, lama menyala hari ini, dan waktu perubahan terakhir. Saat kanal di MANUAL, tampilkan catatan "Kanal ini tidak diatur logika otomatis". Sertakan dialog konfirmasi saat menyalakan pemanas. Di atas halaman ada tombol "Kembalikan semua ke AUTO".

## Halaman 3: Otomatis (logika CSTC)
- Kartu status logika berbentuk langkah (stepper) yang menyorot langkah aktif:
  1) "Aki penuh & SCC membatasi (V ≥ float − 0,1 V, arus ≈ 0)" → nyalakan CH1;
  2) "Aki tidak terkuras" → coba CH2 lalu CH3 bergiliran;
  3) "Aki terkuras > 0,5 A" → lepas kanal prioritas terendah;
  4) "V ≤ 11,9 V" → semua OFF (proteksi).
- Indikator lampu: "SCC membatasi (surplus)", "Aki terkuras", "Proteksi aktif".
- Daftar prioritas kanal yang bisa diurutkan (drag) dan hitung mundur "waktu tunggu keputusan berikutnya".
- **Simulator (Digital Twin)**: tombol unggah CSV data Dess Monitor, tombol Putar/Jeda dan slider kecepatan, grafik replay daya panel & SoC dengan garis waktu nyala tiap kanal di bawahnya, dan kartu perbandingan "Energi terbuang sebelum vs sesudah" (kWh) serta "Rupiah terselamatkan".

## Halaman 4: Riwayat Data
- Pemilih rentang (Hari ini, 7 hari, 30 hari, kustom).
- Grafik garis tegangan aki (V) dan arus aki (A) dengan dua sumbu Y.
- Grafik timeline (gantt) nyala-mati CH1, CH2, CH3 sepanjang hari, sejajar dengan grafik di atasnya.
- Grafik batang energi teralihkan per kanal per hari (Wh).
- Tabel log kejadian: waktu, kanal, kejadian (AUTO ON, AUTO OFF, MANUAL ON, Proteksi aktif, Alat offline), sumber (Otomatis/Pengguna). Tombol "Unduh CSV".

## Halaman 5: Pengaturan
Formulir parameter aktif (tampil sebagai nilai, bisa diedit dengan tombol "Simpan"): tegangan float (13,6 V), ambang kuras (0,5 A), tegangan proteksi (11,9 V), waktu tunggu (detik), jendela operasi (09.00–15.30), tarif listrik (Rp/kWh), mode DEMO (toggle). Bagian koneksi: alamat broker MQTT (WebSocket), prefix topik "lsh/a02-demo", status koneksi.

## Keadaan khusus (wajib ada)
- **Banner proteksi** merah melebar di atas konten saat V ≤ 11,9 V: "Proteksi aki aktif – semua kanal dimatikan. Perintah manual sementara ditimpa."
- **Alat offline**: overlay abu-abu di kartu realtime dengan teks "Alat terputus – menampilkan data terakhir pukul 16:40".
- Skeleton loading saat data belum datang.

## Data dan kode
- Gunakan data tiruan realistis untuk sistem 12 V: panel 0–50 W (puncak siang), tegangan aki 12,0–14,4 V, arus aki −3 A s/d +3 A, beban 0–60 W. Perbarui angka tiap 2 detik agar terlihat realtime.
- Kumpulkan semua data tiruan di satu modul layanan (mis. `dataService.ts`) dengan bentuk data berikut, supaya nanti mudah diganti koneksi MQTT over WebSocket (mqtt.js):
  - telemetri: `{ v, i, p, pv_w, load_w, limit, kuras, ts }`
  - status: `{ ch1: { mode: "AUTO"|"MANUAL", on }, ch2: {...}, ch3: {...}, proteksi }`
  - perintah ke alat: `{ channel: "ch1", mode: "MANUAL", on: true }` atau `{ channel: "ch1", mode: "AUTO" }`
  - online: `true/false`
- Pakai React + Tailwind, grafik dengan Recharts, komponen dipecah rapi (Sidebar, Header, StatCard, EnergyFlow, EnergyChart, DeviceControl, ProtectionBanner).
