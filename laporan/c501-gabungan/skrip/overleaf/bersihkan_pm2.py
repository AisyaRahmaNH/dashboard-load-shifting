"""Ganti $\\pm$ yang berarti 'kira-kira' menjadi 'sekitar' (kalimat) atau $\\approx$ (sel angka)
di Bab 4, Subbab 1.5 (Bab 1), dan Tabel 1.2 (22,5 jam eksak). Toleransi/rentang dua arah dibiarkan.
Pemakaian: python bersihkan_pm2.py <folder Isi_Laporan> [merah]
"""
import re, sys, os

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
R = (lambda t: "\\textcolor{red}{" + t + "}") if MERAH else (lambda t: t)

# konteks yang memang toleransi / rentang dua arah: jangan diubah
KEEP = [
    r"V \$\\pm\$ 5 \\%",            # 5 V ± 5 %, 3,3 V ± 5 %
    r"\$\\leq\$ \$\\pm\$2 \\%",      # galat <= ±2 %
    r"& \$\\pm\$0,5 \\% pada tegangan keluaran",  # akurasi PZEM
    r"paling besar \$\\pm\$0,1 \\%",
    r"atau \$\\pm\$0,014 V",
    r"rentang \$\\pm\$81,92",
    r"batas ukurnya \$\\pm\$54,6",
]
PM = "$\\pm$"
NUM_CELL = re.compile(r"[0-9.,\-]+(?:\s?(?:W|A|V|jam|menit|s))?(?=\s*(?:&|\}|\\\\))")


def ganti_baris(baris):
    lindung = {}
    for k, pola in enumerate(KEEP):
        for m in re.finditer(pola, baris):
            lindung[m.start() + m.group(0).index(PM)] = True
    out, i = [], 0
    while True:
        j = baris.find(PM, i)
        if j < 0:
            out.append(baris[i:]); break
        out.append(baris[i:j])
        if j in lindung:
            out.append(PM)
        else:
            sebelum = baris[:j].rstrip()
            sesudah = baris[j + len(PM):]
            awal_sel = sebelum.endswith("&") or sebelum.endswith("\\textbf{")
            if awal_sel and NUM_CELL.match(sesudah):
                out.append(R("$\\approx$"))
            else:
                out.append(R("sekitar") + " ")
        i = j + len(PM)
    return "".join(out)


def proses(nama, mulai=None, akhir=None):
    p = os.path.join(D, nama)
    L = open(p, encoding="utf-8").read().split("\n")
    a = 0 if mulai is None else next(k for k, s in enumerate(L) if mulai in s)
    b = len(L) if akhir is None else next(k for k, s in enumerate(L) if akhir in s)
    n = 0
    for k in range(a, b):
        s = L[k]
        if PM in s:
            L[k] = ganti_baris(s)
        # tanda ± literal (Unicode) di prosa
        if "±" in L[k]:
            L[k] = L[k].replace("±", R("sekitar") + " ")
        # dalam persamaan: (\pm 19{,}1\ \text{tahun})
        if "(\\pm " in L[k]:
            L[k] = L[k].replace("(\\pm ", "(\\approx ")
        n += L[k] != s
    open(p, "w", encoding="utf-8", newline="\n").write("\n".join(L))
    print(nama, n, "baris")


proses("BAB_04.tex")
proses("BAB_01.tex", "label{sec:1.5}", "label{sec:1.6}")
# Tabel 1.2: 270 sampel x 5 menit = 22,5 jam (eksak, bukan perkiraan)
p = os.path.join(D, "BAB_01.tex")
s = open(p, encoding="utf-8").read()
s2 = s.replace("Lama baterai penuh & $\\pm$22,5 jam", "Lama baterai penuh & " + R("22,5 jam"))
open(p, "w", encoding="utf-8", newline="\n").write(s2)
print("Tabel 1.2:", s != s2)
