"""Bangun C-601 Aisya versi 2 dari naskah C-501 final (zip 19Nov (3)(5)) dan template C-601.
- Bab 1-6, Lampiran A-D, dan daftar pustaka C-501 dipakai apa adanya (hanya perbaikan kompilasi minimum,
  lihat perbaiki_kompilasi_c501.py) sehingga nomor bab, subbab, tabel, gambar, dan referensi sama dengan A02_C501.pdf.
- Teori tambahan yang belum ada di C-501 ditaruh di akhir Subbab 2.5 (2.5.4), akhir Subbab 2.9 (2.9.6-2.9.7),
  dan akhir Bab 2 (2.10-2.12) agar penomoran C-501 tidak bergeser.
- Bab 7 baru: Kontribusi dan Peran dalam Tim Capstone. Bab 7 C-501 (Kesimpulan dan Saran) menjadi Bab 8 dan
  ditambah kesimpulan serta saran terkait kontribusi individu.
- Lampiran E baru: tangkapan layar percakapan WhatsApp (tempat gambar).
- Referensi baru ditambahkan di akhir daftar, nomor referensi C-501 tidak berubah.
Pemakaian: python bangun_c601_v2.py <C-501 (folder berisi fig dan thesis)> <template C-601> <bahan> <keluaran>
"""
import os, re, shutil, sys

C501, TPL, BAHAN, OUT = sys.argv[1:5]
B = "\\"
if os.path.exists(OUT):
    shutil.rmtree(OUT)
shutil.copytree(TPL, OUT)
IL = os.path.join(OUT, "thesis", "Isi_Laporan")
MAIN = os.path.join(OUT, "thesis", "Main")
S_IL = os.path.join(C501, "thesis", "Isi_Laporan")
S_MAIN = os.path.join(C501, "thesis", "Main")


def baca(p):
    return open(p, encoding="utf-8").read()


def tulis(p, s):
    open(p, "w", encoding="utf-8", newline="\n").write(s)


def bahan(f):
    return baca(os.path.join(BAHAN, f))


# ---------- gambar ----------
for f in os.listdir(os.path.join(OUT, "fig")):
    if f not in ("Logo_UGM.eps", "Logo_UGM.pdf"):
        os.remove(os.path.join(OUT, "fig", f))
for f in os.listdir(os.path.join(C501, "fig")):
    if f != "Halaman_Pengesahan.pdf":
        shutil.copy(os.path.join(C501, "fig", f), os.path.join(OUT, "fig", f))
for f in ("b7_commit_mingguan.png", "b7_pembagian_hal1.png", "b7_pembagian_aisya.png", "Bukti_Bebas_Plagiasi.pdf"):
    shutil.copy(os.path.join(BAHAN, f), os.path.join(OUT, "fig", f))

# ---------- Bab 1-6 dan Lampiran C-501 ----------
for i in range(1, 7):
    shutil.copy(os.path.join(S_IL, "BAB_0%d.tex" % i), os.path.join(IL, "BAB_0%d.tex" % i))

# Bab 2: teori tambahan
p = os.path.join(IL, "BAB_02.tex")
s = baca(p)
penanda = B + "setcounter{section}{5}\n\n" + B + "section{Kendali Histeresis dan Pembatas Siklus}"
assert s.count(penanda) == 1
k = s.index(penanda)
s = s[:k] + bahan("b2_diverter.tex").strip("\n") + "\n\n" + s[k:]
s = s.rstrip("\n") + "\n" + bahan("b2_akhir.tex")
tulis(p, s)

# Rujukan "Bab 7" untuk saran dan kesimpulan kini menjadi Bab 8
for f, lama, baru in [
    ("BAB_01.tex", "tetap menjadi saran (Bab 7).", "tetap menjadi saran (Bab 8)."),
    ("BAB_01.tex", "dibahas sebagai saran pada Bab 7.", "dibahas sebagai saran pada Bab 8."),
    ("BAB_02.tex", "diajukan sebagai saran (Bab 7).", "diajukan sebagai saran (Bab 8)."),
    ("BAB_06.tex", "bahan Saran (Bab 7) untuk", "bahan Saran (Bab 8) untuk"),
]:
    q = os.path.join(IL, f)
    t = baca(q)
    assert t.count(lama) == 1, (f, lama)
    tulis(q, t.replace(lama, baru))

# Bab 7 baru dan Bab 8 (= Bab 7 C-501)
shutil.copy(os.path.join(BAHAN, "BAB_07.tex"), os.path.join(IL, "BAB_07.tex"))
s = baca(os.path.join(S_IL, "BAB_07.tex"))
s = s.replace("% BAB 7 -- digabung dari draf Zhafran, Ivan, Aisya, Heikmal",
              "% BAB 8 KESIMPULAN DAN SARAN (Bab 7 dokumen C-501, ditambah kesimpulan dan saran kontribusi individu)", 1)
