"""Halaman pengesahan diganti hasil pindaian bertanda tangan (fig/Halaman_Pengesahan.pdf).
Tabel pengesahan lama dinonaktifkan dengan \\iffalse ... \\fi agar mudah dikembalikan.
Pemakaian: python pengesahan_pindaian.py <HalamanAwal.tex>
"""
import sys

p = sys.argv[1]
s = open(p, encoding="utf-8").read()
B = "\\"
awal = "  % ---------------- Halaman Pengesahan ----------------\n"
akhir = "  " + B + "end{tabular}" + B + "par}\n"
i = s.index(awal) + len(awal)
j = s.index(akhir, i) + len(akhir)
lama = s[i:j]
assert "USULAN JUDUL" in lama and "JUMLAH HALAMAN" in lama

baru = (
    "  % Hasil pindaian bertanda tangan (20 Nov 2026), berkas fig/Halaman_Pengesahan.pdf.\n"
    "  % Nomor halaman \"ii\" sudah tercetak pada pindaian, jadi LaTeX tidak menambah nomor halaman.\n"
    "  " + B + "clearpage\n"
    "  " + B + "preface\n"
    "  " + B + "setcounter{page}{2}%\n"
    "  " + B + "includepdf[pages=1,pagecommand={" + B + "thispagestyle{empty}" + B + "phantomsection"
    + B + "addcontentsline{toc}{chapter}{HALAMAN PENGESAHAN}}]{Halaman_Pengesahan.pdf}\n"
    "  % ---- Versi tabel lama (nonaktif). Hapus \\iffalse dan \\fi untuk memakainya lagi. ----\n"
    "  " + B + "iffalse\n" + lama.replace("  " + B + "setcounter{page}{2}%\n", "", 1) + "  " + B + "fi\n"
)
s = s[:i] + baru + s[j:]

paket = B + "usepackage{pdfpages}"
if paket not in s:
    s = s.replace(B + "makeatletter", "% Halaman pengesahan dari berkas PDF hasil pindaian\n" + paket + "\n" + B + "makeatletter", 1)
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok")
