# Panduan Pemasangan Sensor Daya Sumber (INA226 #2 + Shunt #2) dan Charger Expo · Rev 4.1

> ⚠️ **ARSIP. Kelompok memutuskan tidak memakai INA226 #2 + shunt #2 (3 Nov 2026, SPEC 7.29).** Jangan dipasang.
> Charger expo tetap dipasang sesuai `docs/checklist-expo.md`: + ke BUS +, − ke BUS −.

Tujuan: **mengukur berapa watt yang benar-benar dikirim SCC (atau charger saat expo) ke sistem**, supaya dashboard tidak
lagi memakai angka taksiran panel (SPEC 7.28). **Panduan wiring 3D 8 langkah** (format papan uji):
`docs/maket/papan-uji-sensor-sumber-3d.html`. Maket 3D: `docs/maket/maket-load-shifter-rev4-1-sensor.html`
(buka dengan dobel klik, tidak perlu internet). Komponen baru diberi label **16, 17, 18**; tombol **Charger expo**
menampilkan charger dan kabelnya.

> **Tidak ada password di file ini.**
> Bekerja dengan aki: arus hubung singkat aki bisa ratusan ampere. Lepas cincin/jam logam, pakai obeng berisolasi,
> dan **selalu cabut fuse sebelum menyentuh kabel +**.

---

## 1. Yang ditambahkan dan letaknya

| No. di maket | Komponen | Letak | Fungsi |
|---|---|---|---|
| **17** | **Shunt #2, 10 A / 75 mV** (0,0075 Ω) | Plat box, **tepat di bawah terminal BAT SCC**, di kabel **+** antara SCC BAT+ dan fuse F2 | Semua arus dari SCC (dan charger) lewat sini sebelum masuk BUS+ |
| **16** | **INA226 #2**, alamat I²C **0x41** | Plat box, **di sebelah kanan INA226 #1** (kiri atas) | Membaca tegangan & arus shunt #2 → daya sumber terukur |
| **18** | **Charger aki 12 V, ±2–3 A** (khusus expo) | Lantai, depan aki. Kabel masuk box lewat **grommet DC** | Pengganti matahari di dalam gedung |

Sensor lain **tidak perlu**. INA226 #1 (aki) dan PZEM-004T (AC) tetap seperti sekarang. Layar PZEM-015 tetap tidak
dibaca ESP32.

**Kenapa di keluaran SCC, bukan di kabel panel?** SCC kalian tipe PWM: saat mengisi, panel praktis tersambung langsung
ke aki, jadi arus keluar SCC ≈ arus masuk dari panel. Letak ini juga aman (tegangan ±13 V, negatif sama dengan aki) dan
**ikut mengukur charger saat expo**. Sensor di kabel panel akan terbaca 0 W selama expo karena panel tidak dipakai.

---

## 2. Daftar belanja

| Barang | Jumlah | Catatan |
|---|---|---|
| Modul INA226 (CJMCU-226 atau sejenis) | 1 | Sama dengan INA226 #1 |
| Shunt **10 A / 75 mV** | 1 | Shunt 50 A / 75 mV juga bisa (lebih kasar, resolusi ±1,7 mA) |
| Kabel NYAF **2,5 mm² merah** | ±40 cm | Penyambung SCC BAT+ → shunt → F2 |
| Skun ring M5 (untuk 2,5 mm²) | 4 | Baut besar shunt |
| Kabel **0,75 mm²** dua warna | 2 × ±40 cm | Kabel sense, **dipilin** (seperti W11i) |
| Kabel dupont/JST 4 pin + **Y-splitter** | 1 set | I²C paralel dari INA226 #1 |
| Timah solder, heatshrink, kabel ties | secukupnya | |
| **Untuk charger expo:** fuse inline **5 A** + rumah fuse | 1 | Dipasang dekat charger |
| Kabel **2,5 mm² merah + hitam** | ±150 cm | Charger → box |

---

## 3. Langkah pemasangan

### A. Siapkan modul INA226 #2 (di meja, belum ke alat)
1. **Lepas resistor R100** (shunt kecil bawaan modul), sama seperti INA226 #1. Kalau tidak dilepas, modul hanya bisa
   membaca sampai ±0,8 A dan arusnya terbagi.
2. **Ubah alamat ke 0x41**: sambung pad **A0 → VS** (3,3 V), biarkan **A1 → GND**. INA226 #1 tetap 0x40.
3. Tempel label "**INA226 #2 · 0x41**" di modul.

### B. Matikan sistem (urutan penting)
1. Cabut **F1** (panel → SCC). SCC wajib kehilangan panel lebih dulu.
2. Cabut **F2** (SCC → BUS) dan **F3** (aki → BUS), lalu **F4** (PCB).
3. Ukur dengan multimeter: **BUS+ ke BUS− = 0 V**. Dashboard akan menulis "Alat terputus"; itu wajar.

