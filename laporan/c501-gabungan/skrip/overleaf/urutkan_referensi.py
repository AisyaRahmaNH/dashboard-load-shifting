"""Urutkan entri Referensi.tex menurut kutipan pertama di naskah (BAB_01..BAB_07, lalu LAMPIRAN),
supaya nomor [1], [2], ... muncul berurutan. Isi setiap entri dan semua file lain TIDAK diubah.
Entri yang tidak dikutip ditaruh paling akhir dengan urutan aslinya.
Pemakaian: python urutkan_referensi.py <folder thesis>
"""
import os, re, sys

D = sys.argv[1]
URUTAN = ["BAB_01", "BAB_02", "BAB_03", "BAB_04", "BAB_05", "BAB_06", "BAB_07", "LAMPIRAN"]

kutip = []
for f in URUTAN:
    s = open(os.path.join(D, "Isi_Laporan", f + ".tex"), encoding="utf-8").read()
    s = re.sub(r"(?<!\\)%.*", "", s)  # abaikan komentar
    for m in re.finditer(r"\\cite[pt]?\*?(?:\[[^\]]*\])?\{([^}]*)\}", s):
        for k in m.group(1).split(","):
            k = k.strip()
            if k and k not in kutip:
                kutip.append(k)

p = os.path.join(D, "Main", "Referensi.tex")
asli = open(p, encoding="utf-8").read()
entri = [e for e in re.split(r"\n[ \t]*\n", asli.strip()) if e.strip()]
peta = {}
for e in entri:
    m = re.match(r"\s*\\bibitem\{([^}]*)\}", e)
    assert m, "entri tanpa bibitem: " + e[:60]
    peta[m.group(1)] = e
assert len(peta) == len(entri), "ada kunci ganda"

hilang = [k for k in kutip if k not in peta]
tak_dikutip = [k for k in peta if k not in kutip]
baru = [peta[k] for k in kutip if k in peta] + [peta[k] for k in tak_dikutip]
assert sorted(baru) == sorted(entri)
open(p, "w", encoding="utf-8", newline="\n").write("\n\n".join(baru) + "\n")
print("entri:", len(baru), "| dikutip:", len(kutip) - len(hilang), "| tidak dikutip (di akhir):", tak_dikutip)
print("dikutip tetapi tidak ada entri:", hilang)
for i, k in enumerate([k for k in kutip if k in peta] + tak_dikutip, 1):
    print(i, k, end="; ")
print()
