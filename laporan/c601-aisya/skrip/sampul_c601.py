"""Rapatkan jarak sampul DTETI_CP_C601.cls agar judul C-601 yang panjang muat satu halaman.
Pemakaian: python sampul_c601.py <DTETI_CP_C601.cls>
"""
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
B = "\\"
pasangan = [
    (B + "vskip 20mm%\n\t\t\n\t\t" + B + "includegraphics[width=85mm]{Logo_UGM.pdf}\n\t\t" + B + "vskip 15mm%",
     B + "vskip 12mm% C-601 Aisya: jarak dirapatkan agar judul panjang muat satu halaman\n\t\t\n\t\t"
     + B + "includegraphics[width=72mm]{Logo_UGM.pdf}\n\t\t" + B + "vskip 10mm%"),
    (B + "end{table}\n\t\t" + B + "vskip 25mm%", B + "end{table}\n\t\t" + B + "vskip 15mm%"),
]
for a, b in pasangan:
    assert s.count(a) == 1, a[:40]
    s = s.replace(a, b)
open(p, "w", encoding="utf-8", newline="").write(s)
print("ok")
