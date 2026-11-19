"""Tulis main.tex, Data_Capstone.tex, salin kelas & aset template ke out/."""
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baca_docx import baca, teks  # noqa: E402
from latexify import esc  # noqa: E402

AKAR = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(AKAR, "out")
TPL = os.path.join(AKAR, "tpl")

shutil.copy(os.path.join(TPL, "thesis", "Main", "DTETI_CP_C501.cls"), os.path.join(OUT, "thesis", "Main"))
for f in ("Logo_UGM.pdf", "Logo_UGM.eps"):
    shutil.copy(os.path.join(TPL, "fig", f), os.path.join(OUT, "fig"))

# data anggota dari tabel pengesahan Zhafran
d = baca(os.path.join(AKAR, "src", "z.docx"))
anggota = []
for b in d["blocks"]:
    if b["t"] == "tbl" and teks(b).startswith("No | Isian"):
        for r in b["rows"]:
            sel = [" ".join(teks(x) for x in c["blocks"] if x["t"] == "p").strip() for c in r["cells"]]
            if len(sel) == 3 and sel[1].startswith(("Ketua", "Anggota")):
                bag = [x.strip() for x in sel[2].split("\u00b7")]
                if len(bag) >= 4:
                    anggota.append(bag[:4])
        break


def tumpuk(xs):
    return "\\begin{tabular}[t]{@{}l@{}}" + " \\\\ ".join(xs) + "\\end{tabular}"


nama = tumpuk([esc(a[0]) for a in anggota]) if anggota else "[ISI: nama]"
nim = tumpuk([esc(a[1]) for a in anggota]) if anggota else "[ISI: NIM]"
prodi = esc(anggota[0][2]) if anggota else "Teknik Elektro"
email = tumpuk(["\\texttt{" + esc(a[3]) + "}" for a in anggota]) if anggota else "[ISI: email]"

data = f"""% ===================================================================
% DATA DOKUMEN C-501 A-02 (digabung otomatis; judul belum final)
% ===================================================================
\\judul{{[ISI: judul final belum disepakati tim]}}
\\title{{[ISI: final title]}}
\\NoDok{{A\\_02}}
\\NoRev{{00}}
% Template hanya menyediakan satu baris mahasiswa; keempat anggota ditumpuk dalam satu sel.
\\MHS{{{nama}}}{{{nim}}}{{{prodi}}}{{{email}}}
\\DPA{{Dr. Rian Fatah Mochamad, S.T., M.Eng.}}{{\\textcolor{{red}}{{[ISI: NIP/NIU]}}}}
\\DPB{{--}}{{--}}
\\Tempat{{Departemen Teknik Elektro dan Teknologi Informasi \\newline Fakultas Teknik \\newline Universitas Gadjah Mada}}
"""
with open(os.path.join(OUT, "thesis", "Main", "Data_Capstone.tex"), "w", encoding="utf-8") as f:
    f.write(data)

# ---------------------------------------------------------------------------------------------------
# Halaman judul + pengesahan mengikuti C-251 (urutan: Zhafran, Aisya, Ivan, Heikmal); tanpa Bukti Bebas Plagiasi
# ---------------------------------------------------------------------------------------------------
URUT = ["Zhafran", "Aisya", "Ivan", "Heikmal"]
ang = sorted(anggota, key=lambda a: next((k for k, u in enumerate(URUT) if a[0].startswith(u)), 9))
PERAN = ["KETUA KELOMPOK", "ANGGOTA 1", "ANGGOTA 2", "ANGGOTA 3"]
JUDUL_ID = "[Judul final belum disepakati tim]"
JUDUL_EN = "[Final title not yet agreed]"

sampul_mhs = "\n".join(f"\\textbf{{{esc(a[0])}}} & \\textbf{{{esc(a[1])}}} \\\\" for a in ang)
baris = []
no = 7
for peran, a in zip(PERAN, ang):
    baris.append(f"""{no}. & {peran} & & \\hfill Tanda Tangan : \\\\
 & \\quad a. Nama Lengkap & : & {esc(a[0])} \\\\
 & \\quad b. NIM & : & {esc(a[1])} \\\\
 & \\quad c. Prodi & : & {esc(a[2])} \\\\
 & \\quad d. Email & : & {esc(a[3])} \\\\[2mm] \\hline""")
    no += 1
baris_mhs = "\n".join(baris)

