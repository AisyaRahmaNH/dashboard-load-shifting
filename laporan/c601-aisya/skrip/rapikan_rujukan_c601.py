"""Ubah nomor rujukan C-501 yang ditulis manual pada bab C-601 (BAB_02..BAB_06):
- bagian yang ikut ke C-601 -> \\ref{label} (nomornya mengikuti C-601)
- bagian yang tidak ikut      -> "Subbab X dokumen C-501"
Rujukan ke C-251 tidak diubah. Juga membuang dua kalimat sensitif.
Pemakaian: python rapikan_rujukan_c601.py <main.aux C-501> <folder C-601>
"""
import os, re, sys

AUX, OUT = sys.argv[1:3]
B = "\\"
aux = open(AUX, encoding="utf-8", errors="replace").read()
peta = {}
for m in re.finditer(r"\\newlabel\{((sec|tab|fig|eq):[^}]*)\}\{\{([^}]*)\}", aux):
    peta.setdefault((m.group(2), m.group(3)), m.group(1))
JENIS = {"Subbab": "sec", "Tabel": "tab", "Gambar": "fig"}
IL = os.path.join(OUT, "thesis", "Isi_Laporan")
semua = "".join(open(os.path.join(IL, f), encoding="utf-8").read() for f in os.listdir(IL))
label_c601 = set(re.findall(r"\\label\{([^}]*)\}", semua))
log = []


def proses(s):
    def rep(m):
        kata, no = m.group(1), m.group(2).rstrip(".")
        sisa = m.group(2)[len(no):]
        sebelum = s[max(0, m.start() - 8):m.start()]
        sesudah = s[m.end():m.end() + 16]
        if "C-251" in sebelum or re.match(r"\s*(dokumen )?C-(?:251|501)", sesudah) or re.match(r"\s*--", sesudah):
            return m.group(0)
        lab = peta.get((JENIS[kata], no))
        if lab and lab in label_c601:
            log.append("%s %s -> ref %s" % (kata, no, lab))
            return "%s~%sref{%s}%s" % (kata, B, lab, sisa)
        log.append("%s %s -> C-501" % (kata, no))
        return "%s %s dokumen C-501%s" % (kata, no, sisa)
    s = re.sub(r"\b(Subbab|Tabel|Gambar) (\d+(?:\.\d+)+\.?)", rep, s)
    s = re.sub(r"\bLampiran ([A-F])\b(?!-)(?! dokumen)", r"Lampiran \1 dokumen C-501", s)
    return s


for f in ["BAB_02.tex", "BAB_03.tex", "BAB_04.tex", "BAB_05.tex", "BAB_06.tex"]:
    p = os.path.join(IL, f)
    s = open(p, encoding="utf-8").read()
    s = proses(s)
    s = s.replace("agar tetap cukup pada bulan mendung, sehingga pada hari cerah surplus lebih sering terbuang",
                  "agar tetap cukup pada bulan dengan produksi PV rendah, sehingga pada hari dengan produksi tinggi surplus lebih sering terbuang")
    s = s.replace(" Data dari simulator diberi tanda palsu dan tidak ikut dihitung.", "")
    open(p, "w", encoding="utf-8", newline="\n").write(s)
print("\n".join(log))
