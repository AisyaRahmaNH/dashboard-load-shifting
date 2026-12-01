# C-601 Aisya Rahma Noor Haqiqoh (Kelompok A-02)

Proyek LaTeX berdasarkan `Template_C601__Capstone_2026.zip`. Unggah seluruh isi zip ke proyek Overleaf baru
(compiler: **XeLaTeX**, berkas utama: `thesis/Main/main.tex`).

## Yang perlu diisi manual

Kotak bertuliskan **[TEMPAT GAMBAR: masukkan manual]** di PDF menandai gambar yang harus kamu masukkan sendiri.
Cara mengganti: unggah gambar ke folder `fig`, lalu ganti baris `\tempatgambar{...}` dengan
`\includegraphics[width=0.95\linewidth]{nama_file.png}` (keterangan `\caption` tidak perlu diubah).

| Berkas | Gambar | Isi tangkapan layar |
|---|---|---|
| BAB_05.tex | Gambar 5.x Latensi Data | Kartu Latensi Data di Beranda (login akun Aisya) |
| BAB_07.tex | Bukti B3 | GitHub `AisyaRahmaNH/dashboard-load-shifting` > Commits (nama AisyaRahmaNH terlihat) |
| BAB_07.tex | Bukti B4 | Firebase Console: Users and permissions (Aisya = Owner) dan Realtime Database > Rules |
| BAB_07.tex | Bukti B5 | Vercel > Deployments (oleh AisyaRahmaNH) dan EMQX Cloud (tanpa kata sandi) |
| BAB_07.tex | Bukti B7 | Overleaf > History dengan suntingan atas nama Aisya |
| LAMPIRAN.tex | A.1–A.6 | WhatsApp: pengingat tenggat, ajakan berkumpul, pembelian/nota, notulensi dosen, contoh dokumen C-251/C-501/HKI, narasumber/kelompok lain |

Tutup (blur) nomor telepon/email anggota lain, kunci API, dan kata sandi sebelum diunggah.

## Lainnya

- `fig/Bukti_Bebas_Plagiasi.pdf` masih halaman penanda. Ganti dengan halaman utama hasil Turnitin (nama berkas sama).
- Bab 7.4 diberi catatan (komentar LaTeX) untuk tambahan contoh kejadian nyata bila diperlukan.
- Jarak sampul di `DTETI_CP_C601.cls` dirapatkan sedikit (logo 72 mm) agar judul panjang muat satu halaman.
- Nama anggota lain tidak disebut; Bab 7 memakai "penulis" dan "anggota tim lainnya".
- Grafik `b7_commit_mingguan.png` dan tabel commit diambil dari `git log` asli repositori (161 commit akun Aisya).
