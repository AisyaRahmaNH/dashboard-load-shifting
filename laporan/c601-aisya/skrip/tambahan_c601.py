"""Tambahan C-601 setelah masukan Aisya (1 Des 2026):
- Bab 7 diganti versi baru; Lampiran A (tangkapan WhatsApp) ditambahkan ke main.tex
- sitasi Grid Neutral (c6-GN) di Bab 2.1 dan Bab 3.1
- Referensi.tex disusun ulang menurut urutan kutipan
- halaman penanda Bukti Bebas Plagiasi (PDF dari gambar)
Pemakaian: python tambahan_c601.py <folder C-601> <bab7_baru.tex>
"""
import os, re, sys, shutil
from PIL import Image, ImageDraw, ImageFont

OUT, BAB7 = sys.argv[1:3]
B = "\\"
IL = os.path.join(OUT, "thesis", "Isi_Laporan")
MAIN = os.path.join(OUT, "thesis", "Main")
shutil.copy(BAB7, os.path.join(IL, "BAB_07.tex"))


def ganti(f, lama, baru):
    p = os.path.join(IL, f) if not f.startswith("Main/") else os.path.join(MAIN, f[5:])
    s = open(p, encoding="utf-8").read()
    if baru in s:
        return
    assert s.count(lama) == 1, (f, lama[:50], s.count(lama))
    open(p, "w", encoding="utf-8", newline="\n").write(s.replace(lama, baru))


# Bab 2.1: diverter komersial
ganti("BAB_02.tex", "misalnya pompa yang mengisi tandon atau pemanas air.",
      "misalnya pompa yang mengisi tandon atau pemanas air. Pada pasar PLTS rumah tangga, prinsip ini dipakai oleh "
      + B + "textit{solar power diverter} komersial, yaitu alat yang mendeteksi saat produksi PV melebihi pemakaian rumah, "
      "lalu mengalirkan kelebihannya ke pemanas air atau peralatan lain secara otomatis tanpa campur tangan penghuni " + B + "cite{c6-GN}.")
# Bab 3.1: pengantar analisis alternatif
ganti("BAB_03.tex", B + "section{Analisis Alternatif Solusi}" + B + "label{sec:c601-3.1}\n",
      B + "section{Analisis Alternatif Solusi}" + B + "label{sec:c601-3.1}\n\n"
      "Salah satu acuan utama dalam menyusun alternatif adalah cara kerja " + B + "textit{diverter} PV komersial, yang mengalirkan surplus "
      "PV ke pemanas air dan cocok untuk rumah tanpa baterai " + B + "cite{c6-GN}. Pada rumah studi kasus yang sudah memiliki baterai, "
      "alat serupa (alternatif S6) dibandingkan dengan pengalihan beban berbasis IoT yang dirancang kelompok (S5).\n")

# main.tex: makro lampiran + input LAMPIRAN
p = os.path.join(MAIN, "main.tex")
s = open(p, encoding="utf-8").read()
if "newcommand{" + B + "lampiran}" not in s:
    s = s.replace("% ------------------------------------------------------------ %\n% Awal Dokumen",
                  "% Halaman lampiran (A.1, A.2, ...)\n" + B + "newcommand{" + B + "lampiran}[2]{%\n"
                  "  " + B + "clearpage" + B + "chapter*{LAMPIRAN #1. #2}" + B + "phantomsection%\n"
                  "  " + B + "addcontentsline{toc}{chapter}{LAMPIRAN #1" + B + "quad #2}%\n"
                  "  " + B + "setcounter{figure}{0}" + B + "setcounter{table}{0}%\n"
                  "  " + B + "renewcommand{" + B + "thefigure}{#1.\\arabic{figure}}%\n"
                  "  " + B + "renewcommand{" + B + "thetable}{#1.\\arabic{table}}}\n\n"
                  "% ------------------------------------------------------------ %\n% Awal Dokumen", 1)
    s = s.replace(B + "end{thebibliography}\n",
                  B + "end{thebibliography}\n\n% Lampiran\n" + B + "input{../Isi_Laporan/LAMPIRAN.tex}\n", 1)
    open(p, "w", encoding="utf-8", newline="\n").write(s)

# Referensi: tambah c6-GN dan urutkan menurut kutipan
rp = os.path.join(MAIN, "Referensi.tex")
entri = {}
for e in re.split(r"\n[ \t]*\n", open(rp, encoding="utf-8").read().strip()):
    m = re.match(r"\s*\\bibitem\{([^}]*)\}", e)
    if m:
        entri[m.group(1)] = e.strip()
entri["c6-GN"] = (B + "bibitem{c6-GN} Grid Neutral, ``Solar power diverters explained: Turning excess energy into hot water or home use,'' "
                  + B + "textit{Grid Neutral Blog}, 23 Apr. [Daring]. Tersedia: " + B
                  + "url{https://www.grid-neutral.co.uk/blog/solar-power-diverters-explained-turning-excess-energy-into-hot-water-or-home-use} [Diakses: 1 Des. 2026].")
urut = []
for f in ["BAB_0%d.tex" % i for i in range(1, 9)] + ["LAMPIRAN.tex"]:
    t = re.sub(r"(?<!\\)%.*", "", open(os.path.join(IL, f), encoding="utf-8").read())
    for m in re.finditer(r"\\cite\{([^}]*)\}", t):
        for k in m.group(1).split(","):
            k = k.strip()
            if k not in urut:
                urut.append(k)
print("tanpa entri:", [k for k in urut if k not in entri])
open(rp, "w", encoding="utf-8", newline="\n").write("\n\n".join(entri[k] for k in urut if k in entri) + "\n")
print("referensi:", len([k for k in urut if k in entri]))

# Penanda Bukti Bebas Plagiasi (A4 150 dpi)
img = Image.new("RGB", (1240, 1754), "white")
d = ImageDraw.Draw(img)
try:
    f1 = ImageFont.truetype("arialbd.ttf", 54); f2 = ImageFont.truetype("arial.ttf", 34)
except OSError:
    f1 = f2 = ImageFont.load_default()
d.rectangle([60, 60, 1180, 1694], outline="black", width=4)
for y, teks, f in [(700, "TEMPAT BUKTI BEBAS PLAGIASI", f1),
                   (800, "Ganti berkas ini dengan halaman utama similarity report (Turnitin)", f2),
                   (860, "dan simpan dengan nama fig/Bukti_Bebas_Plagiasi.pdf", f2)]:
    w = d.textlength(teks, font=f)
    d.text(((1240 - w) / 2, y), teks, fill="black", font=f)
img.save(os.path.join(OUT, "fig", "Bukti_Bebas_Plagiasi.pdf"), resolution=150)
print("ok")
