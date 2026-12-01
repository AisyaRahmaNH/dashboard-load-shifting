# C-601 Aisya Rahma Noor Haqiqoh (Kelompok A-02)

Proyek LaTeX C-601 yang disusun dari naskah C-501 final (`C501_A-02_Gabungan_Overleaf_revisi_19Nov (3) (5).zip`,
sama dengan `A02_C501.pdf`) dan `Template_C601__Capstone_2026.zip`. Unggah seluruh isi zip ke proyek Overleaf baru
(compiler **XeLaTeX**, berkas utama `thesis/Main/main.tex`).

## Susunan (8 bab)

| Bab | Isi |
|---|---|
| 1–6 | Sama dengan C-501 (nomor bab, subbab, tabel, gambar, dan referensi [1]–[67] tidak berubah) |
| 2 (tambahan) | 2.5.4 *Solar Power Diverter*, 2.9.6 Pengukuran Latensi dan Sinkronisasi Waktu, 2.9.7 Prinsip Hak Akses Minimum, 2.10 Analisis Ekonomi Teknik, 2.11 Matriks Keputusan Berbobot, 2.12 Pengujian Perangkat Lunak. Ditaruh di akhir subbab/bab agar penomoran C-501 tidak bergeser |
| 7 (baru) | Kontribusi dan Peran dalam Tim Capstone |
| 8 | Kesimpulan dan Saran (Bab 7 C-501) + satu paragraf kesimpulan dan dua saran terkait kontribusi individu |
| Lampiran A–D | Sama dengan C-501 |
| Lampiran E (baru) | Tangkapan layar percakapan WhatsApp (tempat gambar) |

Referensi baru [68]–[73] ditambahkan di akhir daftar.

## Perubahan kecil pada teks C-501 (wajib agar konsisten / bisa dikompilasi)

- Empat rujukan "saran (Bab 7)" di Bab 1, 2, dan 6 serta dua sebutan "Bab 7" di Lampiran C menjadi **Bab 8**.
- Intisari dan Ringkasan Eksekutif C-501 ditambah satu kalimat/paragraf tentang kontribusi individu penulis.
- Perbaikan kompilasi (isi teks tetap): kurung kurawal berlebih pada caption Gambar 4.1, jalur gambar
  `fig/diagram_catu_daya.png`, dan salinan ganda awal Subbab 4.3.5 di `BAB_04.tex` (tabel "Teknologi penyusun
  dashboard" tidak ditutup). Ketiganya juga ada di naskah C-501 Overleaf; Overleaf tetap membuat PDF walau error.
- Halaman awal memakai format C-601 (satu mahasiswa); sampul dirapatkan sedikit agar judul panjang muat satu halaman.

## Yang perlu diisi manual

Kotak **[TEMPAT GAMBAR: masukkan manual]**: unggah gambar ke folder `fig`, lalu ganti baris `\tempatgambar{...}`
dengan `\includegraphics[width=0.95\linewidth]{nama_file.png}`.

| Berkas | Isi tangkapan layar |
|---|---|
| BAB_07.tex Bukti B3 | GitHub `AisyaRahmaNH/dashboard-load-shifting` > Commits (nama AisyaRahmaNH terlihat) |
| BAB_07.tex Bukti B4 | Firebase Console: Users and permissions (Aisya = Owner) dan Realtime Database > Rules |
| BAB_07.tex Bukti B5 | Vercel > Deployments (oleh AisyaRahmaNH) dan EMQX Cloud (tanpa kata sandi) |
| BAB_07.tex Bukti B7 | Overleaf > History dengan suntingan atas nama Aisya |
| LAMPIRAN.tex E.1–E.6 | WhatsApp: pengingat tenggat, ajakan berkumpul, pembelian/nota, notulensi dosen, contoh dokumen C-251/C-501/HKI, narasumber/kelompok lain |

Tutup (blur) nomor telepon/email anggota lain, kunci API, dan kata sandi.
`fig/Bukti_Bebas_Plagiasi.pdf` masih halaman penanda; ganti dengan halaman utama hasil Turnitin (nama sama).
