# Berkas terbaru untuk proyek Overleaf C-501 (20 Nov 2026, malam)

Dasar: unduhan Overleaf `C501_A-02_Gabungan_Overleaf_revisi_19Nov (3) (3).zip`. Semua editan tim di zip itu
**dipertahankan**. Yang diubah **hanya bagian Aisya**: Subbab 1.5–1.5.5, 2.9.3–2.9.4, Bab 3.4 dan matriks
platform dashboard (Subbab 3.6.4 baru), seluruh Bab 4, 5.1.9–5.1.10, Lampiran, Intisari, Ringkasan Eksekutif,
dan entri referensi a-A*. Bab 6, Bab 7, `main.tex`, dan subbab milik anggota lain sama persis dengan zip.

Folder ini berisi set lengkap `.tex`; timpa semuanya. Versi bertanda merah (hanya file yang berubah):
`../untuk_overleaf_merah/`.

## Halaman pengesahan bertanda tangan

`HalamanAwal.tex` kini memuat halaman pengesahan dari hasil pindaian `fig/Halaman_Pengesahan.pdf` (paket `pdfpages`,
nomor halaman "ii" dari pindaian). Berkas pindaian **tidak** ada di GitHub (berisi tanda tangan, dan PDF memang
tidak di-push); unggah sendiri ke folder `fig` di Overleaf dengan nama persis `Halaman_Pengesahan.pdf`.
Tabel pengesahan versi LaTeX masih ada di `HalamanAwal.tex` di dalam `\iffalse ... \fi`.

## Gambar yang wajib diunggah ke folder `fig`

`a_01.png`, `a_02.png`, `a_03.png`, `a_13.png` (versi di Overleaf masih lama).
`a_alur_payback.png` sudah sama. `a_14.png`, `a_17.png`, dan `a_19.png` tidak dipakai lagi.

## Perubahan

| Bagian | Isi |
|---|---|
| Tabel skor 1–5 | Tabel 1.9 (rubrik) + Tabel 1.10 (matriks S1–S6): S5 4,30; S1 3,75; S6 3,65. Tabel penilaian kualitatif di 3.4.4 dihapus; Subbab 3.6.4 baru "Matriks Keputusan Platform Penyimpanan dan Dashboard" dengan rubrik (Tabel 3.9) dan matriks (Tabel 3.10): Firebase 4,60; Node-RED 3,15; ThingSpeak 2,75. Format sama dengan matriks Zhafran. Justifikasi menjadi 3.6.5, Perbedaan 3.6.6 |
| Bab 1.5 | Nama Narasumber 2 di 1.5.4 dihapus (privasi); urutan prioritas "hanya ditampilkan di dashboard"; investasi S2 Rp0 dengan penjelasan; JDSS EMS didefinisikan; tarif PLN dijelaskan sebagai nilai ekonomi; tanda ± menjadi "sekitar" |
| Bab 2.9.3–2.9.4 | Sitasi Firebase (a-A13) dan React/TypeScript (a-A17) |
| Bab 4 | Disamakan dengan firmware 18 Nov: MANUAL tetap jalan saat proteksi aktif, `ts` beresolusi ms, langkah 3 dashboard = syarat lepas (bukan proteksi); 230 V; arus diam inverter 0,43 A dan arus siaga 0,8 A; Tabel 4.23 memakai arus terukur 10 A; 4.3.5.7 diberi subjudul dan "indeks langit cerah"; rujukan manual diganti `\ref`; kalimat GPIO dan `\textbf{}` kosong dibetulkan; harga kontaktor dan relai bersitasi |
| Subbab 4.3.5 (tanpa cuaca) | Baris "profil cuaca" di tabel teknologi menjadi "profil PV"; kalimat Kartu Cuaca di 4.3.5.5 dihapus; di 4.3.5.7 kategori hari cerah/berawan/mendung, jumlah hari cerah, paragraf validasi satelit/reanalisis, dan Gambar a_14 dihapus; referensi a-A46 dihapus (tidak dikutip lagi) |
| Tanpa sebutan cuaca (semua bagian Aisya) | Bab 1.5: musim/cerah/mendung diganti "produksi PV tinggi/rendah", sumber radiasi simulasi tidak disebut; Bab 4: "indeks langit cerah" menjadi "indeks produksi PV" dan "profil PV acuan" ($P_\mathrm{acuan}$), batasan "Cuaca" menjadi "Waktu pengujian", "layanan awan" menjadi "layanan cloud"; 5.1.9 tanpa kartu cuaca; 5.1.10 kesetaraan hari dari data inverter saja; Intisari dan Ringkasan tanpa istilah cuaca; referensi Open-Meteo (a-A34) dihapus |
| Judul miring | `HalamanAwal.tex`: sampul dan halaman pengesahan memakai `\@judul`/`\@title` dari `Data_Capstone.tex`, sehingga *Load Shifting* dan *Excess Energy* miring |
| Nama payback yang jelas | Gambar 1.7 (`a_02.png`) dibuat ulang: label "Kurtailmen 12 bln/tahun (skenario dasar) → balik modal 21 bulan" (bukan "Perkiraan 1 tahun: 21 bln"), sumbu "Jumlah bulan kurtailmen dalam setahun" dan "Waktu balik modal (bulan)", zona layak/tidak layak, batas 3,1 bulan per tahun. Tabel 1.12/1.13: kolom "Waktu balik modal", baris "Kurtailmen 12 bulan/tahun (skenario dasar)", satuan "bulan" |
| Perataan tabel (44 tabel bagian Aisya) | Baris judul abu-abu rata tengah; kolom kata/kalimat rata kiri; kolom uang rata kanan; kolom angka dan nomor rata tengah (`skrip/overleaf/rapikan_tabel_aisya.py`) |
| Lampiran D | Tangkapan layar Beranda mode gelap dan Beranda ponsel dihapus; tersisa galat masuk, Log Kejadian + unduh CSV, dan konsol EMQX |
| Lampiran A | P3 menyebut dashboard tidak mengirim config |
| Intisari | Istilah teknis diganti uraian awam, C-251 dijelaskan, hasil uji lapangan indikatif (300 kata) |
| Ringkasan | Catatan bahwa dua hari uji tidak sepenuhnya setara |
| Referensi | a-A30 dokumen SPEC/uji tim; a-A5 duplikat dihapus; a-A45 Node-RED dan a-A46 NASA POWER |

Skrip (urutan): `perbaikan_bagian_aisya_toleran.py`, `rapikan_merah*.py`, `bersihkan_pm2.py`,
`skor_berbobot_v2.py`, `perbaikan_qc_toleran.py`, `susulan_zip33.py`; lalu wilayah bagian Aisya disambung ke zip tim.

Hasil kompilasi (bersih dan merah): 0 sitasi [?], 0 rujukan tak terdefinisi. Satu peringatan lama di luar bagian
Aisya: label ganda `tab:5-2-7b` (Bab 5.2.7).
