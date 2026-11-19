import glob
import re
import sys

T = sys.argv[1]
keys = {}
for f in glob.glob(T + "/Isi_Laporan/*.tex") + [T + "/Main/Intisari.tex", T + "/Main/Ringkasan_Eksekutif.tex"]:
    for m in re.finditer(r"\\cite\{([^}]*)\}", open(f, encoding="utf-8").read()):
        for k in m.group(1).split(","):
            keys.setdefault(k.strip(), set()).add(f.replace("\\", "/").split("/")[-1])
bib = re.findall(r"\\bibitem\{([^}]*)\}", open(T + "/Main/Referensi.tex", encoding="utf-8").read())
miss = {k: sorted(v) for k, v in keys.items() if k not in bib}
print("dirujuk", len(keys), "bibitem", len(bib), "hilang", len(miss))
for k, v in sorted(miss.items()):
    print("  ", k, v)
print("bibitem tak dirujuk:", sorted(set(bib) - set(keys)))
