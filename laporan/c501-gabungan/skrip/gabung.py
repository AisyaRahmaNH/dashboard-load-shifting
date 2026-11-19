"""Gabungkan draf C-501 Zhafran, Ivan, Aisya, Heikmal (.docx) menjadi proyek LaTeX template DTETI.

Pakai: python gabung.py   (membaca src/{z,i,a,h}.docx, menulis out/)
"""
import os
import re
import shutil
import sys
from collections import OrderedDict, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baca_docx import baca, teks  # noqa: E402
from latexify import runs_ke_latex, teks_ke_latex, esc, TIDAK_DIKENAL  # noqa: E402
from ref_gabung import REF_GABUNG, REF_BUANG, REF_TEKS, LAMPIRAN_D  # noqa: E402

AKAR = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(AKAR, "out")
NAMA = {"z": "Zhafran", "i": "Ivan", "a": "Aisya", "h": "Heikmal"}
LOG = []

# Pemilik subbab menurut "Pembagian Penulisan Laporan C501" (urutan = urutan penggabungan bila lebih dari satu)
PEMILIK = [
    ("1", "z"), ("1.1", "z"), ("1.1.1", "i"), ("1.1.2", "z"), ("1.1.3", "i"), ("1.2", "h"), ("1.3", "h"), ("1.4", "h"),
    ("1.5", "a"), ("1.5.6", "h"), ("1.5.7", "h"), ("1.6", "z"), ("1.7", "z"),
    ("2", "i"), ("2.6", "z"), ("2.8.1", "z"), ("2.9", "z"), ("2.9.3", "a"), ("2.9.4", "a"),
    ("3", "z"), ("3.2", "i"), ("3.4", "a"), ("3.5", "h"),
    ("4", "a"), ("4.1", "h"), ("4.2", "h"), ("4.3", "h"), ("4.3.1", "h"), ("4.3.2", "i"), ("4.3.2.3", "h"), ("4.3.2.6", "iz"),
    ("4.3.3", "z"), ("4.3.4", "z"), ("4.3.5", "a"), ("4.4", "a"),
    ("5", "i"), ("5.1.5", "z"), ("5.1.6", "z"), ("5.1.7", "z"), ("5.1.8", "z"), ("5.1.9", "z"), ("5.1.10", "a"), ("5.1.11", "z"),
    ("5.2.4", "z"), ("5.2.5", "z"), ("5.2.6", "a"),
    ("6", "h"), ("7", "z"),
]


def pemilik(nomor):
    best, n = "", -1
    for k, v in PEMILIK:
        if (nomor == k or nomor.startswith(k + ".")) and len(k) > n:
            best, n = v, len(k)
    return best


JUDUL_BAB = {1: "Pengantar", 2: "Dasar Teori Pendukung", 3: "Analisis Studi Pustaka Kunci dan Pemilihan Metode",
             4: "Detail Implementasi", 5: "Pengujian dan Pembahasan",
             6: "Analisis Mengenai Pengaruh Solusi \\textit{Engineering Design}", 7: "Kesimpulan dan Saran"}
LABEL_BAB = {1: "chap:Pengantar", 2: "chap:Dasar_Teori_Pendukung", 3: "chap:Analisis_Studi_Pustaka_Kunci_Pemilihan_Metode",
             4: "chap:Detail_Implementasi", 5: "chap:Pengujian_Improvement_dan_Pembahasan", 6: "chap:Impact_Engineering",
             7: "chap:Kesimpulan_Saran"}

RE_NOMOR = re.compile(r"^\s*(\d+(?:\.\d+)+)\.?\s+(.+)$")
RE_RENTANG = re.compile(r"^\s*\d+(?:\.\d+)*\s*[\u2013\-]\s*\d+(?:\.\d+)*")
RE_BAB = re.compile(r"^\s*BAB\s+(\d+)\b", re.I)
RE_CAP_G = re.compile(r"^\s*Gambar\s+([A-Z0-9]+\.\d+)\.?\s*")
RE_CAP_T = re.compile(r"^\s*Tabel\s+([A-Z0-9]+\.\d+)\.?\s*")
RE_PERS = re.compile(r"\(\s*([0-9A-Z]+\.\d+)\s*\)\s*,?\s*$")


def heading_level(b):
    st = (b.get("style") or "").lower().replace(" ", "")
    m = re.match(r"heading(\d)", st)
    return int(m.group(1)) if m else (0 if st != "title" else -1)


def is_catatan_tabel(b):
    """Tabel 1x1 = kotak keterangan/catatan antaranggota -> dibuang."""
    if b["t"] != "tbl" or len(b["rows"]) != 1 or len(b["rows"][0]["cells"]) != 1:
        return False
    t = teks(b).strip().upper()
    return t.startswith(("KETERANGAN", "BAGIAN ANGGOTA", "CATATAN", "PERUBAHAN", "TEMUAN", "YANG MASIH", "SISA PEKERJAAN",
                         "PIC ", "PERHATIAN"))


def is_kotak_kode(b):
    """Tabel 1x1 yang bukan catatan = kotak kode/pseudocode/contoh payload."""
    return b["t"] == "tbl" and len(b["rows"]) == 1 and len(b["rows"][0]["cells"]) == 1 and not is_catatan_tabel(b)


