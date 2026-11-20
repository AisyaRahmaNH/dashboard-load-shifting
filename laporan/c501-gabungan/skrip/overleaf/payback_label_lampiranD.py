"""(1) Nama yang jelas untuk Tabel 1.12 dan Gambar 1.7 (payback vs jumlah bulan kurtailmen per tahun).
(2) Lampiran D dipangkas: Beranda mode gelap dan Beranda ponsel dihapus; galat masuk, log kejadian + CSV,
    dan konsol EMQX tetap.
Pemakaian: python payback_label_lampiranD.py <folder thesis> [merah]
"""
import os, re, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
TAG = "\\textcolor{red}{"


def w(t):
    f = (lambda m: TAG + m.group(1) + "}") if MERAH else (lambda m: m.group(1))
    return re.sub(r"\[\[(.*?)\]\]", f, t, flags=re.S)


def olah(rel, daftar):
    p = os.path.join(D, rel)
    s = open(p, encoding="utf-8").read()
    if MERAH:   # sel yang sudah merah dari revisi sebelumnya
        s = s.replace(TAG + "176 bln}", "176 bln")
    for lama, baru, n in daftar:
        c = s.count(lama)
        if c != n:
            raise SystemExit("%s: ditemukan %d (harus %d): %s" % (rel, c, n, lama[:80]))
        s = s.replace(lama, w(baru))
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("ok", rel)


olah("Isi_Laporan/BAB_01.tex", [
    ("\\caption{Sensitivitas payback S5 terhadap angka kurtailmen (rata-rata per bulan)}",
     "\\caption{[[Sensitivitas waktu balik modal (\\textit{payback}) S5 terhadap jumlah bulan kurtailmen dalam setahun]]}", 1),
    ("\\textbf{Manfaat bersih (Rp/bln)} & \\textbf{Payback} \\\\ \\hline",
     "\\textbf{Manfaat bersih (Rp/bln)} & \\textbf{[[Waktu balik modal]]} \\\\ \\hline", 2),
    ("\\textbf{12 bulan/tahun (dasar)} &", "\\textbf{[[Kurtailmen 12 bulan/tahun (skenario dasar)]]} &", 1),
    ("& 176 bln \\\\", "& [[176 bulan]] \\\\", 1),
    ("& 101 bln \\\\", "& [[101 bulan]] \\\\", 1),
    ("& 45 bln \\\\", "& [[45 bulan]] \\\\", 1),
    ("& 29 bln \\\\", "& [[29 bulan]] \\\\", 1),
    ("& 47.609 & 21 bln \\\\", "& 47.609 & [[21 bulan]] \\\\", 1),
    ("\\caption{\\textit{Payback} S5 terhadap perkiraan lama kurtailmen dalam setahun (basis Juli 2026)}",
     "\\caption{[[Waktu balik modal (\\textit{payback}) S5 terhadap jumlah bulan kurtailmen dalam setahun]] (basis Juli 2026)}", 1),
])

p = os.path.join(D, "Isi_Laporan/LAMPIRAN.tex")
s = open(p, encoding="utf-8").read()
lama = "lampiran ini hanya memuat bukti pendukung Tabel~\\ref{tab:a-5-1} (galat masuk, mode gelap, tampilan ponsel, log kejadian) dan bukti koneksi ESP32 ke broker EMQX."
assert s.count(lama) == 1
s = s.replace(lama, w("lampiran ini hanya memuat bukti pendukung Tabel~\\ref{tab:a-5-1} ([[galat masuk serta log kejadian dan unduhan CSV]]) dan bukti koneksi ESP32 ke broker EMQX."))
for gambar in ("a_17.png", "a_19.png"):
    i = s.index(gambar)
    a = s.rfind("\\begin{figure}", 0, i)
    b = s.index("\\end{figure}", i) + len("\\end{figure}")
    if b < len(s) and s[b] == "\n":
        b += 1
    s = s[:a] + ("% [DIHAPUS] gambar " + gambar + "\n" if MERAH else "") + s[b:]
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok LAMPIRAN D")