halaman_awal = r"""% ===================================================================
% Halaman awal C-501 A-02: sampul dan halaman pengesahan mengikuti dokumen C-251 kelompok,
% tanpa halaman Bukti Bebas Plagiasi. Menggantikan \maketitle bawaan kelas (kelas tidak diubah).
% ===================================================================
\makeatletter
\renewcommand\maketitle{%
  \captionsetup[figure]{labelfont={default},labelformat={default},labelsep=period,name={Gambar }}%
  \captionsetup[table]{labelfont={default},labelformat={default},labelsep=period,name={Tabel }}%
  \captionsetup[algorithm]{labelfont={bf},labelformat={default},labelsep=period,name={Algoritme }}%
  \global\let\maketitle\relax
  % ---------------- Sampul ----------------
  \clearpage
  \frontmatters
  \pdfbookmark[0]{SAMPUL}{sampul}%
  \begin{center}%
    \singlespacing
    {\Large\bfseries """ + esc(JUDUL_ID.upper()) + r"""\par}%
    \vskip 8mm
    {\Large\bfseries DOKUMEN C-501\par}%
    \vskip 18mm
    \includegraphics[width=75mm]{Logo_UGM.pdf}\par
    \vskip 16mm
    {\large\bfseries Disusun Oleh :\par}%
    \vskip 5mm
    {\large
    \begin{tabular}{@{}l@{\hspace{2cm}}l@{}}
""" + sampul_mhs + r"""
    \end{tabular}\par}%
    \vfill
    \onehalfspacing
    {\large\bfseries DOKUMENTASI \textit{CAPSTONE PROJECT}\par
     DEPARTEMEN TEKNIK ELEKTRO DAN TEKNOLOGI INFORMASI\par
     FAKULTAS TEKNIK\par
     UNIVERSITAS GADJAH MADA\par
     2026\par}%
  \end{center}%
  % ---------------- Halaman Pengesahan ----------------
  \clearpage
  \preface
  \setcounter{page}{2}%
  \phantomsection\addcontentsline{toc}{chapter}{HALAMAN PENGESAHAN}%
  \begin{center}{\large\bfseries HALAMAN PENGESAHAN\par}\end{center}
  \vskip 4mm
  {\singlespacing\normalsize
  \setlength{\tabcolsep}{3pt}\renewcommand{\arraystretch}{1.2}%
  \noindent\begin{tabular}{|p{0.7cm} >{\raggedright\arraybackslash}p{5.0cm} p{0.25cm} p{9.7cm}|}
  \hline
  1. & USULAN JUDUL & : & """ + esc(JUDUL_ID) + r""" \\
     &              & : & \textit{""" + esc(JUDUL_EN) + r"""} \\ \hline
  2. & JENIS DOKUMEN & : & IMPLEMENTASI SOLUSI \\ \hline
  3. & KODE DOKUMEN & : & C-501 \\ \hline
  4. & NOMOR DOKUMEN & : & C-501-A\_02 \\ \hline
  5. & NOMOR REVISI & : & 00 \\ \hline
  6. & TANGGAL PENERBITAN & : & 20 November 2026 \\ \hline
""" + baris_mhs + r"""
  11. & DOSEN PEMBIMBING & & \hfill Tanda Tangan : \\
      & \quad a. Nama Lengkap & : & Dr. Rian Fatah Mochamad, S.T., M.Eng. \\
      & \quad b. NIP & : & 111 1990 09 2024 08 101 \\[2mm] \hline
  12. & TEMPAT PELAKSANAAN & : & Departemen Teknik Elektro dan Teknologi Informasi \newline Fakultas Teknik \\ \hline
  13. & JUMLAH HALAMAN & : & \pageref{LastPage} \\ \hline
  \end{tabular}\par}
  % ---------------- Daftar isi, gambar, tabel ----------------
  \renewcommand{\contentsname}{{\uppercase{Daftar Isi}}}%
  \renewcommand{\listfigurename}{{\uppercase{Daftar Gambar}}}%
  \renewcommand{\listtablename}{{\uppercase{Daftar Tabel}}}%
  \renewcommand\bibname{REFERENSI}%
  \onehalfspacing{%
    \newpage\chapter*{ }\centering\vspace*{-5.5em}\phantomsection\tableofcontents
    \newpage\chapter*{ }\centering\vspace*{-5.5em}\phantomsection\listoffigures
    \newpage\chapter*{ }\centering\vspace*{-5.5em}\phantomsection\listoftables
  }%
  % ---------------- Catatan revisi, intisari, ringkasan ----------------
  \begin{revisi}
    \noindent
    \begin{longtable}{|D{1.5cm} | D{2.5cm} | M{11cm}|}
      \hline
      \textbf{VERSI} & \textbf{TANGGAL} & \multicolumn{1}{|D{11cm}|}{\textbf{PERBAIKAN}} \\
      \hline
      \input{../Catatan_Revisi/Revisi_00.tex}
      \\ \hline
    \end{longtable}
  \end{revisi}
  \begin{intisari}\setlength{\parindent}{20pt}\input{Intisari.tex}\end{intisari}
  \begin{ringkasan}\setlength{\parindent}{20pt}\input{Ringkasan_Eksekutif.tex}\end{ringkasan}
  \clearpage
  \contents
}
% jangkar daftar isi untuk lingkungan bawaan kelas (agar tautan menuju halaman yang benar)
\let\lsh@revisi\revisi \def\revisi{\clearpage\phantomsection\lsh@revisi}
\let\lsh@intisari\intisari \def\intisari{\clearpage\phantomsection\lsh@intisari}
\let\lsh@ringkasan\ringkasan \def\ringkasan{\clearpage\phantomsection\lsh@ringkasan}
\makeatother
"""
with open(os.path.join(OUT, "thesis", "Main", "HalamanAwal.tex"), "w", encoding="utf-8") as f:
    f.write(halaman_awal)

