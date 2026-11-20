r"""Restrukturisasi (permintaan Aisya 20 Nov 2026), di atas unduhan Overleaf "(3) (1)":
- Isi lama Subbab 1.5.1-1.5.5 (alternatif solusi dan ekonomi) dipindah ke Bab 3 sebagai
  3.1 Alternatif Solusi dan Cara Kerjanya, 3.2 Analisis Ekonomi Alternatif, 3.3 Seleksi dan Keputusan Solusi.
- Bab 1: 1.5 menjadi "Kelayakan dan Sasaran Proyek" (isi lama 1.5.6-1.5.7). 1.6 dan 1.7 tetap.
- Subbab lama Bab 3 (3.1-3.6) menjadi 3.4-3.9. Rujukan nomor manual di semua bab disesuaikan.
- Sisa "Metode A/B" dihapus; main.tex garis tabel 0,7 pt.
Keluaran: versi bersih ke <T>, versi bertanda merah ke <M>.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bab3_bagian as P

T, M = sys.argv[1], sys.argv[2]
FILES = ["Isi_Laporan/BAB_0%d.tex" % i for i in range(1, 8)] + ["Isi_Laporan/LAMPIRAN.tex", "Main/Intisari.tex", "Main/Ringkasan_Eksekutif.tex", "Main/main.tex"]
B = {f: open(os.path.join(T, f), encoding="utf-8").read().replace("\r\n", "\n") for f in FILES}
R = dict(B)
RED = lambda s: "\\textcolor{red}{" + s + "}"


def ganti(f, lama, baru, red=None):
    assert B[f].count(lama) == 1, (f, B[f].count(lama), lama[:90])
    B[f] = B[f].replace(lama, baru)
    R[f] = R[f].replace(lama, red if red is not None else RED(baru))


def regex_semua(pola, fungsi):
    for f in FILES:
        B[f] = re.sub(pola, lambda m: fungsi(m), B[f])
        R[f] = re.sub(pola, lambda m: RED(fungsi(m)), R[f])


# ------------------------------------------------------------------ 1. rujukan nomor manual (sebelum pemindahan)
regex_semua(r"Subbab(~| )3\.([1-6])((?:\.\d)?)(?![0-9])", lambda m: "Subbab%s3.%d%s" % (m.group(1), int(m.group(2)) + 3, m.group(3)))
PETA15 = {"1": "3.2.1", "2": "3.2.2", "3": "3.3.1", "4": "3.2.3", "5": "3.2.4", "6": "1.5.1", "7": "1.5.2"}
regex_semua(r"Subbab(~| )1\.5\.([1-7])(?![0-9])", lambda m: "Subbab%s%s" % (m.group(1), PETA15[m.group(2)]))
regex_semua(r"Subbab(~| )1\.5(?![0-9]|\.[0-9])",lambda m: "Subbab%s3.2" % m.group(1))
ganti("Isi_Laporan/LAMPIRAN.tex", "1.5--1.5.5 alternatif solusi dan ekonomi", "3.1--3.3 alternatif solusi dan ekonomi")
ganti("Isi_Laporan/LAMPIRAN.tex", "1.5.6--1.5.7 kelayakan dan sasaran C-501", "1.5 kelayakan dan sasaran C-501")
ganti("Isi_Laporan/BAB_03.tex", r"Tabel~3.1 membandingkan ketiga metode", r"Tabel~\ref{tab:i-3-1} membandingkan ketiga metode",
      red=RED(r"Tabel~\ref{tab:i-3-1}") + " membandingkan ketiga metode")
ganti("Isi_Laporan/BAB_03.tex", "Persamaan 3.1", r"Persamaan~\ref{eq:h-3-1}")
ganti("Isi_Laporan/BAB_03.tex", "Persamaan 3.2", r"Persamaan~\ref{eq:h-3-2}")

# ------------------------------------------------------------------ 2. satu metode
B1 = "Isi_Laporan/BAB_01.tex"
for lama, baru in (
    ("dengan Metode B yang memakai profil hari cerah 8 Juli 2026 sebagai acuan potensi", "dengan metode hari referensi, yang memakai profil hari cerah 8 Juli 2026 sebagai acuan potensi"),
    ("menurut Metode B (profil hari referensi 8 Juli 2026), sama dengan Subbab 1.1.2; Metode A memberi 28,5 kWh.", "menurut metode hari referensi (profil 8 Juli 2026), sama dengan Subbab 1.1.2."),
    ("berbeda dari Metode B; yang dipakai dari simulasi hanya rasio serapannya, lalu diterapkan pada 36,19 kWh Metode B", "berbeda dari hasil Subbab 1.1.2; yang dipakai dari simulasi hanya rasio serapannya, lalu diterapkan pada 36,19 kWh hasil Subbab 1.1.2"),
    ("(36,19 kWh per bulan menurut Metode B)", "(36,19 kWh per bulan, Subbab 1.1.2)"),
    ("yang dibutuhkan Metode B sebagai profil referensi", "yang dibutuhkan sebagai profil referensi"),
    (r"96,2 \% $\times$ Metode B", r"96,2 \% $\times$ 36,2 kWh"),
):
    ganti(B1, lama, baru)
for lama, baru in (("Kurtailmen 3 bulan/tahun, Metode B &", "Kurtailmen 3 bulan/tahun &"), ("Kurtailmen 6 bulan/tahun, Metode B &", "Kurtailmen 6 bulan/tahun &"),
                   ("Kurtailmen 9 bulan/tahun, Metode B &", "Kurtailmen 9 bulan/tahun &"),
                   (r"\textbf{12 bulan/tahun, Metode B (dasar)} &", r"\textbf{Kurtailmen 12 bulan/tahun (dasar)} &"),
                   (r"Energi PV terbuang, Metode B (dasar) & \textbf{36,2 kWh}", r"Energi PV terbuang & \textbf{36,2 kWh}")):
    sel = baru.split(" &")[0]
    ganti(B1, lama, baru, red=RED(sel) + " &" + baru[len(sel) + 2:])
for baris in ("12 bulan/tahun, Metode A (pembanding) & 28,5 & 27,4 & 36.970 & 27 bln \\\\ \\hline\n",
              "Energi PV terbuang, Metode A (pembanding) & 28,5 kWh & Rata-rata jam tidak penuh \\\\ \\hline\n"):
    ganti(B1, baris, "", red="% [DIHAPUS] " + baris.split("&")[0].strip() + "\n")
ganti("Isi_Laporan/BAB_06.tex", "energi PV terbuang 36,19 kWh (Metode B);", "energi PV terbuang 36,19 kWh (Subbab 1.1.2);")
ganti("Isi_Laporan/BAB_06.tex", "Kurtailmen Juli 2026 (Metode B) &", "Kurtailmen Juli 2026 &", red=RED("Kurtailmen Juli 2026") + " &")
ganti("Isi_Laporan/BAB_06.tex", "Angka ini batas atas, karena memakai Metode B dan menganggap seluruh energi terserap menggantikan listrik PLN.",
      "Angka ini batas atas, karena menganggap seluruh energi terserap menggantikan listrik PLN.")
ganti("Isi_Laporan/BAB_07.tex", r"(5,2 \% potensi; Metode B)", r"(5,2 \% potensi PV)")
ganti("Isi_Laporan/LAMPIRAN.tex", r"36,19 kWh/bulan (Metode B, dasar); 28,53 kWh/bulan (Metode A, pembanding); 5,2 \% potensi PV",
      r"36,19 kWh/bulan; 5,2 \% potensi PV (metode hari referensi)")
ganti("Main/Intisari.tex", r"atau 5,2 \% potensi PV (Metode B, profil hari referensi).", r"atau 5,2 \% potensi PV (metode profil hari referensi).")

# ------------------------------------------------------------------ 3. main.tex
ganti("Main/main.tex", "\\usepackage{array}\n", "\\usepackage{array}\n% Garis tabel lebih tegas (revisi pembimbing 20 Nov 2026)\n\\setlength{\\arrayrulewidth}{0.7pt}\n",
      red="\\usepackage{array}\n% [BARU] Garis tabel lebih tegas (revisi pembimbing 20 Nov 2026)\n\\setlength{\\arrayrulewidth}{0.7pt}\n")


# ------------------------------------------------------------------ 4. pindahkan 1.5 ke Bab 3
def pecah(s):
    a = s.index("\\setcounter{section}{4}\n\n\\section{Usulan Solusi Potensial dan Analisis Alternatif}")
    h = s.index("\\label{sec:1.5}", a) + len("\\label{sec:1.5}")
    sub = [s.index("\\setcounter{subsection}{%d}" % k, h) for k in range(7)]
    z = s.index("\\setcounter{section}{5}", sub[6])
    intro = s[h:sub[0]].strip("\n")
    blok = [s[sub[k]:(sub[k + 1] if k < 6 else z)].strip("\n") for k in range(7)]
    return s[:a], intro, blok, s[z:]


def bab3_baru(intro, b):
    return "\n\n".join([
        P.INTRO_31, P.BASIS_JUDUL, intro, P.CARA_KERJA_BLOK, "",
        P.INTRO_32, P.blok(b[0], 0), P.blok(b[1], 1), P.blok(b[3], 2), P.blok(b[4], 3), "",
        P.INTRO_33, P.blok(b[2], 0), P.blok(P.SARING, 1), P.blok(P.NILAI, 2), P.blok(P.KEPUTUSAN, 3)])


pre, intro_b, blok_b, post = pecah(B[B1])
B[B1] = pre + P.BAB1_15_BARU + "\n\n\n" + P.blok(blok_b[5], 0) + "\n\n\n" + P.blok(blok_b[6], 1) + "\n\n\n" + post
pre_r, intro_r, blok_r, post_r = pecah(R[B1])
R[B1] = (pre_r + "% ===== [DIPINDAH] Isi lama Subbab 1.5 (pengantar, 1.5.1-1.5.5) dipindah ke Bab 3 Subbab 3.1-3.3 =====\n"
         + "\\begingroup\\color{red}\n" + P.BAB1_15_BARU + "\n\\endgroup\n\n\n"
         + P.blok(blok_r[5], 0).replace("\\setcounter{subsection}{0}", "\\setcounter{subsection}{0} % [DIUBAH dari 5]", 1) + "\n\n\n"
         + P.blok(blok_r[6], 1).replace("\\setcounter{subsection}{1}", "\\setcounter{subsection}{1} % [DIUBAH dari 6]", 1) + "\n\n\n" + post_r)

B3 = "Isi_Laporan/BAB_03.tex"
intro_lama = (r"Permasalahan utama yang diselesaikan adalah energi surplus PV yang terbuang ketika baterai sudah penuh. Penyelesaiannya diuraikan menjadi empat kategori keputusan metode: (1) metode manajemen energi dan pengalihan beban (\textcolor{red}{Subbab 3.4}), (2)")
# intro Bab 3 sudah terkena geser nomor di langkah 1; ganti seluruh paragraf pertama
for d, red in ((B, False), (R, True)):
    s = d[B3]
    i = s.index("Permasalahan utama yang diselesaikan")
    j = s.index("\n", i)
    d[B3] = s[:i] + (RED(P.INTRO_BAB3) if red else P.INTRO_BAB3) + s[j:]
    d[B3] = re.sub(r"\\setcounter\{section\}\{(\d)\}",
                   lambda m: "\\setcounter{section}{%d}" % (int(m.group(1)) + 3) + (" % [DIUBAH dari " + m.group(1) + "]" if red else ""), d[B3])
jb = "\\setcounter{section}{3}\n\n\\section{Metode Manajemen Energi dan Load Shifting}"
jr = "\\setcounter{section}{3} % [DIUBAH dari 0]\n\n\\section{Metode Manajemen Energi dan Load Shifting}"
assert B[B3].count(jb) == 1 and R[B3].count(jr) == 1
B[B3] = B[B3].replace(jb, bab3_baru(intro_b, blok_b) + "\n\n\n" + jb)
R[B3] = R[B3].replace(jr, "% ===== [BARU/DIPINDAH] Subbab 3.1-3.3 seluruhnya (merah) =====\n\\begingroup\\color{red}\n"
                      + bab3_baru(intro_r, blok_r) + "\n\\endgroup\n% ===== [AKHIR BARU/DIPINDAH] =====\n\n\n" + jr)

# ------------------------------------------------------------------ tulis
for f in FILES:
    assert not re.search(r"\bMetode [AB]\b", B[f]), f
    asli = open(os.path.join(T, f), encoding="utf-8").read().replace("\r\n", "\n")
    if B[f] == asli:
        continue
    open(os.path.join(T, f), "w", encoding="utf-8", newline="\n").write(B[f])
    os.makedirs(os.path.dirname(os.path.join(M, f)), exist_ok=True)
    open(os.path.join(M, f), "w", encoding="utf-8", newline="\n").write(R[f])
    print("berubah:", f)
