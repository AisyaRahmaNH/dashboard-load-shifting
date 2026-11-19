"""Selesaikan konflik merge Bab 1: ambil teks tim (Overleaf), lalu perbarui angka C0 = Rp1.369.740."""
p = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\ovl\kerja\thesis\Isi_Laporan\BAB_01.tex"
t = open(p + ".merged", encoding="utf-8").read().split("\n")

out, k, i = [], 0, 0
blok = []
while i < len(t):
    if t[i].startswith("<<<<<<<"):
        k += 1
        o = []
        i += 1
        while not t[i].startswith("|||||||"):
            o.append(t[i])
            i += 1
        while not t[i].startswith(">>>>>>>"):
            i += 1
        out.extend(o)          # versi tim
        blok.append(k)
    else:
        out.append(t[i])
    i += 1
s = "\n".join(out)
assert k == 17, k


def ganti(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100])
    s = s.replace(a, b)


# K10
ganti(r"kumulatif nilai kini menjadi positif pada tahun ke-2: NPV\textsubscript{8} = Rp2.959.582, IRR 57,4 \%, dan rasio B/C = (NPV + C\textsubscript{0}) $\div$ C\textsubscript{0} = 3,82.",
      r"kumulatif nilai kini menjadi positif pada tahun ke-3: NPV\textsubscript{8} = Rp2.639.842, IRR 43,0 \%, dan rasio B/C = (NPV + C\textsubscript{0}) $\div$ C\textsubscript{0} = 2,93.")
# K11
ganti(r"Payback hanya di bawah umur modul (8 tahun) bila kurtailmen tahunan $\geq$ $\pm$115 kWh, sehingga",
      r"Payback hanya di bawah umur modul (8 tahun) bila kurtailmen tahunan $\geq$ $\pm$144 kWh, setara $\pm$4,0 bulan seperti Juli, sehingga")
# K12
ganti(r"Pola Juli hanya 3 bulan per tahun, Metode B & 109 & 106,1 & 121.605 & 8,6 th", r"Pola Juli hanya 3 bulan per tahun, Metode B & 109 & 106,1 & 121.605 & 11,3 th")
ganti(r"Pola Juli 6 bulan per tahun (musim kemarau), Metode B & 217 & 212,1 & 274.848 & 3,8 th", r"Pola Juli 6 bulan per tahun (musim kemarau), Metode B & 217 & 212,1 & 274.848 & 5,0 th")
ganti(r"Juli 2026 $\times$ 12, Metode A (pembanding) & 342 & 334,7 & 451.871 & 2,3 th", r"Juli 2026 $\times$ 12, Metode A (pembanding) & 342 & 334,7 & 451.871 & 3,0 th")
ganti(r"\textbf{Juli 2026 $\times$ 12, Metode B (dasar)} & 434 & 424,5 & 581.592 & 1,8 th", r"\textbf{Juli 2026 $\times$ 12, Metode B (dasar)} & 434 & 424,5 & 581.592 & 2,4 th")
# K13
ganti(r"manfaat bersih minimum adalah 1.050.000 $\div$ 8 = Rp131.250/tahun, setara kurtailmen $\pm$115 kWh/tahun, atau sekitar 3,2 bulan dengan kurtailmen seperti Juli. Agar memenuhi kriteria ekonomi C-251 (payback $\leq$ 2 tahun), kurtailmen harus $\pm$394 kWh/tahun, setara hampir 11 bulan seperti Juli. Basis Juli $\times$ 12 (434 kWh/tahun) memenuhi kriteria C-251, tetapi hanya bila hampir setiap bulan menyerupai Juli.",
      r"manfaat bersih minimum adalah 1.369.740 $\div$ 8 = Rp171.218/tahun, setara kurtailmen $\pm$144 kWh/tahun, atau sekitar 4,0 bulan dengan kurtailmen seperti Juli. Agar memenuhi kriteria ekonomi C-251 (payback $\leq$ 2 tahun), kurtailmen harus $\pm$507 kWh/tahun, setara $\pm$14 bulan seperti Juli. Karena angka itu melebihi 12 bulan, basis Juli $\times$ 12 (434 kWh/tahun) belum memenuhi kriteria C-251 walaupun setiap bulan menyerupai Juli.")
# S2: produksi basis Juli x 12 = 659,27 x 12 = 7.911 kWh/tahun
ganti(r"Produksi hilang = 7.775 $\times$ 3/9 = 2.637 kWh/tahun", r"Produksi hilang = 7.911 $\times$ 3/9 = 2.637 kWh/tahun")
open(p, "w", encoding="utf-8").write(s)
print("ok", k)