BAB = [(1, "Pengantar", "chap:Pengantar"), (2, "Dasar Teori Pendukung", "chap:Dasar_Teori_Pendukung"),
       (3, "Analisis Studi Pustaka Kunci dan Pemilihan Metode", "chap:Analisis_Studi_Pustaka_Kunci_Pemilihan_Metode"),
       (4, "Detail Implementasi", "chap:Detail_Implementasi"),
       (5, "Pengujian dan Pembahasan", "chap:Pengujian_Improvement_dan_Pembahasan"),
       (6, "Analisis Mengenai Pengaruh Solusi \\textit{Engineering Design}", "chap:Impact_Engineering"),
       (7, "Kesimpulan dan Saran", "chap:Kesimpulan_Saran")]
bab_tex = "\n".join(f"""
% BAB {n:02d}
\\chapter{{\\uppercase{{{j}}}}}
\\label{{{l}}}
\\input{{../Isi_Laporan/BAB_{n:02d}.tex}}""" for n, j, l in BAB)

main = r"""\documentclass{DTETI_CP_C501}
% ===================================================================
% Laporan C-501 Kelompok A-02 -- gabungan draf Zhafran, Ivan, Aisya, Heikmal
% Dibuat otomatis dari .docx (skrip gabung.py). Kompilasi: pdfLaTeX (Overleaf) atau Tectonic/XeLaTeX.
% Main document = thesis/Main/main.tex
% ===================================================================
\usepackage{graphicx}
\usepackage{setspace}
\usepackage{subfigure}
\usepackage{array}
\usepackage{indentfirst}
\usepackage{titlesec}
\usepackage[utf8]{inputenc}
\usepackage{multirow}
\usepackage{multicol}
\usepackage{caption}
\usepackage{longtable}
\usepackage{float}
\usepackage{amssymb}
\usepackage[shortlabels]{enumitem}
\usepackage[section]{placeins}
\usepackage{url}
\bibliographystyle{plain}
\usepackage[numbers,sort&compress]{natbib}

\setcounter{secnumdepth}{3}
\setcounter{tocdepth}{2}
\captionsetup{font=small,labelsep=period,justification=centering}
\captionsetup[longtable]{font=small,labelsep=period}
\setlength{\LTpre}{6pt}\setlength{\LTpost}{6pt}
\setlist{nosep,leftmargin=*,itemsep=2pt}
\renewcommand{\topfraction}{0.9}\renewcommand{\bottomfraction}{0.8}
\renewcommand{\textfraction}{0.07}\renewcommand{\floatpagefraction}{0.75}
\setcounter{topnumber}{3}\setcounter{bottomnumber}{2}\setcounter{totalnumber}{4}
\urlstyle{same}
% Tectonic/XeLaTeX: TeX Gyre Termes (setara Times) agar huruf sama dengan pdfLaTeX + mathptmx
\usepackage{iftex}
\ifXeTeX
  \usepackage{fontspec}
  \setmainfont{texgyretermes}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]
\fi
\sloppy
\emergencystretch=3em
% Tautan daftar isi/gambar/tabel, sitasi, dan URL dapat diklik (warna hitam agar rapi saat dicetak)
\hypersetup{colorlinks=true,linkcolor=black,citecolor=black,urlcolor=blue,bookmarksnumbered=true,bookmarksopen=true,pdftitle={Laporan C-501 Kelompok A-02}}
\input{HalamanAwal.tex}

% Penanda: [ISI: ...] dan [CEK: ...] = data/keputusan yang belum ada (merah tebal)
\providecommand{\isi}[1]{\textcolor{red}{\textbf{[ISI: #1]}}}
\newcommand{\tanda}[1]{\textcolor{red}{\textbf{#1}}}
% Sub-judul tanpa nomor di dalam subbab (Langkah 1, Penjelasan A, ...)
\newcommand{\subjudul}[1]{\par\medskip\noindent{\bfseries #1}\par\nopagebreak\smallskip}
% Lampiran
\newcommand{\lampiran}[2]{%
  \clearpage\chapter*{LAMPIRAN #1. #2}\phantomsection\suppressfloats[t]%
  \addcontentsline{toc}{chapter}{LAMPIRAN #1\quad #2}%
  \setcounter{figure}{0}\setcounter{table}{0}\setcounter{equation}{0}%
  \renewcommand{\thefigure}{#1.\arabic{figure}}%
  \renewcommand{\thetable}{#1.\arabic{table}}%
  \renewcommand{\theequation}{#1.\arabic{equation}}}

\begin{document}
\input{Data_Capstone.tex}
\maketitle
""" + bab_tex + r"""

% Referensi
\begin{thebibliography}{999}
\input{Referensi.tex}
\end{thebibliography}

% Lampiran
\input{../Isi_Laporan/LAMPIRAN.tex}

\end{document}
"""
with open(os.path.join(OUT, "thesis", "Main", "main.tex"), "w", encoding="utf-8") as f:
    f.write(main)
print("main.tex ditulis;", len(anggota), "anggota")
