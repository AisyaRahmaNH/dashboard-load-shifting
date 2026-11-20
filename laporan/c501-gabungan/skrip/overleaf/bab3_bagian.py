r"""Potongan teks baru untuk restrukturisasi Bab 1.5 -> Bab 3.1-3.3 (dipakai pindah_15_ke_bab3.py)."""
import re

SNIP = open(__file__.replace("bab3_bagian.py", "bab3_pemilihan_solusi.tex"), encoding="utf-8").read()


def potong(awal, akhir=None):
    i = SNIP.index(awal)
    j = SNIP.index(akhir, i) if akhir else len(SNIP)
    return SNIP[i:j].strip("\n")


CARA_KERJA = potong(r"\subsection{Cara Kerja dan Algoritma Tiap Alternatif}", r"\setcounter{subsection}{1}")
CARA_KERJA = CARA_KERJA.replace(r"\label{sec:3.0.1}", r"\label{sec:3.0.2}")
SARING = potong(r"\subsection{Penyaringan dengan Syarat Wajib}", r"\setcounter{subsection}{2}").replace(r"\label{sec:3.0.2}", r"\label{sec:3.00.2}")
NILAI = potong(r"\subsection{Penilaian Berbobot Alternatif yang Lolos}", r"\setcounter{subsection}{3}").replace(r"\label{sec:3.0.3}", r"\label{sec:3.00.3}")
NILAI = NILAI.replace(r"tetap tertinggi (Subbab~\ref{sec:1.5}).", r"tetap tertinggi (Tabel~\ref{tab:a-1-5}).")
KEPUTUSAN = potong(r"\subsection{Keputusan Pemilihan Solusi}").replace(r"\label{sec:3.0.4}", r"\label{sec:3.00.4}")
KEPUTUSAN = KEPUTUSAN.replace(r"Berdasarkan keempat tahap tersebut,", r"Berdasarkan seluruh tahapan pada Subbab~\ref{sec:3.0} sampai \ref{sec:3.00},")

INTRO_31 = r"""\setcounter{section}{0}

\section{Alternatif Solusi dan Cara Kerjanya}\label{sec:3.0}

Pemilihan metode pada proyek ini dimulai dari pemilihan bentuk solusinya. Enam alternatif yang sama dengan dokumen C-251 dievaluasi ulang dengan data baru, yaitu menambah baterai (S1), mengurangi modul surya (S2), mengekspor kelebihan energi ke jaringan (S3), memasang timer statis (S4), mengalihkan beban secara otomatis berbasis IoT (S5), dan memasang diverter PV komersial (S6). Pemilihan dilakukan dalam tiga tahap besar. Subbab ini menetapkan basis perbandingan dan menguraikan cara kerja serta algoritma setiap alternatif. Subbab~\ref{sec:1.5} menghitung kelayakan ekonominya. Subbab~\ref{sec:3.00} menyaring, menilai, dan akhirnya menetapkan alternatif yang dipilih."""

BASIS_JUDUL = r"""\setcounter{subsection}{0}

\subsection{Basis Perbandingan Alternatif}\label{sec:3.0.1}"""

CARA_KERJA_BLOK = "\\setcounter{subsection}{1}\n\n" + CARA_KERJA

INTRO_32 = r"""\setcounter{section}{1}

\section{Analisis Ekonomi Alternatif}\label{sec:1.5}

Setelah cara kerja setiap alternatif jelas, tahap berikutnya menghitung apakah alternatif itu layak secara ekonomi pada rumah studi kasus. Perhitungan memakai basis yang ditetapkan pada Subbab~\ref{sec:3.0.1}, dimulai dari perbandingan biaya keenam alternatif, dilanjutkan dengan turunan perhitungan setiap alternatif, energi yang dapat diserap beban fleksibel, dan rincian waktu pengembalian modal alternatif S5."""

INTRO_33 = r"""\setcounter{section}{2}

\section{Seleksi dan Keputusan Solusi}\label{sec:3.00}

Hasil penguraian teknis pada Subbab~\ref{sec:3.0} dan analisis ekonomi pada Subbab~\ref{sec:1.5} digabungkan untuk memilih satu solusi. Seleksi berlangsung dalam empat langkah: penilaian kualitatif setiap alternatif menurut parameter ukur, penyaringan dengan syarat wajib, penilaian berbobot terhadap alternatif yang lolos, dan penetapan keputusan beserta alasannya."""


def blok(isi, n):
    """isi diawali \\subsection{...}; beri setcounter{subsection}{n}."""
    isi = re.sub(r"^\\setcounter\{subsection\}\{\d\}\s*", "", isi.strip("\n"))
    return "\\setcounter{subsection}{%d}\n\n" % n + isi


BAB1_15_BARU = r"""\setcounter{section}{4}

\section{Kelayakan dan Sasaran Proyek}\label{sec:1.5k}

Pemilihan bentuk solusi dari enam alternatif, termasuk cara kerja, analisis ekonomi, dan alasan pemilihannya, diuraikan pada Bab 3 (Subbab~\ref{sec:3.0} sampai \ref{sec:3.00}). Alternatif yang terpilih adalah pengalihan beban otomatis berbasis IoT (JDSS EMS). Subbab ini menilai apakah solusi tersebut dapat diselesaikan dalam rentang waktu Capstone dan menetapkan sasaran pemanfaatan surplus pada purwarupa C-501."""

INTRO_BAB3 = r"""Permasalahan utama yang diselesaikan adalah energi surplus PV yang terbuang ketika baterai sudah penuh. Bab ini diawali dengan pemilihan bentuk solusi dari enam alternatif: basis perbandingan serta cara kerja dan algoritma setiap alternatif (Subbab~\ref{sec:3.0}), analisis ekonominya (Subbab~\ref{sec:1.5}), lalu seleksi dan keputusan solusi (Subbab~\ref{sec:3.00}). Setelah solusi ditetapkan, penyelesaiannya diuraikan menjadi empat kategori keputusan metode: (1) metode manajemen energi dan pengalihan beban (Subbab~\ref{sec:3.1}), (2) metode pengukuran daya dan kondisi baterai (Subbab~\ref{sec:3.2}), (3) metode komunikasi IoT (Subbab~\ref{sec:3.3}), dan (4) metode penyimpanan data dan \textit{dashboard} (Subbab~\ref{sec:3.4}). Subbab~\ref{sec:3.5} menjelaskan alasan sistem tidak memakai peramalan. Pemilihan akhir metode beserta justifikasinya disajikan pada Subbab~\ref{sec:3.6}."""