def kode_latex(b):
    baris = []
    for x in b["rows"][0]["cells"][0]["blocks"]:
        if x["t"] == "p":
            baris += teks(x).split("\n")
    while baris and not baris[-1].strip():
        baris.pop()
    out = []
    for l in baris:
        l = l.replace("\t", "    ")
        lead = len(l) - len(l.lstrip(" "))
        out.append("\\hspace*{" + f"{lead * 0.5:.1f}" + "em}" + esc(l.lstrip(" ")) if lead else esc(l))
    # kotak kode yang bisa terpotong antarhalaman (garis atas-bawah, huruf mesin ketik)
    return ("\\par\\medskip\\noindent\\rule{\\linewidth}{0.4pt}\\par\\nopagebreak\n{\\setlength{\\parindent}{0pt}\\ttfamily\\footnotesize\\raggedright\n"
            + "\n".join((x if x else "~") + "\\par" for x in out) + "\n}\\nopagebreak\\noindent\\rule{\\linewidth}{0.4pt}\\par\\medskip")


def tabel_catatan_bagian_lain(b):
    """Tabel berisi kotak 'BAGIAN ANGGOTA LAIN' / 'KETERANGAN' yang 2 baris atau lebih tetapi 1 kolom."""
    if b["t"] != "tbl" or not b["rows"]:
        return False
    if all(len(r["cells"]) == 1 for r in b["rows"]):
        t = teks(b).strip().upper()
        return t.startswith(("KETERANGAN", "BAGIAN ANGGOTA", "CATATAN", "PERUBAHAN", "TEMUAN", "YANG MASIH", "SISA PEKERJAAN"))
    return False


# ----------------------------------------------------------------------------------------------------------
# 1. Pecah tiap dokumen menjadi segmen
# ----------------------------------------------------------------------------------------------------------
class Segmen:
    def __init__(self, doc, kind, nomor, judul, blocks):
        self.doc, self.kind, self.nomor, self.judul, self.blocks = doc, kind, nomor, judul, blocks

    def isi_teks(self):
        t = []
        for b in self.blocks:
            if b["t"] == "tbl" and (is_catatan_tabel(b) or tabel_catatan_bagian_lain(b)):
                continue
            if b["t"] == "img":
                t.append("X" * 400)
            else:
                t.append(teks(b))
        return "".join(t).strip()

    def substansial(self):
        t = self.isi_teks()
        t2 = re.sub(r"\[[^\]]{0,80}\]", "", t)
        t2 = re.sub(r"(?i)\bditulis\s+\w+\.?", "", t2)
        return len(t2.strip()) > 80


def pecah(doc):
    d = baca(os.path.join(AKAR, "src", doc + ".docx"))
    blocks = d["blocks"]
    segs = []
    cur = None
    bab = None
    fase = "awal"   # awal -> isi
    for b in blocks:
        lv = heading_level(b) if b["t"] == "p" else 0
        tx = teks(b).strip() if b["t"] == "p" else ""
        if b["t"] == "p" and lv >= 1 and tx:
            mb = RE_BAB.match(tx)
            mn = RE_NOMOR.match(tx)
            if lv == 1:
                fase = "isi"
                if mb:
                    bab = int(mb.group(1))
                    cur = Segmen(doc, "bab", str(bab), tx, [])
                else:
                    up = tx.upper()
                    kind = ("intisari" if up.startswith("INTISARI") else "ringkasan" if up.startswith("RINGKASAN") else
                            "revisi" if up.startswith("CATATAN REVISI") else "pengesahan" if "PENGESAHAN" in up else
                            "referensi" if up.startswith("REFERENSI") else "lampiran" if up.startswith("LAMPIRAN") else "lain")
                    bab = None
                    cur = Segmen(doc, kind, up, tx, [])
                segs.append(cur)
                continue
            if fase == "awal":
                continue
            if RE_RENTANG.match(tx):
                cur = Segmen(doc, "placeholder", tx, tx, [])
                segs.append(cur)
                continue
            if mn and bab is not None and mn.group(1).split(".")[0] == str(bab):
                cur = Segmen(doc, "sub", mn.group(1), mn.group(2).strip(), [])
                segs.append(cur)
                continue
            if cur is not None and cur.kind == "lampiran" and lv == 2:
                cur = Segmen(doc, "lampiran", tx.upper(), tx, [])
                segs.append(cur)
                continue
            # judul tak bernomor: tetap di dalam segmen sekarang sebagai sub-judul
            if cur is not None:
                cur.blocks.append({"t": "subjudul", "teks": tx, "runs": b["runs"]})
            continue
        if fase == "awal" or cur is None:
            continue
        cur.blocks.append(b)
    return segs, d


# ----------------------------------------------------------------------------------------------------------
# 2. Konversi blok -> LaTeX (per dokumen, dengan peta label gambar/tabel/persamaan/sitasi)
# ----------------------------------------------------------------------------------------------------------
class Konteks:
    def __init__(self, doc, d):
        self.doc, self.d = doc, d
        self.numfmt = d["numfmt"]
        self.zip = d["zip"]
        self.label = {}       # ("fig"|"tab"|"eq", "4.1") -> label
        self.refkunci = {}    # "Z29" -> kunci bib
        self.gambar_ke = 0


def label_aman(s):
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")


