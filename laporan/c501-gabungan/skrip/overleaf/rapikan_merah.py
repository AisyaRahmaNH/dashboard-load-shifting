"""Pecah \\textcolor{red}{...} yang melintasi pemisah sel tabel (&) atau akhir baris (\\\\ \\hline)."""
import os, re, sys

TAG = "\\textcolor{red}{"


def cari_tutup(s, i):
    d = 0
    for k in range(i, len(s)):
        if s[k] == "{":
            d += 1
        elif s[k] == "}":
            d -= 1
            if d == 0:
                return k
    return -1


def perbaiki(s):
    out, pos, n = [], 0, 0
    while True:
        i = s.find(TAG, pos)
        if i < 0:
            out.append(s[pos:]); break
        a = i + len(TAG) - 1
        b = cari_tutup(s, a)
        isi = s[a + 1:b]
        if " & " in isi or "\\\\ \\hline" in isi:
            akhir = ""
            if isi.rstrip().endswith("\\\\ \\hline"):
                isi = isi.rstrip()[:-len("\\\\ \\hline")].rstrip()
                akhir = " \\\\ \\hline"
            sel = isi.split(" & ")
            out.append(s[pos:i] + " & ".join(TAG + c + "}" if c.strip() else c for c in sel) + akhir)
            n += 1
        else:
            out.append(s[pos:b + 1])
        pos = b + 1
    return "".join(out), n


for akar, _, fs in os.walk(sys.argv[1]):
    for f in fs:
        if f.endswith(".tex"):
            p = os.path.join(akar, f)
            s = open(p, encoding="utf-8").read()
            t, n = perbaiki(s)
            if n:
                open(p, "w", encoding="utf-8", newline="\n").write(t)
                print(n, p)
