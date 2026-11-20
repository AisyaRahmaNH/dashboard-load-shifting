"""Pindahkan '&' yang terbungkus di awal \\textcolor{red}{& ...} ke luar: & \\textcolor{red}{...}."""
import os, sys

TAG = "\\textcolor{red}{"
for akar, _, fs in os.walk(sys.argv[1]):
    for f in fs:
        if f.endswith(".tex"):
            p = os.path.join(akar, f)
            s = open(p, encoding="utf-8").read()
            n = s.count(TAG + "& ")
            if n:
                s = s.replace(TAG + "& ", "& " + TAG)
                open(p, "w", encoding="utf-8", newline="\n").write(s)
                print(n, p)