def ganti_rujukan(latex, kx):
    """'Gambar 4.1' -> 'Gambar~\\ref{fig:z-4-1}' bila nomor itu ada di dokumen yang sama dan bukan rujukan ke C-251."""
    def rep(m):
        jenis, sisa = m.group(1), m.group(0)[len(m.group(1)):]
        kode = "fig" if jenis.lower().startswith("gambar") else "tab"
        nomor_list = re.findall(r"[A-Z0-9]+\.\d+", sisa)
        after = latex[m.end():m.end() + 12]
        if re.match(r"\s*(pada\s+)?(dokumen\s+)?C-?251", after) or any((kode, n) not in kx.label for n in nomor_list):
            return m.group(0)
        out = jenis
        last = 0
        res = ""
        for mm in re.finditer(r"[A-Z0-9]+\.\d+", sisa):
            res += sisa[last:mm.start()] + "\\ref{" + kx.label[(kode, mm.group(0))] + "}"
            last = mm.end()
        res += sisa[last:]
        return out + res.replace(" \\ref", "~\\ref", 1) if res.startswith(" ") else out + res
    latex = re.sub(r"\b(Gambar|Tabel|gambar|tabel)\s+[A-Z0-9]+\.\d+(?:\s*(?:,|dan|--|-|hingga|sampai)\s*[A-Z0-9]+\.\d+)*", rep, latex)

    def rep_eq(m):
        n = m.group(2)
        if ("eq", n) in kx.label:
            return m.group(1) + "(\\ref{" + kx.label[("eq", n)] + "})"
        return m.group(0)
    latex = re.sub(r"((?:Persamaan|persamaan|Pers\.)\s*~?)\(([0-9A-Z]+\.\d+)\)", rep_eq, latex)
    return latex


def ganti_sitasi(latex, kx):
    if not kx.refkunci:
        return latex

    def kunci(k):
        return kx.refkunci.get(k)

    def rentang(m):
        a, b = m.group(1), m.group(2)
        pa, na = re.match(r"([A-Z]*)(\d+)$", a).groups()
        pb, nb = re.match(r"([A-Z]*)(\d+)$", b).groups()
        if pa != pb or int(nb) < int(na) or int(nb) - int(na) > 30:
            return m.group(0)
        ks = [kunci(f"{pa}{n}") for n in range(int(na), int(nb) + 1)]
        if not all(ks):
            return m.group(0)
        return "\\cite{" + ",".join(ks) + "}"
    latex = re.sub(r"\[([A-Z]*\d+)\]\s*--\s*\[([A-Z]*\d+)\]", rentang, latex)

    def satu(m):
        isi = m.group(1)
        bag = [x.strip() for x in re.split(r"\s*,\s*", isi)]
        ks = []
        for x in bag:
            mm = re.match(r"^([A-Z]*\d+)\s*--\s*([A-Z]*\d+)$", x)
            if mm:
                r = rentang(type("M", (), {"group": lambda s, i: (None, mm.group(1), mm.group(2))[i]})())
                if r.startswith("\\cite{"):
                    ks.append(r[6:-1])
                    continue
                return m.group(0)
            k = kunci(x)
            if not k:
                return m.group(0)
            ks.append(k)
        return "\\cite{" + ",".join(ks) + "}"
    latex = re.sub(r"\[((?:[A-Z]*\d+)(?:\s*(?:,|--)\s*[A-Z]*\d+)*)\]", satu, latex)
    latex = re.sub(r"\\cite\{([^}]*)\}(?:,?\s*\\cite\{([^}]*)\})+",
                   lambda m: "\\cite{" + ",".join(re.findall(r"\\cite\{([^}]*)\}", m.group(0))) + "}", latex)
    return latex


def p_latex(b, kx):
    s = runs_ke_latex(b["runs"]).strip()
    s = re.sub(r"(\\newline\s*)+$", "", s)
    return s


def selesaikan(s, kx):
    return ganti_sitasi(ganti_rujukan(s, kx), kx)


def lebar_kolom(grid, n):
    if not grid or len(grid) != n or sum(grid) == 0:
        grid = [1] * n
    tot = float(sum(grid))
    return [g / tot for g in grid]


def sel_latex(cell, kx):
    parts = []
    for x in cell["blocks"]:
        if x["t"] == "p":
            s = p_latex(x, kx)
            if not s:
                continue
            if x.get("num") or (x.get("style") or "").lower().startswith("list"):
                s = "\\textbullet~" + s
            parts.append(s)
        elif x["t"] == "img":
            f = simpan_gambar(x, kx)
            if f:
                parts.append("\\includegraphics[width=\\linewidth]{" + f + "}")
        elif x["t"] == "tbl":
            parts.append(esc(teks(x)))
    return selesaikan(" \\newline ".join(parts), kx)


