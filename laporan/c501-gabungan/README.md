# Laporan C-501 A-02 — gabungan LaTeX (19 Nov 2026)

Gabungan otomatis empat draf .docx: Zhafran (`C501_A02_Zhafran (1).docx`), Ivan (`C501_A-02_Bagian_Ivan (3).docx`),
Aisya (`C501_A-02_Aisya_Draf.docx`), dan Heikmal (`C501_A-02_Bagian Heikmal_Draf.docx`), memakai template resmi
`DTETI_CP_C501.cls` (tidak diubah).

| Berkas | Isi |
|---|---|
| `C501_A-02_Gabungan.pdf` | Hasil kompilasi (178 halaman) |
| `thesis/Main/HalamanAwal.tex` | Sampul + halaman pengesahan format C-251 (urutan Zhafran, Aisya, Ivan, Heikmal), tanpa Bukti Bebas Plagiasi; menggantikan `\maketitle` kelas |
| `thesis/Main/main.tex` | Dokumen utama (*Main document* di Overleaf) |
| `thesis/Isi_Laporan/BAB_01.tex` … `BAB_07.tex`, `LAMPIRAN.tex` | Isi bab dan lampiran |
| `thesis/Main/Intisari.tex`, `Ringkasan_Eksekutif.tex` | Dari draf Heikmal |
| `thesis/Catatan_Revisi/Revisi_00.tex` | Dari draf Aisya |
| `thesis/Main/Referensi.tex` | Gabungan referensi keempat draf, urut menurut sitasi pertama |
| `fig/` | Gambar (`z_` Zhafran, `i_` Ivan, `a_` Aisya, `h_` Heikmal) + logo template |
| `log_gabung.txt` | Keputusan penggabungan: catatan yang dibuang, subbab yang punya dua versi |
| `skrip/` | Skrip penggabung (Python, tanpa pandoc); `ref_gabung.py` = daftar penyatuan dan koreksi referensi |

## Kompilasi

- **Overleaf:** unggah folder ini sebagai .zip (*New Project → Upload Project*), *Menu → Main document* =
  `thesis/Main/main.tex`, compiler **pdfLaTeX** atau **XeLaTeX**.
- **Lokal:** `tectonic -X compile thesis/Main/main.tex` (dari folder `thesis/Main`).

## Aturan penggabungan

1. Setiap subbab diambil dari pemiliknya menurut *Pembagian Penulisan Laporan C501*. Bila pemilik tidak punya isi,
   dipakai versi terpanjang dari draf lain (tercatat di log).
2. Nomor subbab dipertahankan sama dengan draf (mis. 5.1.10 tetap 5.1.10), sehingga rujukan "Subbab x.y" di teks tetap benar.
3. Nomor gambar, tabel, dan persamaan dibuat ulang otomatis; rujukan "Gambar 4.1" / "Tabel 5.3" di teks diganti
   `\ref` ke label milik draf yang sama, sehingga nomornya selalu cocok setelah digabung. Rujukan ke tabel C-251 tidak diubah.
4. Sitasi `[Z12]`, `[A3]`, `[H4]`, `[2]` diganti `\cite`; referensi kembar antardraf disatukan dan yang tidak perlu dibuang (`skrip/ref_gabung.py`), sehingga dari 127 entri tersisa 69, diurutkan menurut kemunculan pertama. Semua karya yang dicek daring 19 Nov 2026 terbukti ada; koreksi: judul IEEE 1562-2021, urutan penulis artikel JNTETI, volume Arcos-Aviles.
5. Kotak "KETERANGAN … (hapus sebelum digabung)" dan "BAGIAN ANGGOTA LAIN" dibuang. Kotak kode/pseudocode dipertahankan.
6. Daftar isi, daftar gambar, daftar tabel, sitasi, dan URL dapat diklik; setiap entri daftar isi punya jangkar sendiri sehingga bookmark PDF menuju halaman yang benar.
7. Teks merah penanda perubahan dari C-251 menjadi teks biasa. Penanda **[ISI: …]** dan **[CEK: …]** tetap merah tebal.

Lampiran D diganti tabel dari dokumen Pembagian Penulisan Laporan C501; surat pernyataan di Lampiran E dihapus (tinggal pemetaan capaian pembelajaran).

## Yang perlu diselesaikan tim

- Judul final (sampul dan pengesahan masih "[Judul final belum disepakati tim]"), tanggal penerbitan, dan tanda tangan.
- 5.1.11 memakai versi Zhafran (uji rumah 8 vs 14 Nov); tabel kosong versi Aisya tidak dipakai.
- Angka kurtailmen: Heikmal menulis 180 kWh/tahun, Zhafran 36,19 kWh/bulan (Juli), Aisya 434 kWh/tahun (Juli × 12). Samakan.
