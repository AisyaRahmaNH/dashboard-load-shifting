"""Intisari C-601 = Intisari C-501 apa adanya + dua kalimat tambahan (kontribusi penulis, kesimpulan).
Pemakaian: python intisari_dari_c501.py <Intisari C-501> <keluaran>
"""
import sys

s = open(sys.argv[1], encoding="utf-8").read().strip()
s = s.replace("tersebut.Solusi", "tersebut. Solusi")  # spasi yang hilang
a = "ke \\textit{dashboard} web. "
assert s.count(a) == 1
s = s.replace(a, a + "Dalam proses ini penulis berperan sebagai manajer proyek, pengembang \\textit{dashboard} web, "
                     "serta penyusun analisis ekonomi dan RAB. ")
s += " Hasil ini menunjukkan bahwa surplus PV dapat dikenali dari kondisi baterai dan dialihkan ke beban prioritas secara otomatis."
open(sys.argv[2], "w", encoding="utf-8", newline="\n").write(s + "\n")
