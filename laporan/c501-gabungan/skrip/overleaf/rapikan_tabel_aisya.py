"""Rapikan perataan tabel di bagian Aisya.
  - baris judul abu-abu (\\rowcolor[gray]{0.82}, juga 0.93) rata tengah
  - kolom kata/kalimat rata kiri, kolom uang rata kanan, kolom angka (bukan uang) rata tengah
Pemakaian: python rapikan_tabel_aisya.py <folder thesis> [laporan|terapkan]
"""
import os, re, sys

D = sys.argv[1]
MODE = sys.argv[2] if len(sys.argv) > 2 else "laporan"
B = "\\"
WIL = [
    ("Isi_Laporan/BAB_01.tex", B + "section{Usulan Solusi Potensial", B + "subsection{Kelayakan Penyelesaian"),
    ("Isi_Laporan/BAB_02.tex", B + "label{sec:2.9.3}", B + "label{sec:2.9.5}"),
    ("Isi_Laporan/BAB_03.tex", B + "section{Metode Penyimpanan Data dan Dashboard}", B + "section{Penghapusan Peramalan"),
    ("Isi_Laporan/BAB_03.tex", "{Matriks Keputusan Platform", B + "subsection{Justifikasi"),
    ("Isi_Laporan/BAB_04.tex", None, None),
    ("Isi_Laporan/BAB_05.tex", B + "label{sec:5.1.9}", B + "section{Improvement}"),
    ("Isi_Laporan/LAMPIRAN.tex", None, None),
]
KOL = re.compile(r">\{\\(raggedright|raggedleft|centering)\\arraybackslash\}(p\{[^{}]*\})")
UANG_KEPALA = re.compile(r"Rp|harga|biaya|investasi|manfaat|nilai kini|arus kas|jumlah \(|total|anggaran|subtotal|nominal", re.I)


def bersih(t):
    t = re.sub(r"\\textcolor\{red\}\{", "{", t)
    t = re.sub(r"\\(textbf|textit|texttt|emph)\{", "{", t)
    t = re.sub(r"\\centering\\arraybackslash", "", t)
    t = t.replace("$", "").replace("{", "").replace("}", "")
    t = re.sub(r"\\[a-zA-Z]+", " ", t)
    return " ".join(t.split())


def pecah_sel(baris):
    sel, d, cur, i = [], 0, "", 0
    while i < len(baris):
        c = baris[i]
        if c == "\\" and i + 1 < len(baris) and baris[i + 1] in "&%{}_$#":
            cur += baris[i:i + 2]; i += 2; continue
        if c == "{":
            d += 1
        elif c == "}":
            d -= 1
        if c == "&" and d == 0:
            sel.append(cur); cur = ""
        else:
            cur += c
        i += 1
    sel.append(cur)
    return sel


def jenis_sel(t):
    t = bersih(t)
    if not t or t in ("-", "--", "---", "—"):
        return None
    if "Rp" in t:
        return "uang"
    if re.fullmatch(r"[-−]?\d{1,3}(\.\d{3})+(,\d+)?", t):
        return "ribuan"
    huruf = len(re.findall(r"[A-Za-z]", t))
    if re.search(r"\d", t) and len(t) <= 20 and huruf <= 6:
        return "angka"
    return "kata"


def klasifikasi(kepala, kolom_sel):
    hasil = []
    for k, sel in enumerate(kolom_sel):
        js = [j for j in (jenis_sel(s) for s in sel) if j]
        kep = bersih(kepala[k]) if k < len(kepala) else ""
        if not js:
            hasil.append("kata"); continue
        n = len(js)
        uang = sum(1 for j in js if j in ("uang", "ribuan"))
        angka = sum(1 for j in js if j in ("angka", "ribuan", "uang"))
        isi = [bersih(s) for s in sel if bersih(s)]
        if k == 0 and isi and all(re.fullmatch(r"[\d\-–]{1,8}", x) for x in isi):
            hasil.append("angka")          # kolom nomor (No, Skor, Bulan ke-)
        elif js.count("uang") >= 0.5 * n or (UANG_KEPALA.search(kep) and uang >= 0.6 * n):
            hasil.append("uang")
        elif angka >= 0.8 * n and k > 0:
            hasil.append("angka")
        else:
            hasil.append("kata")
    return hasil


