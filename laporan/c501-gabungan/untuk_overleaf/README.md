# Berkas terbaru untuk proyek Overleaf C-501 (20 Nov 2026, sore)

Dasar: unduhan Overleaf `C501_A-02_Gabungan_Overleaf_revisi_19Nov (3) (2).zip`. Editan tim di zip itu
(Bab 3 gaya baru, Bab 5 dirombak, ringkasan Bab 6, dll.) **dipertahankan**. Struktur tetap: Subbab 1.5 di Bab 1
(pemindahan ke Bab 3 belum dipakai di Overleaf, jadi tidak diterapkan di sini).
Folder ini berisi set lengkap `.tex`; timpa semuanya. Versi bertanda merah: `../untuk_overleaf_merah/`.

## Perubahan di atas zip tersebut

| Perubahan | Isi |
|---|---|
| Bab 1 satu metode | Seluruh Bab 1 memakai metode hari referensi tanpa menyebut "Metode A/B"; baris pembanding Metode A dihapus dari Tabel 1.12 dan 1.13 (juga Bab 6, Bab 7, Lampiran A R5) |
| **1.5.5 flowchart** | Judul "Langkah 1–4" diganti satu flowchart `fig/a_alur_payback.png` (Gambar 1.6: basis Juli -> surplus terserap -> manfaat bersih -> payback sederhana -> arus kas terdiskonto -> keputusan T <= 96 bulan dan NPV >= 0 -> sensitivitas -> batas kritis -> kedudukan S5). Tabel 1.10–1.13 tetap. "Langkah 3b/4" menjadi judul "Alasan pemakaian bulan Juli 2026" dan "Kedudukan alternatif S5 setelah koreksi angka". Catatan internal tim ("sesuai pembagian penulisan", "aturan konsistensi tim") dihapus |
| Bab 6 | "kembali modal dalam ±12 bulan" dibetulkan menjadi ±21 bulan (1.001.910 ÷ 47.609) |
| Nama alternatif | Tabel 1.8, 1.9, dan judul S1–S6 memakai nama yang sama dengan grafik a_01 |
| Intisari | Satu paragraf, 276 kata, bahasa baku (zip berisi versi lama dengan `\endgroup` sisa salinan merah) |
| Ringkasan Eksekutif | Versi baru untuk pembaca awam, 740 kata, bahasa baku |
| Tabel | `main.tex`: garis tabel 0,7 pt |
| **Gambar (wajib diunggah)** | `fig/a_alur_payback.png` (baru), `a_01.png`, `a_02.png`, `a_03.png`, `a_13.png`, `a_14.png` (versi di Overleaf masih lama) |

## Perbaikan bagian Aisya dari daftar tinjauan (20 Nov 2026, malam)

Skrip: `skrip/overleaf/perbaikan_bagian_aisya.py`, `bersihkan_pm2.py`; versi merah dirapikan dengan `rapikan_merah.py` dan `rapikan_merah2.py`.

