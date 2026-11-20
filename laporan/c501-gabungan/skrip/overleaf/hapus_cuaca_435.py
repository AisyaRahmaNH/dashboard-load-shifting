"""Hapus pembahasan cuaca/data cuaca dari Subbab 4.3.5 (permintaan Aisya, 20 Nov 2026).
Pemakaian: python hapus_cuaca_435.py <folder thesis atau merah> [merah]
"""
import os, re, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
TAG = "\\textcolor{red}{"


def buka(rel):
    for c in (os.path.join(D, rel), os.path.join(D, "thesis", rel)):
        if os.path.exists(c):
            return c
    raise SystemExit("tidak ada " + rel)


def merah(t):
    return TAG + t + "}" if MERAH else t


def hapus(t, catatan):
    return ("% [DIHAPUS] " + catatan + "\n") if MERAH else ""


p = buka("Isi_Laporan/BAB_04.tex")
s = open(p, encoding="utf-8").read()
a = s.index("\\label{sec:4.3.5}")
b = s.index("\\label{sec:4.4}", a)
w = s[a:b]


def ganti(lama, baru):
    global w
    if w.count(lama) != 1:
        raise SystemExit("ditemukan %d: %s" % (w.count(lama), lama[:80]))
    w = w.replace(lama, baru)


ganti("Grafik rumah studi kasus dan profil cuaca untuk Simulasi Beban",
      "Grafik rumah studi kasus dan " + merah("profil PV") + " untuk Simulasi Beban")
ganti(" Kartu Cuaca membandingkan indeks langit data inverter dengan satelit NASA POWER pada hari-hari Juli 2026.",
      ("\n% [DIHAPUS] satu kalimat\n" if MERAH else ""))
ganti("sehingga bila awan lewat sebentar aki masih sempat penuh kembali",
      "sehingga bila " + merah("surplus hilang sebentar") + " aki masih sempat penuh kembali")
ganti("Nilai k $\\approx$ 1 berarti cerah, k \\textless{} 0,5 berarti berawan tebal. ",
      merah("Nilai k $\\approx$ 1 berarti daya PV mendekati profil langit cerah.") + " ")
# butir 5 (indeks harian dan kategori cerah/berawan/mendung)
m = re.search(r"\n\\item \\textbf\{Indeks harian\.\}[^\n]*", w)
assert m, "butir Indeks harian"
w = w[:m.start()] + ("\n% [DIHAPUS] butir 5" if MERAH else "") + w[m.end():]
# kalimat jumlah hari cerah/berawan
m = re.search(r"Dari 28 hari data lengkap Juli 2026 diperoleh 21 hari cerah[^.]*\. ", w)
assert m, "kalimat hari cerah"
w = w[:m.start()] + w[m.end():]
# paragraf validasi satelit + Gambar a_14
i = w.index("Indeks ini divalidasi terhadap data satelit")
j = w.index("\\end{figure}", w.index("a_14.png")) + len("\\end{figure}")
w = w[:i] + hapus("", "paragraf validasi indeks dan Gambar a_14") + w[j:].lstrip("\n")
s = s[:a] + w + s[b:]
assert "a-A46" not in s and "NASA" not in s[a:a + len(w)].replace("% [DIHAPUS]", "")
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok BAB_04")

# referensi NASA POWER tidak lagi dikutip di mana pun
p = buka("Main/Referensi.tex")
s = open(p, encoding="utf-8").read()
i = s.index("\\bibitem{a-A46}")
awal_baris = s.rfind("\n", 0, i) + 1
if s.startswith(TAG, awal_baris):
    # versi merah: a-A45 dan a-A46 berada dalam satu \textcolor{red}{...} pada satu baris
    akhir = s.index("\n", i)
    assert s[akhir - 1] == "}"
    s = s[:i].rstrip() + "}" + s[akhir:]
    s = s.replace(s[awal_baris:s.index("\n", awal_baris)], s[awal_baris:s.index("\n", awal_baris)] +
                  "\n% [DIHAPUS] a-A46", 1)
else:
    j = s.find("\\bibitem{", i + 5)
    j = len(s) if j < 0 else j
    s = s[:i] + ("% [DIHAPUS] a-A46\n\n" if MERAH else "") + s[j:]
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok Referensi")
