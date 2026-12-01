"""Perbaikan minimum agar naskah C-501 (zip 19Nov (3)(5)) dapat dikompilasi tanpa error di XeLaTeX lokal.
Isi teks tidak diubah; hanya kurung kurawal/struktur LaTeX yang rusak. Overleaf tetap menghasilkan PDF walau ada
error, jadi tampilan A02_C501.pdf dipertahankan sedekat mungkin.
Pemakaian: python perbaiki_kompilasi_c501.py <folder thesis>
"""
import os, sys

D = sys.argv[1]
B = "\\"
PERBAIKAN = [
    # Gambar 4.1: kurung kurawal berlebih di caption; di PDF Overleaf "(purwarupa 12 V)" tercetak di bawah caption
    ("Isi_Laporan/BAB_04.tex",
     B + "caption{Diagram blok sistem " + B + "textit{load shifting}}} (purwarupa 12 V)}",
     B + "caption{Diagram blok sistem " + B + "textit{load shifting} (purwarupa 12 V)}"),
    # Gambar pohon catu daya: jalur "fig/..." hanya terbaca di Overleaf; graphicspath sudah menunjuk ../../fig/
    ("Isi_Laporan/BAB_04.tex", "{fig/diagram_catu_daya.png}", "{diagram_catu_daya.png}"),
]
for f, lama, baru in PERBAIKAN:
    p = os.path.join(D, f)
    s = open(p, encoding="utf-8").read()
    n = s.count(lama)
    print("%s: %d" % (f, n))
    if n:
        open(p, "w", encoding="utf-8", newline="\n").write(s.replace(lama, baru))

# Subbab 4.3.5 tertulis dua kali: salinan pertama (versi terbaru, istilah "load shifting") terpotong di tengah
# Tabel tab:a-4-1, lalu salinan lama (istilah JDSS EMS) mengulang dari awal. Salinan lama dibuang sampai baris
# tabel yang sama, sehingga tabel salinan pertama berlanjut ke baris Hosting dan Data rumah lalu ditutup.
p = os.path.join(D, "Isi_Laporan", "BAB_04.tex")
s = open(p, encoding="utf-8").read()
judul_lama = B + "subsection{Implementasi Dashboard Web}" + B + "label{sec:4.3.5}"
baris = "Akun " + B + "& riwayat & Firebase JS SDK 13 (Auth + Realtime Database) & Login, peran, riwayat per menit, kejadian, pengaturan " + B + B + " " + B + "hline\n"
if s.count(baris) == 2 and judul_lama in s:
    i = s.index(baris) + len(baris)          # akhir baris pada salinan pertama
    j = s.index(baris, i) + len(baris)       # akhir baris pada salinan lama
    assert judul_lama in s[i:j]
    s = s[:i] + s[j:]
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("salinan ganda 4.3.5 dibuang")
else:
    print("salinan ganda 4.3.5 tidak ditemukan")
