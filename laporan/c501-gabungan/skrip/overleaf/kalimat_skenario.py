import os, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
p = os.path.join(D, "Isi_Laporan/BAB_01.tex")
s = open(p, encoding="utf-8").read()
lama = "memperlihatkan kurva yang menandai skenario 2 bulan, 6 bulan, dan 1 tahun."
baru = "kurtailmen 2, 6, dan 12 bulan per tahun beserta waktu balik modalnya."
baru = ("\\textcolor{red}{" + baru + "}") if MERAH else baru
assert s.count(lama) == 1
s = s.replace(lama, "memperlihatkan kurva yang menandai skenario " + baru)
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok")
