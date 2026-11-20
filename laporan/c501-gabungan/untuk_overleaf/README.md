# Berkas perbaikan untuk proyek Overleaf C-501 (19 Nov 2026, malam)

Dasar: sumber Overleaf tim `C501_A-02_Gabungan_Overleaf_revisi_19Nov (3).zip`. Basis tim **dipertahankan**:
C0 modul kendali Rp1.001.910 (Subbab 4.4.3), angka ekonomi per bulan (payback 21,0 bulan, NPV96 Rp2.642.349),
dan Lampiran A–D tetap ada. Hanya 16 berkas di bawah yang berubah; berkas lain di Overleaf jangan disentuh.

## Cara memakai
Unggah (timpa) berkas berikut ke folder yang sama di Overleaf:

| Berkas | Isi perbaikan |
|---|---|
| `thesis/Main/Referensi.tex` | 9 entri referensi internal yang hilang dikembalikan (i-1, i-2, i-6, i-13, z-Z29, z-Z37, a-A2, a-A5, a-A6); sebelumnya 124 sitasi tampil [?]. Entri baru tim (a-A42, a-A44, h-BI) tetap |
| `thesis/Catatan_Revisi/Revisi_00.tex` | Kurung kurawal berlebih `{19/11/2026}}` diperbaiki (penyebab galat kompilasi) |
| `thesis/Isi_Laporan/BAB_04.tex` | Path dua flowchart baru `fig/Flowchart_...` menjadi `Flowchart_...` (seperti gambar lain); data inverter 12 bulan diganti Juli 2026 di Tabel luaran no. 8, mode History, menu Rumah, dan langkah metode langit cerah (persamaan 4.x ikut: P_cerah(s)) |
| `thesis/Isi_Laporan/BAB_05.tex` | Tabel uji dashboard no. 20: "cuaca setahun" menjadi "kartu cuaca" |
| `thesis/Isi_Laporan/BAB_01.tex` | Rujukan "Lampiran D" menjadi Lampiran C (pembagian tugas); kalimat "pemetaan CPL-5 (Lampiran E)" dihapus (lampiran itu tidak ada); caption Gambar 1.4 dan 1.5 tanpa "seperti Juli"; satu kalimat penghubung porsi bulan ke 2 bulan/6 bulan/1 tahun |
| `thesis/Isi_Laporan/BAB_06.tex` | "log Lampiran 3" menjadi Subbab 4.3.3.1 |
| `thesis/Isi_Laporan/LAMPIRAN.tex` | Lampiran A baris P8: "log Lampiran 3" menjadi Subbab 4.3.3.1 |
| `thesis/Isi_Laporan/BAB_04.tex` (tambahan) | Subbab indeks awan: 299/267 hari, "musim hujan November–Februari", dan contoh 29 Agustus diganti data Juli 2026 (28 hari, r = 0,84 pada 27 hari, hari referensi 1 Juli); hari Simulasi Beban 29 Agustus menjadi 1 Juli 2026 (sama dengan dashboard) |
| `thesis/Isi_Laporan/BAB_01.tex` (tambahan) | Subbab 1.1.2: "proyeksi tahunan (Juli x 12)" menjadi "angka ekonomi per bulan" sesuai Subbab 1.5 |
| `fig/a_03.png` | Arsitektur perangkat lunak: kotak Data rumah "data inverter Juli 2026" (versi di Overleaf masih "1 tahun") |
| `fig/a_13.png`, `fig/a_14.png` | Potensi PV hari referensi 1 Juli 2026 dan validasi NASA POWER 27 hari Juli 2026 (versi di Overleaf masih gambar lama 29 Agustus dan 267 hari) |
| **Penulisan matematis** (`BAB_01`–`BAB_06`, `LAMPIRAN`) | 42 persamaan bernomor yang tadinya teks biasa di dalam `\parbox` (hasil konversi Word) ditulis ulang dalam math mode (`\frac`, `\sum`, `\int`, `cases`, subskrip `\mathrm`, desimal `{,}`); variabel di kalimat menjadi math inline ($I_\mathrm{B}$, $P_\mathrm{cerah}$, $\bar{P}_d(h)$). Persamaan model satu dioda (2.1) sekaligus dibetulkan tanda kurungnya |
| `thesis/Isi_Laporan/BAB_02.tex`, `BAB_03.tex` | Hanya penulisan matematis (Bab 2: 10 persamaan, Bab 3: 3 persamaan) |
| **Istilah sensitivitas** (`BAB_01`, `BAB_04`, `BAB_06`, `LAMPIRAN`, `Main/Intisari.tex`, `Main/Ringkasan_Eksekutif.tex`) | "x % bulan seperti/menyerupai Juli" diganti "jumlah bulan kurtailmen per tahun" (3/6/9/12 bulan; batas impas +-3,1 bulan, NPV >= 0 +-3,8 bulan, kriteria C-251 +-10,6 bulan); basis intensitas Juli 2026 tetap disebut. Langkah 3b (alasan memakai Juli 2026) dipertegas dengan tiga alasan |
| `fig/a_01.png` | Grafik payback vs umur pakai, judul tanpa "seperti Juli" (angka sama: 230, tidak kembali, 21, 148 bulan) |
| `fig/a_02.png` | Grafik payback S5 terhadap perkiraan lama kurtailmen dalam setahun: 2 bulan 176 bln, 6 bulan 45 bln, 1 tahun 21 bln; impas dalam umur 96 bulan bila >= +-3,1 bulan/tahun (= 26 %) |

Hasil kompilasi: 176 halaman PDF, 0 sitasi [?], 0 rujukan tak terdefinisi.