RATA = {"kata": "raggedright", "uang": "raggedleft", "angka": "centering"}


def proses_tabel(t, laporan):
    m = re.match(r"\\begin\{longtable\}\{(.*?)\}\n", t)
    spec = m.group(1)
    cols = KOL.findall(spec)
    if not cols:
        return t, None
    cap = re.search(r"\\caption\{(.*?)\}\\label\{([^}]*)\}", t)
    label = cap.group(2) if cap else "?"
    # kepala dan isi
    i_head = t.find("\\endhead")
    kepala_baris = [l for l in t[:i_head].split("\n") if l.startswith("\\rowcolor[gray]{0.82}")]
    kepala = pecah_sel(kepala_baris[0].replace("\\rowcolor[gray]{0.82}", "").rsplit("\\\\", 1)[0]) if kepala_baris else []
    isi = t[i_head + len("\\endhead"):t.rfind("\\end{longtable}")]
    baris = [b.strip() for b in re.split(r"\\\\\*?\s*\\hline", isi)]
    kolom_sel = [[] for _ in cols]
    for b in baris:
        if not b or "\\multicolumn" in b or b.startswith("\\rowcolor"):
            continue
        sel = pecah_sel(b)
        if len(sel) != len(cols):
            continue
        for k, s in enumerate(sel):
            kolom_sel[k].append(s)
    jenis = klasifikasi(kepala, kolom_sel)
    laporan.append((label, [bersih(h)[:22] for h in kepala], jenis))
    # spesifikasi kolom baru
    it = iter(jenis)
    spec_baru = KOL.sub(lambda mm: ">{\\%s\\arraybackslash}%s" % (RATA[next(it)], mm.group(2)), spec)
    t = t.replace("\\begin{longtable}{" + spec + "}", "\\begin{longtable}{" + spec_baru + "}", 1)

    # baris judul abu-abu: tiap sel rata tengah
    def tengah(baris):
        awal = "\\rowcolor[gray]{0.82} "
        badan = baris[len(awal):]
        isi_b, akhir = badan.rsplit("\\\\", 1)
        sel = pecah_sel(isi_b)
        sel = [s if ("\\centering" in s or "\\multicolumn" in s) else " \\centering\\arraybackslash " + s.strip() + " " for s in sel]
        return awal + "&".join(sel).strip() + " \\\\" + akhir

    t = "\n".join(tengah(l) if l.startswith("\\rowcolor[gray]{0.82} ") and "\\\\" in l else l for l in t.split("\n"))
    t = re.sub(r"(\\rowcolor\[gray\]\{0\.93\} \\multicolumn\{\d+\}\{\|)l(\|\})", r"\1c\2", t)
    return t, label


laporan = []
for f, a, b in WIL:
    p = os.path.join(D, f)
    s = open(p, encoding="utf-8").read()
    i = s.find(a) if a else 0
    j = s.find(b, i) if b else len(s)
    if i < 0 or j < 0:
        print("wilayah tidak ditemukan:", f, a); continue
    w = s[i:j]
    out, pos = [], 0
    for m in re.finditer(r"\\begin\{longtable\}.*?\\end\{longtable\}", w, re.S):
        out.append(w[pos:m.start()])
        t, _ = proses_tabel(m.group(0), laporan)
        out.append(t)
        pos = m.end()
    out.append(w[pos:])
    if MODE == "terapkan":
        s = s[:i] + "".join(out) + s[j:]
        open(p, "w", encoding="utf-8", newline="\n").write(s)
for label, kep, jenis in laporan:
    print(label, "|", " ; ".join("%s=%s" % (h, j) for h, j in zip(kep, jenis)))
print("tabel:", len(laporan))