def tabel_latex(b, kx, caption=None, label=None):
    rows = [r for r in b["rows"] if r["cells"]]
    if not rows:
        return ""
    ncol = max(len(b["grid"]), max(sum(c["span"] for c in r["cells"]) for r in rows))
    w = lebar_kolom(b["grid"], ncol)
    font = "\\footnotesize" if ncol >= 6 else "\\small"
    spec = "|" + "|".join(f"p{{\\dimexpr {wi:.4f}\\linewidth-2\\tabcolsep-1.2pt\\relax}}" for wi in w) + "|"
    out = ["\\begingroup" + font + "\\renewcommand{\\arraystretch}{1.2}", "\\begin{longtable}{" + spec + "}"]
    if caption is not None:
        out.append("\\caption{" + caption + "}" + (f"\\label{{{label}}}" if label else "") + "\\\\")
    nhead = 1 if len(rows) > 1 else 0

    def baris(r, header):
        cells, col = [], 0
        for c in r["cells"]:
            span = c["span"]
            isi = "" if c["vmerge"] == "cont" else sel_latex(c, kx)
            if header and isi and not (isi.startswith("\\textbf{") and isi.endswith("}") and isi.count("\\textbf{") == 1):
                isi = "\\textbf{" + isi + "}"
            if span > 1:
                wi = sum(w[col:col + span])
                cells.append(f"\\multicolumn{{{span}}}{{{'|' if col == 0 else ''}p{{\\dimexpr {wi:.4f}\\linewidth-2\\tabcolsep-1.2pt\\relax}}|}}{{{isi}}}")
            else:
                cells.append(isi)
            col += span
        while col < ncol:
            cells.append("")
            col += 1
        return " & ".join(cells) + " \\\\ \\hline"
    out.append("\\hline")
    if nhead:
        hb = baris(rows[0], True)
        out.append("\\rowcolor[gray]{0.92} " + hb)
        out.append("\\endfirsthead")
        out.append("\\hline")
        out.append("\\rowcolor[gray]{0.92} " + hb)
        out.append("\\endhead")
    for r in rows[nhead:]:
        out.append(baris(r, False))
    out.append("\\end{longtable}")
    out.append("\\endgroup")
    return "\n".join(out)


def simpan_gambar(img, kx):
    src = img.get("file")
    if not src:
        return None
    try:
        data = kx.zip.read(src)
    except KeyError:
        LOG.append(f"[{kx.doc}] gambar tidak ditemukan: {src}")
        return None
    ext = os.path.splitext(src)[1].lower()
    if ext in (".emf", ".wmf"):
        LOG.append(f"[{kx.doc}] format {ext} tidak didukung: {src}")
        return None
    kx.gambar_ke += 1
    nama = f"{kx.doc}_{kx.gambar_ke:02d}{'.jpg' if ext == '.jpeg' else ext}"
    os.makedirs(os.path.join(OUT, "fig"), exist_ok=True)
    with open(os.path.join(OUT, "fig", nama), "wb") as f:
        f.write(data)
    return nama


def lebar_gambar(img):
    cm = img.get("cx", 0) / 360000.0
    if cm <= 0:
        return 0.85
    r = cm / 16.0
    for snap in (0.45, 0.55, 0.65, 0.75, 0.85, 0.95):
        if r <= snap + 0.05:
            return snap
    return 0.95


