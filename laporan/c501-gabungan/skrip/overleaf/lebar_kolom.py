p = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\ovl\kerja\thesis\Isi_Laporan\BAB_01.tex"
s = open(p, encoding="utf-8").read()
a = r"0.3996\linewidth-2\tabcolsep-1.2pt\relax}|p{\dimexpr 0.1309\linewidth-2\tabcolsep-1.2pt\relax}|p{\dimexpr 0.4695"
b = r"0.3600\linewidth-2\tabcolsep-1.2pt\relax}|p{\dimexpr 0.1700\linewidth-2\tabcolsep-1.2pt\relax}|p{\dimexpr 0.4700"
assert s.count(a) == 1, s.count(a)
open(p, "w", encoding="utf-8", newline="\n").write(s.replace(a, b))
print("ok")
