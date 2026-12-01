"""Perubahan bahan C-601 v2 (1 Des 2026, permintaan Aisya):
- 2.5.4 Solar Power Diverter dan referensi Grid Neutral dihapus dari C-601 (termasuk satu kalimat di Bab 7.6)
- 2.10 Analisis Ekonomi Teknik diganti versi dengan penurunan rumus (b2_ekonomi.tex)
- Catatan revisi V.0.0, V.1.0, V.2.0 (NoRev 02); gambar Bukti Bebas Plagiasi dibatasi satu halaman
Pemakaian: python revisi_bahan_v2b.py <folder bahan> <bangun_c601_v2.py>
"""
import os, sys

D, BANGUN = sys.argv[1:3]
B = "\\"


def ganti(f, lama, baru, wajib=True):
    s = open(f, encoding="utf-8").read()
    if baru and baru in s and lama not in s:
        return
    assert s.count(lama) == 1 or not wajib, (f, lama[:60], s.count(lama))
    open(f, "w", encoding="utf-8", newline="\n").write(s.replace(lama, baru))


p = lambda f: os.path.join(D, f)

# 2.10 baru
s = open(p("b2_akhir.tex"), encoding="utf-8").read()
i = s.index(B + "section{Analisis Ekonomi Teknik}")
j = s.index(B + "section{Matriks Keputusan Berbobot}")
s = s[:i] + open(p("b2_ekonomi.tex"), encoding="utf-8").read().strip("\n") + "\n\n" + s[j:]
open(p("b2_akhir.tex"), "w", encoding="utf-8", newline="\n").write(s)

# Grid Neutral keluar
s = open(p("referensi_tambah.tex"), encoding="utf-8").read()
blok = [b for b in s.strip().split("\n\n") if not b.startswith(B + "bibitem{c6-GN}")]
open(p("referensi_tambah.tex"), "w", encoding="utf-8", newline="\n").write("\n\n".join(blok) + "\n")
ganti(p("BAB_07.tex"), " Sebagai pembanding alternatif S6, penulis memakai uraian cara kerja " + B + "textit{diverter} PV komersial yang mengalirkan surplus ke pemanas air secara otomatis " + B + "cite{c6-GN}.", "")
ganti(BANGUN, 's = s[:k] + bahan("b2_diverter.tex").strip("\\n") + "\\n\\n" + s[k:]\n', "")
ganti(p("Revisi_00.tex"), "x", "x", wajib=False)

# NoRev 02, Revisi_01 & 02 ikut disalin, bukti plagiasi satu halaman
ganti(p("Data_Capstone.tex"), B + "NoRev{00}", B + "NoRev{02}")
ganti(BANGUN, 'shutil.copy(os.path.join(BAHAN, "Revisi_00.tex"), os.path.join(OUT, "thesis", "Catatan_Revisi", "Revisi_00.tex"))',
      'for f in ("Revisi_00.tex", "Revisi_01.tex", "Revisi_02.tex"):\n    shutil.copy(os.path.join(BAHAN, f), os.path.join(OUT, "thesis", "Catatan_Revisi", f))')
ganti(p("DTETI_CP_C601.cls"), B + "includegraphics[width=" + B + "textwidth, frame]{Bukti_Bebas_Plagiasi.pdf}",
      B + "includegraphics[page=1, width=" + B + "textwidth, height=0.85" + B + "textheight, keepaspectratio, frame]{Bukti_Bebas_Plagiasi.pdf}")
s = open(p("Revisi_00.tex"), encoding="utf-8").read()
print("ok; GN di bahan:", sum(open(p(f), encoding="utf-8").read().count("c6-GN") for f in os.listdir(D) if f.endswith(".tex")))