tambah_kes = bahan("b8_kesimpulan.tex")
j = s.index(B + "setcounter{section}{1}")
s = s[:j] + tambah_kes + "\n" + s[j:]
j = s.rindex(B + "end{enumerate}")
s = s[:j] + bahan("b8_saran.tex") + s[j:]
tulis(os.path.join(IL, "BAB_08.tex"), s)

# Lampiran A-D C-501 + Lampiran E
lamp = baca(os.path.join(S_IL, "LAMPIRAN.tex"))
for lama, baru in [("& Bab 3, Bab 7 &", "& Bab 3, Bab 8 &"),
                   ("simulasi " + B + "textit{before--after}; Bab 7 " + B + B, "simulasi " + B + "textit{before--after}; Bab 8 " + B + B)]:
    assert lamp.count(lama) == 1, lama
    lamp = lamp.replace(lama, baru)
tulis(os.path.join(IL, "LAMPIRAN.tex"), lamp.rstrip("\n") + "\n\n" + bahan("lampiran_e.tex"))

# ---------- Main ----------
for f in ("Data_Capstone.tex", "DTETI_CP_C601.cls"):
    shutil.copy(os.path.join(BAHAN, f), os.path.join(MAIN, f))
shutil.copy(os.path.join(BAHAN, "Revisi_00.tex"), os.path.join(OUT, "thesis", "Catatan_Revisi", "Revisi_00.tex"))

# Intisari dan Ringkasan: C-501 + tambahan kontribusi individu
tulis(os.path.join(MAIN, "Intisari.tex"), baca(os.path.join(S_MAIN, "Intisari.tex")).rstrip("\n") + " " + bahan("intisari_tambah.tex").strip() + "\n")
tulis(os.path.join(MAIN, "Ringkasan_Eksekutif.tex"), baca(os.path.join(S_MAIN, "Ringkasan_Eksekutif.tex")).rstrip("\n") + "\n\n" + bahan("ringkasan_tambah.tex").strip() + "\n")

# Referensi: C-501 + entri baru di akhir
tulis(os.path.join(MAIN, "Referensi.tex"), baca(os.path.join(S_MAIN, "Referensi.tex")).rstrip("\n") + "\n\n" + bahan("referensi_tambah.tex").strip() + "\n")

# main.tex: preambul C-501 dengan kelas C-601 dan delapan bab
m = baca(os.path.join(S_MAIN, "main.tex"))
m = m.replace(B + "documentclass{DTETI_CP_C501}", B + "documentclass{DTETI_CP_C601}", 1)
m = m.replace(B + "input{HalamanAwal.tex}\n", "", 1)
m = re.sub(r"pdftitle=\{[^}]*\}", "pdftitle={Laporan C-601 Aisya Rahma Noor Haqiqoh}", m)
m = m.replace(B + "begin{document}",
              "% Kotak tempat gambar yang dimasukkan manual. Ganti baris " + B + "tempatgambar{...} dengan\n"
              "% " + B + "includegraphics[width=0.95" + B + "linewidth]{nama_file.png} (berkas diletakkan di folder fig).\n"
              + B + "newcommand{" + B + "tempatgambar}[2][5.5cm]{" + B + "fbox{" + B + "parbox[c][#1][c]{0.92" + B + "linewidth}{" + B + "centering" + B + "small\n"
              "  " + B + "textbf{[TEMPAT GAMBAR: masukkan manual]}" + B + B + "[6pt] #2}}}\n\n"
              "% Nomor subbab dua digit (2.10-2.12) di Daftar Isi\n" + B + "dottedcontents{section}[2.25cm]{}{.95cm}{0.3pc}\n\n"
              + B + "begin{document}", 1)
lama7 = ("% BAB 07\n" + B + "chapter{" + B + "uppercase{Kesimpulan dan Saran}}\n" + B + "label{chap:Kesimpulan_Saran}\n"
         + B + "input{../Isi_Laporan/BAB_07.tex}\n")
assert lama7 in m, "blok BAB 07 di main.tex C-501 tidak ditemukan"
m = m.replace(lama7,
              "% BAB 07 (baru di C-601)\n" + B + "chapter{" + B + "uppercase{Kontribusi dan Peran dalam Tim Capstone}}\n"
              + B + "label{chap:Kontribusi_Peran}\n" + B + "input{../Isi_Laporan/BAB_07.tex}\n\n"
              "% BAB 08 (Bab 7 C-501)\n" + B + "chapter{" + B + "uppercase{Kesimpulan dan Saran}}\n" + B + "label{chap:Kesimpulan_Saran}\n"
              + B + "input{../Isi_Laporan/BAB_08.tex}\n", 1)
tulis(os.path.join(MAIN, "main.tex"), m)
for f in os.listdir(MAIN):
    if f.startswith("HalamanAwal"):
        os.remove(os.path.join(MAIN, f))
print("selesai:", OUT)