### C. Pasang shunt #2 (label 17)
1. Tempel/baut shunt #2 di plat, **di bawah terminal BAT SCC**, di atas deretan fuse.
2. **Potong kabel SCC BAT+ → F2** (W8a) dan sambung lewat shunt:
   - ujung dari **SCC BAT+** → baut besar **kiri (masuk)**;
   - ujung ke **F2** → baut besar **kanan (keluar)**.
3. Pakai skun ring dan kencangkan kuat (baut longgar = panas dan angka kacau).

### D. Kabel sense dan VBS
1. Dari **sekrup kecil sisi masuk** shunt → **IN+** INA226 #2.
2. Dari **sekrup kecil sisi keluar** shunt → **IN−** INA226 #2.
3. **VBS** INA226 #2 → sambung ke **IN−** (pin di modul atau kabel pendek).
4. Kedua kabel sense **dipilin** dan dirapikan di depan SCC sampai ke INA226 #2 (lihat kabel hijau di maket).

> Arah ini membuat arus **positif saat SCC/charger mengisi**. Kalau nanti terbaca negatif, IN+ dan IN− tertukar.

### E. I²C paralel dengan INA226 #1
1. Sambung **VCC 3,3 V, GND, SDA (GPIO 21), SCL (GPIO 22)** INA226 #2 **paralel** dengan INA226 #1 (Y-splitter dari
   header **H5**, pin 8 3,3 V · 7 GND · 6 SDA · 5 SCL).
2. Jangan dicatu 5 V: samakan dengan INA226 #1 (3,3 V).

### F. Charger expo (label 18, hanya saat expo)
1. Kabel **+** charger: lewat **fuse inline 5 A** (dekat charger) → masuk box lewat **grommet DC** → **baut masuk
   shunt #2** (satu baut dengan kabel SCC BAT+, dua skun ring ditumpuk).
2. Kabel **−** charger → **BUS−** (bukan langsung ke kutub aki), supaya arus ke aki tetap terbaca INA226 #1.
3. Arus charger **±2–3 A** saja; tegangan float charger diisi sama persis di Pengaturan → Tegangan float.

### G. Nyalakan kembali (urutan penting)
1. Pasang **F3** (aki → BUS), lalu **F2** (SCC melihat aki), lalu **F4** (PCB), terakhir **F1** (panel).
2. Perhatikan 2 menit: tidak ada bau, asap, atau kabel/shunt yang hangat.

---

## 4. Uji

| Uji | Cara | Hasil benar |
|---|---|---|
| Shunt bekerja | Multimeter mode **mV** di dua sekrup kecil shunt #2 saat panel/charger mengisi | **Arus (A) = mV ÷ 7,5**. Contoh 20 mV ≈ 2,7 A |
| Alamat I²C | Serial Monitor setelah firmware baru di-upload (atau sketsa I²C scanner) | Terdeteksi **0x40** dan **0x41** |
| Arah arus | Saat mengisi | INA226 #2 **positif** |
| Pembanding | Malam/charger dicabut, beban mati | INA226 #2 ≈ **0 A** |

## 5. Masalah umum

| Yang terlihat | Penyebab | Perbaikan |
|---|---|---|
| Hanya 0x40 terdeteksi | Jumper A0 belum tersambung, atau kabel I²C #2 lepas | Cek pad A0 → VS dan Y-splitter |
| Arus negatif saat mengisi | IN+ dan IN− tertukar | Tukar dua kabel sense |
| Arus mentok ±0,8 A | R100 belum dilepas | Lepas R100 |
| Angka melompat-lompat | SCC PWM memotong-motong arus | Firmware memakai rata-rata panjang (±1 detik) |
| Shunt/baut hangat | Baut kurang kencang | Matikan (urutan B), kencangkan |

## 6. Setelah terpasang

**Kode sudah siap** (3 Nov 2026): firmware `firmware/lsh_a02/lsh_a02.ino` sudah membaca INA226 #2 (alamat 0x41,
rata-rata ±1 detik) dan mengirim `pv_v`, `pv_i`, `pv_w` **terukur** + `pv_ukur`. Sensor ini **opsional**: selama belum
terpasang, alat tetap jalan seperti biasa dan Serial Monitor menulis "INA226#2 Tidak ada di 0x41". Langkah:
1. Upload firmware terbaru lewat Arduino IDE (**cabut F4** saat upload lewat USB).
2. Buka Serial Monitor (115200): harus muncul "**[INA226#2] Terdeteksi di 0x41**" lalu baris "| Sumber 13,xx V x,xx A xx W".
3. Dashboard otomatis menampilkan kartu **Panel Surya/Charger Aki** ("terukur INA226 #2"), angka watt di **Alur Energi**,
   dan garis oranye **Sumber (INA226 #2)** di grafik. Tanpa sensor, semuanya tetap tersembunyi (tidak ada angka taksiran).

Catatan: saat aki penuh, SCC membatasi arus, jadi INA226 #2 hanya membaca daya yang **diambil**, bukan potensi panel.
"Energi terbuang" tetap perlu taksiran atau sensor cahaya. Yang terlihat jelas: arus sumber **turun** saat aki penuh dan
**naik lagi** saat CSTC menyalakan beban.
