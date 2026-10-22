# Analisis Waktu Tunggu (`waitSec`) CSTC v2: Skala Expo & Rumah Tangga

Bahan keputusan tim A-02 (22 Okt 2026). Waktu tunggu = lama syarat *limit* (aki penuh, SCC membatasi) atau *kuras*
(aki terkuras > 0,5 A) harus **bertahan** sebelum CSTC menyalakan/mematikan satu kanal (SPEC bagian 4).
Semua angka dari simulasi CSTC v2 yang sama dengan ESP32 palsu & dashboard (`tools/profil-langit-inti.mjs`),
jendela 07.30–15.45, tarif Rp 1.444,70/kWh.

## Ringkasan

| | **60 s** | **300 s** ⭐ | **600 s** |
|---|---|---|---|
| Purwarupa: energi terselamatkan | 86 % | 83 % | 81 % |
| Purwarupa: perpindahan relai / hari | 58,8 | **24,0** | 13,9 |
| Expo (charger 2,5 A, 8 jam): perpindahan relai | 62 | 16 | 10 |
| Rumah tangga: waktu kurtailmen hilang karena menunggu | 1,1 % | 5,7 % | 11,3 % |
| Aman untuk motor/kompresor rumah (jeda ≥ 3–5 menit) | ✗ | ✓ | ✓ |

**Rekomendasi: 300 s** untuk alat asli dan rumah tangga. **Saat presentasi ke juri di expo: 60 s** (diubah sementara
di Pengaturan, lalu kembali ke 300 s). 30 s tidak disarankan karena relai terlalu sering berpindah.

## 1. Skala purwarupa (setahun cuaca asli Dess, panel 50 Wp, aki 324 Wh, 314 hari)

| Tunggu | Terbuang tanpa CSTC | Terbuang dengan CSTC | Terselamatkan | Relai / hari | Relai tersibuk / hari | Diambil dari aki |
|---|---|---|---|---|---|---|
| 60 s | 154,5 Wh | 22,3 Wh | 86 % (132,2 Wh) | 58,8 | 25,9 | 19,5 Wh |
| 120 s | 154,5 Wh | 23,8 Wh | 85 % (130,7 Wh) | 43,4 | 22,5 | 20,7 Wh |
| **300 s** | 154,5 Wh | 26,3 Wh | **83 % (128,2 Wh)** | **24,0** | **13,1** | 22,1 Wh |
| 600 s | 154,5 Wh | 29,1 Wh | 81 % (125,5 Wh) | 13,9 | 8,5 | 23,5 Wh |
| 900 s | 154,5 Wh | 30,7 Wh | 80 % (123,8 Wh) | 9,6 | 6,1 | 24,3 Wh |

Model memakai langkah 1 menit, jadi 30 s dan 60 s memberi hasil sama.

- **Energi:** 60 s → 300 s hanya kehilangan 4 Wh/hari (±1,5 kWh/tahun ≈ **Rp 2.100/tahun**).
- **Relai:** 300 s memangkas perpindahan **59 %** (58,8 → 24,0/hari). Umur listrik relai SRD-05VDC ±100.000 operasi:
  relai tersibuk ≈ 21 tahun (60 s) vs ≈ 42 tahun (300 s). Umur relai bukan penentu utama.
- **Beban akuarium:** dengan 60 s pemanas & pompa dicoba-lepas berkali-kali per jam. 300 s lebih ramah untuk
  pompa (lonjakan arus saat start) dan inverter.

## 2. Skala expo (charger sebagai "matahari", 08.00–16.00, aki mulai 90 %)

| Tunggu | Charger 2,5 A (±34 W): energi ke beban / terbuang / perpindahan | Charger 3 A (±41 W): energi / terbuang / perpindahan | CH1 pertama menyala |
|---|---|---|---|
| 30 s | 184 / 10 Wh / **154** | 245 / 1 Wh / 6 | ±45–54 menit |
| **60 s** | 185 / 10 Wh / 62 | 245 / 1 Wh / 6 | ±45–54 menit |
| 120 s | 185 / 10 Wh / 34 | 244 / 2 Wh / 6 | ±46–55 menit |
| 300 s | 184 / 11 Wh / 16 | 218 / 30 Wh / 44 | ±49–58 menit |
| 600 s | 181 / 14 Wh / 10 | 216 / 32 Wh / 24 | ±54–63 menit |

- CH1 pertama menyala ±45–60 menit setelah charger dipasang, karena aki harus penuh dulu. **Isi aki sampai penuh
  sebelum juri datang**; setelah itu CSTC bereaksi dalam satu waktu tunggu.
- 30 s membuat relai berpindah ±19 kali/jam (charger 2,5 A): terlalu berisik. **60 s** tetap cepat untuk juri
  (keputusan dalam 1 menit).
- Hasil sangat bergantung pada **daya charger**: ukur arus charger saat kalibrasi (`prosedur-kalibrasi.md` 6 & 8).

## 3. Skala rumah tangga (data Dess rumah 4,95 kWp, 299 hari lengkap)

68 episode kurtailmen (aki penuh) pada 44 hari; durasi median **72 menit** (p25 45, p75 124, maks 251 menit),
±1,5 episode per hari kurtailmen. Untuk satu beban fleksibel yang menyerap surplus:

| Tunggu | Episode tertangkap | Nyala-mati beban / tahun | Waktu kurtailmen hilang | Energi hilang (dari ≤ 180 kWh/th) |
|---|---|---|---|---|
| 60 s | 100 % | ±166 | 1,1 % | ±2 kWh ≈ Rp 3 rb/th |
| **300 s** | 100 % | ±166 | 5,7 % | ±10 kWh ≈ Rp 15 rb/th |
| 600 s | 93 % | ±154 | 11,3 % | ±20 kWh ≈ Rp 29 rb/th |
| 900 s | 88 % | ±146 | 16,5 % | ±30 kWh ≈ Rp 43 rb/th |

Data Dess tercatat tiap ±5 menit, jadi awan singkat di dalam episode tidak terlihat. Jumlah nyala-mati nyata
lebih banyak, mirip pola purwarupa.

- Beban rumah yang cocok digeser (pompa air, pemanas air, mesin cuci, AC/kulkas) memakai **motor/kompresor** yang
  butuh jeda **≥ 3–5 menit** antar-start (anti *short-cycle*). 60 s berisiko merusak alat; **300 s** memenuhi jeda itu
  dengan kehilangan energi hanya ±Rp 15 ribu/tahun.
- 600 s ke atas mulai melewatkan episode pendek dan kehilangan > 10 % kurtailmen.

## Batasan

Model fisika aki kasar (bukan pengukuran); energi beban = rating; kunci kanal 10 menit tetap. Angka rumah tangga
memakai satu beban fleksibel dan kurtailmen ≤ 180 kWh/tahun (`analisis-data-dess.pdf`). Perlu dikonfirmasi dengan uji
alat asli (`prosedur-kalibrasi.md` bagian 8).
