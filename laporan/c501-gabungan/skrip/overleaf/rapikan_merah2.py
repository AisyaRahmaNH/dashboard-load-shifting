"""Pindahkan '&' yang terbungkus di ujung \\textcolor{red}{... &} ke luar: \\textcolor{red}{...} &."""
import os, sys

TAG = "\\textcolor{red}{"


def tutup(s, i):
    d = 0
    for k in range(i, len(s)):
        if s[k] == "{":
            d += 1
        elif s[k] == "}":
            d -= 1
            if d == 0:
                return k
    return -1


for akar, _, fs in os.walk(sys.argv[1]):
    for f in fs:
        if not f.endswith(".tex"):
            continue
        p = os.path.join(akar, f)
        s = open(p, encoding="utf-8").read()
        n, pos = 0, 0
        while True:
            i = s.find(TAG, pos)
            if i < 0:
                break
            a = i + len(TAG) - 1
            b = tutup(s, a)
            isi = s[a + 1:b]
            if isi.rstrip().endswith("&"):
                baru = TAG + isi.rstrip()[:-1].rstrip() + "} &"
                s = s[:i] + baru + s[b + 1:]
                n += 1
                pos = i + len(baru)
            else:
                pos = b + 1
        if n:
            open(p, "w", encoding="utf-8", newline="\n").write(s)
            print(n, p)