| Bagian | Perbaikan |
|---|---|
| Bab 1.5 | "hampir lengkap (28 dari 31 hari)"; sel S5 Tabel 1.9 (sekitar 21 bulan, impas lebih dari 3,1 bulan/tahun); baris "S5 paling dipilih" dihapus; Narasumber 2 merujuk Lampiran B; alasan rasio 96,2 %; kalimat tambahan impor PLN; baris kurtailmen 2 bulan di Tabel 1.12; 22,5 jam (Tabel 1.2 dan 1.13); "anomali A6" dihapus; ± diganti "sekitar"/≈ |
| Bab 2.9.3–2.9.4 | Catatan "ditulis Aisya" dihapus; sitasi Firebase, batas Spark, Vercel dibetulkan |
| Bab 3.4 | Sitasi Node-RED (a-A45) dan ThingSpeak (a-A26) dibetulkan |
| Bab 4 | Semua rujukan Gambar/Tabel/Persamaan memakai `
ef`; nomor uji Tabel 4.2 dibetulkan; prioritas dan pelepasan bertingkat sesuai firmware 18 Nov; catatan internal, nama orang, dan kode log diganti sitasi; angka aki (162 Wh, 1,3 jam, 125 W); Tabel 4.12 rapi; NASA POWER dan PZEM-017 diberi sitasi; 3,2 -> 3,1 jam; ± yang berarti "kira-kira" diganti "sekitar"/≈ (toleransi seperti 5 V ± 5 % tetap) |
| Bab 5, 7 | Sitasi Open-Meteo; 3,2 -> 3,1 jam |
| Lampiran | Baris R7, R13, P2, P3, P6, P8, P10, P13, P14; judul Lampiran B; Lampiran C menjadi tabel 4 kolom |
| Intisari, Ringkasan | Pelepasan bertingkat, pemutus MANUAL 11,5 V, 3,1 jam, bahasa "sekitar" |
| Referensi | a-A30 = dokumen SPEC/uji tim; a-A5 (duplikat) dihapus; a-A45 Node-RED dan a-A46 NASA POWER ditambahkan |
| **Skor 1–5 (seperti Zhafran)** | Tabel 1.9 (S1–S6) dan Tabel 3.5 (platform dashboard) diganti matriks keputusan berbobot skor 1–5: baris kriteria (bobot), baris skor terbobot, persamaan contoh (1.13, 3.1), dan dasar skor. Hasil: S5 4,30 (S1 3,75; S6 3,65); Firebase 4,60 (Node-RED 3,15; ThingSpeak 2,75). Judul 1.5.3 menjadi "Matriks Keputusan Berbobot per Parameter Ukur". Rujukan "Persamaan 3.1/3.2" di 3.5.3 diganti `
ef` karena nomornya bergeser |
| Gambar | `a_02.png` diperbarui (anotasi "≥ 3,1 bulan" tanpa ±) |

## Perbaikan dari dokumen QC Naskah C-501 V.0.1 (bagian Aisya)

Skrip: `skrip/overleaf/perbaikan_qc_aisya.py`.

| Bagian | Perbaikan |
|---|---|
| Bab 4 | 4.3.1: MANUAL tetap jalan saat proteksi aktif (sesuai firmware); Spesifikasi 11: `ts` sudah beresolusi ms sejak firmware 18 Nov; Spesifikasi 6 dan 4.4.3 memakai 230 V; arus diam inverter 0,43 A dan arus siaga 0,8 A direkonsiliasi; 4.2.1 butir 1 diperjelas; 4.2.5 butir 2 tidak lagi bertentangan dengan Bab 5; kolom "Rel" menjadi "Jalur tegangan"; rujukan logika kendali ke 5.2.7, Tabel 4.1 ke 5.1.10, fail-safe ke 4.2.3; keterangan Gambar 4.24 menjelaskan langkah 3 bukan proteksi; Tabel 4.23 baris ketiga memakai arus terukur 10 A (13 menit); 4.3.5.7 diberi subjudul dan "indeks awan" menjadi "indeks langit cerah"; 27 vs 28 hari NASA dijelaskan; 324 vs 346 Wh dijelaskan; rujukan tabel C-251 ditulis "Tabel X dokumen C-251"; harga kontaktor dan relai 30 A bersitasi |
| Bab 1.5 | Investasi S2 menjadi Rp0 dengan penjelasan; JDSS EMS didefinisikan; tarif PLN dijelaskan sebagai nilai ekonomi, bukan penghematan tagihan |
| Lampiran A | "Aturan tim" dan "(sementara)" dihapus; P3 menyebut dashboard tidak mengirim config |
| Intisari | Istilah teknis diganti uraian awam, C-251 dijelaskan, hasil uji lapangan dinyatakan indikatif (300 kata) |
| Ringkasan | Catatan bahwa dua hari uji tidak sepenuhnya setara |

Hasil kompilasi (bersih dan merah): 0 sitasi [?], 0 rujukan tak terdefinisi. Satu peringatan lama di luar bagian Aisya: label ganda `tab:5-2-7b` (Bab 5.2.7).