def blok_ke_latex(blocks, kx, sub_level="subjudul"):
    """Daftar blok -> LaTeX. Menangani daftar, tabel+keterangan, gambar+keterangan, persamaan."""
    out = []
    i = 0
    n = len(blocks)
    list_stack = []   # [(env, ilvl)]

    def tutup_list(sampai=-1):
        while list_stack and list_stack[-1][1] > sampai:
            env, _ = list_stack.pop()
            out.append("\\end{" + env + "}")

    def jenis_list(b):
        if b.get("num"):
            nid, lv = b["num"]
            fmt = kx.numfmt.get(nid, {}).get(lv, "bullet")
            return ("enumerate" if fmt in ("decimal", "lowerLetter", "upperLetter", "lowerRoman", "upperRoman") else "itemize"), lv, fmt
        st = (b.get("style") or "").lower()
        if st.startswith("list bullet"):
            return "itemize", 0, "bullet"
        if st.startswith("list number"):
            return "enumerate", 0, "decimal"
        return None

    while i < n:
        b = blocks[i]
        t = b["t"]
        if t == "subjudul":
            tutup_list()
            s = selesaikan(runs_ke_latex(b["runs"], abaikan_format=True).strip(), kx)
            out.append("\n\\subjudul{" + s + "}\n")
            i += 1
            continue
        if t == "tbl":
            if is_catatan_tabel(b) or tabel_catatan_bagian_lain(b):
                LOG.append(f"[{kx.doc}] catatan dibuang: {teks(b)[:90]}")
                i += 1
                continue
            tutup_list()
            if is_kotak_kode(b):
                out.append(kode_latex(b))
                i += 1
                continue
            cap, lab = None, None
            # keterangan tabel: paragraf sebelumnya (sudah diproses -> cek penanda)
            if out and out[-1].startswith("%CAPT%"):
                _, num, cap = out.pop().split("%", 3)[1:]
                lab = kx.label.get(("tab", num))
            out.append(tabel_latex(b, kx, cap, lab))
            i += 1
            continue
        if t == "img":
            tutup_list()
            imgs = [b]
            j = i + 1
            while j < n and blocks[j]["t"] == "img":
                imgs.append(blocks[j])
                j += 1
            # keterangan: paragraf kosong dilewati, lalu "Gambar X.Y"
            k = j
            while k < n and blocks[k]["t"] == "p" and not teks(blocks[k]).strip():
                k += 1
            cap, lab = None, None
            if k < n and blocks[k]["t"] == "p" and RE_CAP_G.match(teks(blocks[k])):
                num = RE_CAP_G.match(teks(blocks[k])).group(1)
                cap = keterangan_latex(blocks[k], RE_CAP_G, kx)
                lab = kx.label.get(("fig", num))
                j = k + 1
            files = [(simpan_gambar(x, kx), x) for x in imgs]
            files = [(f, x) for f, x in files if f]
            if files:
                out.append("\\begin{figure}[!tbp]\n\\centering")
                if len(files) == 1:
                    f, x = files[0]
                    out.append(f"\\includegraphics[width={lebar_gambar(x):.2f}\\linewidth,height=0.6\\textheight,keepaspectratio]{{{f}}}")
                else:
                    wi = min(0.95 / len(files), 0.48)
                    out.append(" \\hfill ".join(f"\\includegraphics[width={wi:.2f}\\linewidth,height=0.6\\textheight,keepaspectratio]{{{f}}}" for f, _ in files))
                if cap:
                    out.append("\\caption{" + cap + "}" + (f"\\label{{{lab}}}" if lab else ""))
                out.append("\\end{figure}")
            i = j
            continue
        # paragraf
        tx = teks(b)
        if not tx.strip():
            i += 1
            continue
        if RE_CAP_T.match(tx):
            num = RE_CAP_T.match(tx).group(1)
            # keterangan tabel bila blok tak-kosong berikutnya adalah tabel
            k = i + 1
            while k < n and blocks[k]["t"] == "p" and not teks(blocks[k]).strip():
                k += 1
            if k < n and blocks[k]["t"] == "tbl":
                tutup_list()
                out.append("%CAPT%" + num + "%" + keterangan_latex(b, RE_CAP_T, kx))
                i = k
                continue
        if RE_CAP_G.match(tx) and len(tx) < 400:
            # keterangan gambar yatim (gambarnya sebelum paragraf kosong lain) -> tulis sebagai teks miring
            pass
        lj = jenis_list(b)
        if lj:
            env, lv, fmt = lj
            if list_stack and list_stack[-1][1] == lv and list_stack[-1][0] != env:
                tutup_list(lv - 1)
            tutup_list(lv)
            while not list_stack or list_stack[-1][1] < lv:
                opt = ""
                if env == "enumerate":
                    opt = {"lowerLetter": "[label=\\alph*.]", "upperLetter": "[label=\\Alph*.]", "lowerRoman": "[label=\\roman*.]",
                           "upperRoman": "[label=\\Roman*.]"}.get(fmt, "")
                out.append("\\begin{" + env + "}" + opt)
                list_stack.append((env, lv if not list_stack else max(lv, list_stack[-1][1] + 1)))
                if list_stack[-1][1] >= lv:
                    break
            out.append("\\item " + selesaikan(p_latex(b, kx), kx))
            i += 1
            continue
        tutup_list()
        mp = RE_PERS.search(tx)
        if mp and len(tx) < 400 and (tx.startswith("\t") or b.get("align") == "center" or re.search(r"[=\u2248\u2264\u2265]", tx)) \
                and ("eq", mp.group(1)) in kx.label:
            runs = list(b["runs"])
            # buang nomor (x.y) dan tab di ujung
            full = "".join(r[0] for r in runs)
            cut = mp.start()
            acc, newruns = 0, []
            for t_, f_ in runs:
                if acc >= cut:
                    break
                newruns.append((t_[:max(0, cut - acc)], f_))
                acc += len(t_)
            isi = runs_ke_latex(newruns).strip().strip("\\quad").strip()
            isi = re.sub(r"^(\\quad\s*)+|(\\quad\s*)+$", "", isi).rstrip(",").strip()
            lab = kx.label[("eq", mp.group(1))]
            out.append("\\begin{equation}\\label{" + lab + "}\n\\parbox{0.86\\linewidth}{\\centering " + selesaikan(isi, kx) + "}\n\\end{equation}")
            i += 1
            continue
        s = selesaikan(p_latex(b, kx), kx)
        if b.get("align") == "center" and len(tx) < 200:
            out.append("\\begin{center}\n" + s + "\n\\end{center}")
        else:
            out.append(s + "\n")
        i += 1
    tutup_list()
    out = [x for x in out if not x.startswith("%CAPT%")]
    return "\n".join(out)


def keterangan_latex(b, rx, kx):
    runs = list(b["runs"])
    full = "".join(r[0] for r in runs)
    m = rx.match(full)
    cut = m.end() if m else 0
    acc, newruns = 0, []
    for t_, f_ in runs:
        if acc + len(t_) <= cut:
            acc += len(t_)
            continue
        newruns.append((t_[max(0, cut - acc):], f_))
        acc += len(t_)
    s = runs_ke_latex([(t, {x for x in f if x in ("i", "sub", "sup")}) for t, f in newruns]).strip()
    return selesaikan(s, kx)


