# Berkas terbaru untuk proyek Overleaf C-501 (20 Nov 2026, malam, putaran 2)

Dasar: unduhan Overleaf `C501_A-02_Gabungan_Overleaf_revisi_19Nov (3) (4).zip`.

**Isi zip tidak diubah sama sekali.** Satu-satunya perubahan adalah **urutan entri di `Main/Referensi.tex`**:
entri disusun menurut kutipan pertama di naskah (BAB 1 sampai BAB 7, lalu Lampiran), sehingga nomor
[1], [2], [3], ... muncul berurutan di isi laporan. Teks setiap entri dan kunci sitasinya tetap sama.

## Yang perlu diunggah ke Overleaf

1. `thesis/Main/Referensi.tex` (timpa yang lama).
2. `thesis/Main/HalamanAwal.tex` (timpa yang lama): halaman pengesahan diganti hasil pindaian bertanda tangan
   lewat paket `pdfpages`; tabel pengesahan LaTeX lama tetap ada di dalam `\iffalse ... \fi`.
3. Berkas pindaian ke folder `fig` dengan nama persis `Halaman_Pengesahan.pdf`. Berkas ini **tidak** ada di
   GitHub (berisi tanda tangan, dan PDF memang tidak di-push).

File `.tex` lain di folder ini sama persis dengan zip (3)(4), jadi tidak perlu diunggah.

## Hasil pemeriksaan

- 71 entri: 69 dikutip, nomor [1]–[69] muncul berurutan di isi naskah (diperiksa dari PDF).
- Dua entri tidak pernah dikutip dan ditaruh paling akhir sebagai [70] dan [71]: `z-Z30` (Katadata,
  Koperasi Desa Merah Putih) dan `z-Z36` (Duthie dkk., Ruhr Economic Papers).
- **Zip (3)(4) gagal dikompilasi** (`Not in outer par mode`): di `BAB_04.tex` baris 901–938 ada salinan
  terpotong dari awal Subbab 4.3.5 (judul subbab, 4.3.5.1, Gambar a_03, dan Tabel `tab:a-4-1` tanpa
  `\end{longtable}`), lalu baris 939 dst. mengulang bagian yang sama secara lengkap. Akibatnya label
  `sec:4.3.5`, `sec:4.3.5.1`, `fig:a-4-1`, dan `tab:a-4-1` juga ganda. Ini tidak diperbaiki karena isi
  zip tidak boleh diubah; pemeriksaan nomor dilakukan pada salinan uji yang baris 901–938-nya dibuang.
- Halaman pengesahan hasil pindaian dipasang ulang pada `HalamanAwal.tex` zip (3)(4) (zip belum memuatnya).
  Pindaian menulis "JUMLAH HALAMAN : 159", sedangkan PDF saat ini 179 halaman; judul Indonesia di pindaian
  belum miring karena dicetak sebelum perbaikan judul.

Folder `../untuk_overleaf_merah/` berisi versi merah putaran sebelumnya (zip (3)(3)) dan **tidak dipakai**
untuk putaran ini.

Skrip: `skrip/overleaf/urutkan_referensi.py`.
