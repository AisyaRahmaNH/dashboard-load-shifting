# Berkas pembaruan untuk proyek Overleaf C-501 (19 Nov 2026)

Dasar: sumber Overleaf `C501_A-02_Gabungan_Overleaf.zip` (unduhan 19 Nov 2026). Editan tim di Overleaf
(judul, catatan revisi, Bab 1, Bab 3, Bab 4) **dipertahankan**; perubahan di bawah ditambahkan di atasnya.

## Cara memakai
Unggah (timpa) berkas berikut ke folder yang sama di Overleaf:

| Berkas | Isi perubahan |
|---|---|
| `thesis/Main/main.tex` | Baris `\input{../Isi_Laporan/LAMPIRAN.tex}` dinonaktifkan (templat C-501 tidak memuat lampiran) |
| `thesis/Isi_Laporan/BAB_01.tex` | Tabel butir wawancara (dari Lampiran C) di akhir 1.1.1; rujukan Lampiran D/E diganti; angka C0 Rp1.369.740 di 1.5 (payback 2,4 th, NPV8 Rp2.639.842, batas 144 dan 507 kWh/th); S2 memakai produksi 7.911 kWh/th (Juli x 12) |
| `thesis/Isi_Laporan/BAB_04.tex` | Subbab baru 4.5 Pembagian Tugas (dari Lampiran D); rujukan Lampiran B dan "log Lampiran 2/3" diganti; 4.2 dan 4.3.5 memakai data Juli 2026 (tanpa data Agustus 2025 - Agustus 2026); hari demo 1 Juli 2026 |
| `thesis/Isi_Laporan/BAB_05.tex` | Lima tangkapan layar website (dari Lampiran E) setelah Tabel hasil uji dashboard; rujukan "log Lampiran 3" diganti |
| `thesis/Isi_Laporan/BAB_06.tex` | Basis Juli 2026 x 12 = 434 kWh/th dan C0 Rp1.369.740 (sebelumnya 180 kWh dan Rp1.050.000); kolom Asal Tabel 6.1 memakai nomor subbab |
| `thesis/Main/Intisari.tex`, `Ringkasan_Eksekutif.tex` | Tanpa "data 12 bulan"/180 kWh; angka Juli dan C0 baru |
| `thesis/Main/Referensi.tex` | 9 entri referensi internal tim yang hilang dikembalikan (penyebab 106 sitasi tampil [?]) |
| `thesis/Catatan_Revisi/Revisi_00.tex` | Kurung kurawal berlebih di tanggal diperbaiki (`{19/11/2026}}` -> `{19/11/2026}`) |
| `fig/a_01.png`, `fig/a_02.png` | Grafik payback alternatif dan sensitivitas dengan C0 Rp1.369.740 |

`thesis/Isi_Laporan/LAMPIRAN.tex` boleh dihapus dari Overleaf (sudah tidak dipanggil).

Bab 2, Bab 3, Bab 7, `Data_Capstone.tex`, dan `HalamanAwal.tex` tidak berubah.