def kumpulkan_label(segs, kx):
    """Daftarkan nomor gambar/tabel/persamaan per dokumen sebelum konversi (agar rujukan ke depan juga terganti)."""
    def jelajah(blocks):
        for b in blocks:
            if b["t"] == "p":
                tx = teks(b)
                m = RE_CAP_G.match(tx)
                if m:
                    kx.label[("fig", m.group(1))] = f"fig:{kx.doc}-{label_aman(m.group(1))}"
                m = RE_CAP_T.match(tx)
                if m:
                    kx.label[("tab", m.group(1))] = f"tab:{kx.doc}-{label_aman(m.group(1))}"
                mp = RE_PERS.search(tx)
                if mp and len(tx) < 400 and (tx.startswith("\t") or b.get("align") == "center" or re.search(r"[=\u2248\u2264\u2265]", tx)):
                    kx.label[("eq", mp.group(1))] = f"eq:{kx.doc}-{label_aman(mp.group(1))}"
            elif b["t"] == "tbl":
                for r in b["rows"]:
                    for c in r["cells"]:
                        jelajah(c["blocks"])
    for s in segs:
        jelajah(s.blocks)


def kumpulkan_referensi(segs, kx, bib):
    for s in segs:
        if s.kind != "referensi":
            continue
        for b in s.blocks:
            if b["t"] != "p":
                continue
            tx = teks(b).strip()
            m = re.match(r"^\[([A-Z]*\d+)\]\s*(.+)$", tx, re.S)
            if not m:
                continue
            k = m.group(1)
            # buang awalan [k] dari runs
            runs = list(b["runs"])
            pref = len(tx) - len(tx.lstrip()) + len(m.group(0)) - len(m.group(2))
            acc, newruns = 0, []
            full_lead = len(teks(b)) - len(teks(b).lstrip())
            cut = full_lead + (len(m.group(0)) - len(m.group(2)))
            for t_, f_ in runs:
                if acc + len(t_) <= cut:
                    acc += len(t_)
                    continue
                newruns.append((t_[max(0, cut - acc):], f_))
                acc += len(t_)
            isi = runs_ke_latex(newruns).strip()
            kunci = f"{kx.doc}-{k}"
            kx.refkunci[k] = kunci
            bib[kunci] = isi


