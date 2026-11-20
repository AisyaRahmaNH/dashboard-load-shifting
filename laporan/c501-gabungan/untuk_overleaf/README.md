# Berkas terbaru untuk proyek Overleaf C-501 (20 Nov 2026)

Folder ini berisi **seluruh** berkas `.tex` laporan versi terbaru (semua bab, halaman awal, catatan revisi)
dan 5 gambar yang berubah. Unggah dan timpa ke folder yang sama di Overleaf. Basis isi: versi tim Overleaf
(C0 modul kendali Rp1.001.910, angka ekonomi per bulan, Lampiran A–D tetap ada).

## Perubahan sejak unduhan Overleaf tim 19 Nov (3)

| Revisi | Isi |
|---|---|
| Referensi | 9 entri internal yang hilang dikembalikan (sebelumnya 124 sitasi tampil [?]) |
| Kompilasi | Kurung kurawal di catatan revisi; path dua flowchart baru (`Flowchart_*.png`) |
| Data | Sebutan data di luar Juli 2026 dihapus (Bab 4 indeks awan, hari Simulasi Beban 1 Juli, tabel luaran, menu Rumah); gambar a_03, a_13, a_14 versi Juli |
| Lampiran | Rujukan Lampiran C/E dan "log Lampiran 3" dibetulkan |
| Grafik | a_01, a_02 tanpa tulisan "seperti Juli"; a_02 = payback terhadap lama kurtailmen 2 bulan, 6 bulan, 1 tahun |
| Matematika | 42 persamaan Bab 1–6 ditulis dalam math mode LaTeX (`\frac`, `\sum`, `\int`, `cases`); variabel di kalimat jadi math inline; persamaan dioda (2.1) dibetulkan |
| Istilah | "x % bulan seperti Juli" menjadi "jumlah bulan kurtailmen per tahun"; Langkah 3b (alasan memakai Juli 2026) dipertegas |
| Judul (20 Nov) | Judul berupa kalimat aktif/pertanyaan diubah menjadi frasa benda, misalnya 1.1.2 "Kuantifikasi Energi PV yang Terbuang", 1.2.2 "Ketiadaan Solusi yang Gamblang", Langkah 1–3 "Penandaan/Penaksiran/Penjumlahan ...", judul tebal Rumusan Masalah dan Saran |
| Definisi problem (20 Nov) | Subbab 1.2 ditulis ulang agar mengalir: pembuka dari masalah umum ke tiga tuntutan teknis, kalimat penghubung di awal 1.2.1–1.2.5, dan penutup menuju Subbab 1.3 |
| Tabel (20 Nov) | Garis tabel 0,7 pt (`main.tex`), header abu lebih tegas (0.82), teks rata kiri tanpa celah, angka rata kanan, kolom No/Qty/jumlah pendek rata tengah |
| Satu metode (20 Nov) | Hanya metode hari referensi (dulu "Metode B") yang ditampilkan; pembanding Metode A (28,53 kWh) dihapus dari Bab 1 (teks, Tabel 1.3, 1.12, 1.13), Bab 6, Bab 7, Lampiran A R5, Intisari. Versi bertanda merah ada di `../untuk_overleaf_merah/` |
| Catatan revisi (20 Nov) | Baris baru V.0.1 (20/11/2026) di `Catatan_Revisi/Revisi_01.tex`, dipanggil dari `Main/HalamanAwal.tex`; nomor revisi menjadi 01 (`Data_Capstone.tex` dan halaman pengesahan); versi awal ditulis V.0.0 |

`DTETI_CP_C501.cls` tidak berubah (disertakan agar set lengkap). Hasil kompilasi: 179 halaman, 0 sitasi [?],
0 rujukan tak terdefinisi.