# ----------------------------------------------------------------------------------------------------------
# 3. Susun dokumen gabungan
# ----------------------------------------------------------------------------------------------------------
def kunci_urut(nomor):
    return tuple(int(x) for x in nomor.split("."))


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(os.path.join(OUT, "fig"))
    semua, ctx, bib = {}, {}, OrderedDict()
    for doc in "zihа".replace("а", "a"):
        segs, d = pecah(doc)
        kx = Konteks(doc, d)
        kumpulkan_label(segs, kx)
        kumpulkan_referensi(segs, kx, bib)
        semua[doc], ctx[doc] = segs, kx

    # kandidat per nomor subbab
    kand = defaultdict(list)
    bab_intro = defaultdict(list)
    khusus = defaultdict(list)
    for doc, segs in semua.items():
        for s in segs:
            if s.kind == "sub":
                kand[s.nomor].append(s)
            elif s.kind == "bab":
                bab_intro[int(s.nomor)].append(s)
            elif s.kind == "placeholder":
                if s.substansial():
                    # isi di bawah judul rentang dipindah ke awal subbab bernomor berikutnya dari dokumen yang sama
                    idx = segs.index(s)
                    nxt = next((x for x in segs[idx + 1:] if x.kind == "sub"), None)
                    if nxt is not None:
                        nxt.blocks = s.blocks + nxt.blocks
                        LOG.append(f"[{doc}] isi di bawah '{s.judul}' dipindah ke awal {nxt.nomor}")
                    else:
                        LOG.append(f"[{doc}] subbab rentang '{s.judul}' berisi teks (dibuang, cek): {s.isi_teks()[:100]}")
            else:
                khusus[s.kind].append(s)

    def pilih(cands, nomor):
        own = pemilik(nomor)
        sub = [c for c in cands if c.substansial()]
        if not sub:
            return [], (cands[0].judul if cands else "")
        dipilih = [c for o in own for c in sub if c.doc == o]
        if not dipilih:
            dipilih = [max(sub, key=lambda c: len(c.isi_teks()))]
            if own:
                LOG.append(f"{nomor}: pemilik {own} tidak punya isi; dipakai {NAMA[dipilih[0].doc]}")
        lain = [c for c in sub if c not in dipilih]
        for c in lain:
            LOG.append(f"{nomor}: versi {NAMA[c.doc]} tidak dipakai (dipakai {', '.join(NAMA[x.doc] for x in dipilih)}); {len(c.isi_teks())} karakter")
        judul = next((c.judul for c in dipilih if c.judul), cands[0].judul)
        return dipilih, judul

    bab_tex = {}
    level_cmd = {2: "section", 3: "subsection", 4: "subsubsection"}
    counter = {2: "section", 3: "subsection", 4: "subsubsection"}
    for bab in range(1, 8):
        parts = []
        intro = [s for s in bab_intro.get(bab, []) if s.substansial()]
        own = pemilik(str(bab))
        intro_dipakai = [s for o in own for s in intro if s.doc == o] or intro[:1]
        for s in intro_dipakai:
            parts.append(blok_ke_latex(s.blocks, ctx[s.doc]))
        nomors = sorted([k for k in kand if k.split(".")[0] == str(bab)], key=kunci_urut)
        # pastikan induk ada (mis. 4.3.2 untuk 4.3.2.1)
        for k in list(nomors):
            ps = k.split(".")
            for j in range(2, len(ps)):
                ind = ".".join(ps[:j])
                if ind not in kand:
                    kand[ind] = []
                    nomors.append(ind)
                    LOG.append(f"{ind}: judul induk tidak ada di draf mana pun (dibuat tanpa judul)")
        nomors = sorted(set(nomors), key=kunci_urut)
        for k in nomors:
            dipilih, judul = pilih(kand[k], k)
            ps = k.split(".")
            depth = len(ps)
            if depth > 4:
                parts.append("\\subjudul{" + esc(k) + " " + teks_ke_latex(judul) + "}")
            else:
                parts.append(f"\\setcounter{{{counter[depth]}}}{{{int(ps[-1]) - 1}}}")
                parts.append(f"\\{level_cmd[depth]}{{{teks_ke_latex(judul or '[judul belum ada]')}}}\\label{{sec:{k}}}")
            for s in dipilih:
                if len(dipilih) > 1:
                    parts.append(f"% --- bagian {NAMA[s.doc]} ---")
                parts.append(blok_ke_latex(s.blocks, ctx[s.doc]))
        bab_tex[bab] = "\n\n".join(p for p in parts if p.strip())

    # halaman depan dan lampiran
    def ambil(kind, pref="ahiz"):
        for o in pref:
            for s in khusus.get(kind, []):
                if s.doc == o and s.substansial():
                    return s
        return None

    intisari = ambil("intisari", "h")
    ringkas = ambil("ringkasan", "h")
    revisi = ambil("revisi", "ai")
    lampiran = [s for s in khusus.get("lampiran", []) if s.substansial()]

    os.makedirs(os.path.join(OUT, "thesis", "Main"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "thesis", "Isi_Laporan"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "thesis", "Catatan_Revisi"), exist_ok=True)
    intisari_tex = blok_ke_latex(intisari.blocks, ctx[intisari.doc]) if intisari else "\\tanda{[ISI: Intisari]}"
    ringkas_tex = blok_ke_latex(ringkas.blocks, ctx[ringkas.doc]) if ringkas else "\\tanda{[ISI: Ringkasan Eksekutif]}"
    # lampiran: urut A..F
    def kunci_lamp(s):
        m = re.search(r"LAMPIRAN\s+([A-Z])", s.judul.upper())
        return m.group(1) if m else "Z"
    lampiran.sort(key=kunci_lamp)
    lam = []
    for s in lampiran:
        huruf = kunci_lamp(s)
        judul = re.sub(r"^\s*LAMPIRAN\s+[A-Z]\.?\s*", "", s.judul, flags=re.I).strip()
        blocks = s.blocks
        if huruf == "D":
            # pembagian tugas = dokumen "Pembagian Penulisan Laporan C501" (13 Nov 2026)
            lam.append(f"\\lampiran{{D}}{{PEMBAGIAN TUGAS DAN TANGGUNG JAWAB TIM}}")
            lam.append(LAMPIRAN_D)
            LOG.append("Lampiran D diganti tabel dari dokumen Pembagian Penulisan Laporan C501")
            continue
        if huruf == "E":
            # surat pernyataan dibuang; yang tersisa: pemetaan capaian pembelajaran (Tabel E.1)
            k = next((n for n, b in enumerate(blocks) if b["t"] == "p" and RE_CAP_T.match(teks(b))), 0)
            blocks = blocks[k:]
            judul = "Pemetaan Capaian Pembelajaran"
            LOG.append("Lampiran E: surat pernyataan proyek dibuang, pemetaan CPL dipertahankan")
        lam.append(f"\\lampiran{{{huruf}}}{{{teks_ke_latex(judul.upper())}}}")
        lam.append(blok_ke_latex(blocks, ctx[s.doc]))

    # satukan referensi kembar, buang yang tidak perlu, perbaiki entri (lihat REF_GABUNG/REF_BUANG/REF_TEKS)
    def rapikan_cite(tx):
        def rep(m):
            ks = []
            for k in m.group(1).split(","):
                k = REF_GABUNG.get(k, k)
                if k in REF_BUANG or k in ks:
                    continue
                ks.append(k)
            return "\\cite{" + ",".join(ks) + "}" if ks else ""
        tx = re.sub(r"\\cite\{([^}]*)\}", rep, tx)
        return re.sub(r"[ ~]+(?=[.,;:)])", "", re.sub(r" {2,}", " ", tx)) if False else tx.replace(" .", ".").replace(" ,", ",")
    bab_tex = {b: rapikan_cite(t) for b, t in bab_tex.items()}
    # revisi teks anggota lain: basis laporan hanya data Juli 2026 (revisi_juli_gabung.py)
    from revisi_juli_gabung import REVISI_BAB, REF_TEKS_JULI, REVISI_LAIN
    for b, pasangan in REVISI_BAB.items():
        for lama, baru in pasangan:
            if lama not in bab_tex[b]:
                raise SystemExit(f"Revisi BAB {b} gagal, teks lama tidak ditemukan: {lama[:80]}")
            bab_tex[b] = bab_tex[b].replace(lama, baru)
    REF_TEKS.update(REF_TEKS_JULI)
    def _terapkan(teks, pasangan, nama):
        for lama, baru in pasangan:
            if lama not in teks:
                raise SystemExit(f"Revisi {nama} gagal, teks lama tidak ditemukan: {lama[:80]}")
            teks = teks.replace(lama, baru)
        return teks
    lam = [rapikan_cite(t) for t in lam]
    intisari_tex, ringkas_tex = rapikan_cite(intisari_tex), rapikan_cite(ringkas_tex)
    for lama, baru in REVISI_LAIN["lampiran"]:
        idx = [i for i, t in enumerate(lam) if lama in t]
        if not idx:
            raise SystemExit(f"Revisi lampiran gagal, teks lama tidak ditemukan: {lama[:80]}")
        for i in idx:
            lam[i] = lam[i].replace(lama, baru)
    intisari_tex = _terapkan(intisari_tex, REVISI_LAIN["intisari"], "intisari")
    ringkas_tex = _terapkan(ringkas_tex, REVISI_LAIN["ringkasan"], "ringkasan")
    for k, t in REF_TEKS.items():
        bib[k] = t
    for k in list(bib):
        bib[k] = re.sub(r"\s*\[VERIFIKASI[^\]]*\]", "", bib[k])

    for bab, tx in bab_tex.items():
        with open(os.path.join(OUT, "thesis", "Isi_Laporan", f"BAB_{bab:02d}.tex"), "w", encoding="utf-8") as f:
            f.write(f"% BAB {bab} -- digabung otomatis dari draf Zhafran, Ivan, Aisya, Heikmal\n" + tx + "\n")
    with open(os.path.join(OUT, "thesis", "Main", "Intisari.tex"), "w", encoding="utf-8") as f:
        f.write(intisari_tex)
    with open(os.path.join(OUT, "thesis", "Main", "Ringkasan_Eksekutif.tex"), "w", encoding="utf-8") as f:
        f.write(ringkas_tex)
    with open(os.path.join(OUT, "thesis", "Catatan_Revisi", "Revisi_00.tex"), "w", encoding="utf-8") as f:
        f.write(revisi_latex(revisi, ctx))
    with open(os.path.join(OUT, "thesis", "Isi_Laporan", "LAMPIRAN.tex"), "w", encoding="utf-8") as f:
        # di lampiran gambar ditaruh tepat di tempatnya (tidak mengambang ke atas judul lampiran)
        f.write(("\n\n".join(lam) + "\n").replace("\\begin{figure}[!tbp]", "\\begin{figure}[H]"))
    # referensi: urut menurut kemunculan sitasi pertama
    semua_tex = intisari_tex + ringkas_tex + "\n".join(bab_tex[b] for b in sorted(bab_tex)) + "\n".join(lam)
    urutan = []
    for m in re.finditer(r"\\cite\{([^}]*)\}", semua_tex):
        for k in m.group(1).split(","):
            if k not in urutan:
                urutan.append(k)
    tak_dirujuk = [k for k in bib if k not in urutan]
    with open(os.path.join(OUT, "thesis", "Main", "Referensi.tex"), "w", encoding="utf-8") as f:
        for k in urutan:   # referensi yang tidak dirujuk di teks gabungan tidak dicetak
            if k in bib:
                f.write(f"\\bibitem{{{k}}} {bib[k]}\n\n")
            else:
                LOG.append(f"sitasi tanpa entri referensi: {k}")
    LOG.append(f"referensi: {len(urutan)} dirujuk, {len(tak_dirujuk)} tidak dirujuk di teks gabungan")
    with open(os.path.join(OUT, "log_gabung.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(LOG) + "\n\nKarakter tidak dikenal: " + repr(TIDAK_DIKENAL) + "\n")
    print("selesai;", len(LOG), "catatan log; karakter tak dikenal:", TIDAK_DIKENAL)


def revisi_latex(seg, ctx):
    if seg is None:
        return "{V.0} & {[tanggal]} & {\\tanda{[ISI: catatan revisi]}}"
    kx = ctx[seg.doc]
    for b in seg.blocks:
        if b["t"] == "tbl" and len(b["rows"]) >= 2 and len(b["rows"][0]["cells"]) == 3:
            r = b["rows"][1]["cells"]
            versi = esc(teks({"t": "p", "runs": [(x, set()) for c in [r[0]] for bb in c["blocks"] if bb["t"] == "p" for x in [teks(bb)]]}).strip())
            tgl = "".join(teks(bb) for bb in r[1]["blocks"] if bb["t"] == "p").strip()
            butir = []
            pembuka = []
            baris_teks = []
            for bb in r[2]["blocks"]:
                if bb["t"] == "p":
                    baris_teks += teks(bb).split("\n")
            for s in baris_teks:
                s = s.strip()
                if not s:
                    continue
                if s.startswith(("\u2013", "-", "\u2022")):
                    butir.append(selesaikan(teks_ke_latex(s.lstrip("\u2013-\u2022 ").strip()), kx))
                else:
                    pembuka.append(selesaikan(teks_ke_latex(s), kx))
            isi = "\\noindent " + " ".join(pembuka)
            if butir:
                isi += "\n\\begin{itemize}\n" + "\n".join("\\item " + x for x in butir) + "\n\\end{itemize}"
            return "{" + versi + "} &\n{" + teks_ke_latex(tgl) + "} &\n{" + isi + "\n}"
    return "{V.0} & {[tanggal]} & {" + blok_ke_latex(seg.blocks, kx) + "}"


if __name__ == "__main__":
    main()
