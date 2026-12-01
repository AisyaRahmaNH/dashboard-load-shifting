"""Rakit dokumen C-601 Aisya: isi penanda %%AMBIL:nama%% di bab C-601 dengan bagian tulisan Aisya dari C-501,
bersihkan \\setcounter, sitasi dokumen internal/Tokopedia/berbayar, ubah rujukan ke bagian C-501 yang tidak ikut
menjadi teks "Subbab X dokumen C-501", susun Referensi.tex menurut urutan kutipan, dan salin gambar.
Pemakaian: python rakit_c601.py <thesis C-501> <main.aux C-501> <folder fig C-501> <folder C-601>
"""
import os, re, sys, shutil

SRC, AUX, FIGSRC, OUT = sys.argv[1:5]
B = "\\"
IL = os.path.join(SRC, "Isi_Laporan")


def baca(f):
    return open(os.path.join(IL, f), encoding="utf-8").read()


def ambil(f, awal, akhir, tanpa_judul=False):
    s = baca(f)
    i = s.index(awal)
    if akhir is None:
        j = len(s)
    else:
        j = s.index(akhir, i + len(awal))
    t = s[i:j]
    if tanpa_judul:
        t = t[t.index("\n") + 1:]
    return t


def naik(t):
    t = t.replace(B + "subsubsection{", "@@SUB@@")
    t = t.replace(B + "subsection{", B + "section{")
    return t.replace("@@SUB@@", B + "subsection{")


R = {
    "b1_intro15": ambil("BAB_01.tex", B + "section{Usulan Solusi Potensial", B + "subsection{Perbandingan Investasi Awal", True),
    "b1_alternatif": ambil("BAB_01.tex", B + "subsection{Perbandingan Investasi Awal", B + "subsection{Kelayakan Penyelesaian"),
    "b2_firebase": naik(ambil("BAB_02.tex", B + "subsection{" + B + "textit{Firebase Authentication}", B + "subsection{Aspek Keamanan Komunikasi")),
    "b3_platform": ambil("BAB_03.tex", B + "section{Metode Penyimpanan Data dan Dashboard}", B + "section{Penghapusan Peramalan"),
    "b3_matriks": ambil("BAB_03.tex", B + "subsection{Matriks Keputusan Platform", B + "subsection{Justifikasi"),
    "b4_dashboard": naik(ambil("BAB_04.tex", B + "subsection{Implementasi Dashboard Web}", B + "section{Rancangan Anggaran")),
    "b4_rab": ambil("BAB_04.tex", B + "section{Rancangan Anggaran", None),
    "b5_fungsi": ambil("BAB_05.tex", B + "subsection{Pengujian Fungsionalitas Dashboard}", B + "subsection{Pengujian Before--After}"),
    "b5_improve": ambil("BAB_05.tex", B + "subsection{Penambahan Dashboard Berbasis Firebase", B + "subsection{Pengembangan CSTC"),
    "b6_ekonomi": ambil("BAB_06.tex", B + "subsection{Manfaat Ekonomi pada Rumah Studi Kasus}", B + "section{"),
    "b6_akses": ambil("BAB_06.tex", B + "subsection{Keamanan Akses Jarak Jauh}", B + "subsection{Ringkasan Bahaya", True),
}
R["b4_dashboard"] = R["b4_dashboard"].replace(
    B + "section{Implementasi Dashboard Web}", B + "section{Detail Rancangan: Implementasi " + B + "textit{Dashboard} Web}", 1)

# ---- penggantian khusus sebelum sitasi dibuang ----
KHUSUS = [
    ("(sekitar Rp300 ribu per kanal " + B + "cite{a-A36})", "(harga pasar daring November 2026 sekitar Rp300 ribu per kanal)"),
    ("(sekitar Rp62 ribu per kanal " + B + "cite{a-A44})", "(sekitar Rp62 ribu per kanal)"),
    ("& Harga pasar " + B + "cite{a-A44} " + B + B, "& Harga pasar daring Nov 2026 " + B + B),
    ("& Harga pasar " + B + "cite{a-A42} " + B + B, "& Harga pasar daring Nov 2026 " + B + B),
    ("(Rp287.200 " + B + "cite{a-A35})", "(harga pasar sekitar Rp287.200)"),
    ("dikonfirmasi " + B + "cite{i-13} Pada", "dikonfirmasi. Pada"),
]
HAPUS = {"z-Z29", "i-1", "i-2", "z-Z37", "a-A2", "a-A6", "i-6", "i-13", "a-A30",
         "a-A35", "a-A36", "a-A42", "a-A44", "z-Z32", "h-H13", "h-H25"}
GANTI = {"a-A37": "a-A47", "a-A38": "a-A47"}


def bersih(t):
    t = re.sub(r"(?m)^[ \t]*\\setcounter\{(?:sub)*section\}\{\d+\}%?[ \t]*\n", "", t)
    t = t.replace("sistem JDSS EMS", "sistem " + B + "textit{load shifting}")
    t = t.replace("JDSS EMS", "sistem " + B + "textit{load shifting}")
    for a, b in KHUSUS:
        t = t.replace(a, b)

    def gc(m):
        ks = []
        for k in m.group(2).split(","):
            k = GANTI.get(k.strip(), k.strip())
            if k and k not in HAPUS and k not in ks:
                ks.append(k)
        return (m.group(1) + B + "cite{" + ",".join(ks) + "}") if ks else ""
    return re.sub(r"(\s?)\\cite\{([^}]*)\}", gc, t)


R = {k: bersih(v) for k, v in R.items()}

BAB = ["BAB_0%d.tex" % i for i in range(1, 9)]
teks = {}
for f in BAB:
    p = os.path.join(OUT, "thesis", "Isi_Laporan", f)
    s = open(p, encoding="utf-8").read()
    for k, v in R.items():
        s = s.replace("%%AMBIL:" + k + "%%", v.strip("\n"))
    sisa = re.findall(r"%%AMBIL:(\w+)%%", s)
    assert not sisa, sisa
    teks[f] = s

# ---- rujukan ke bagian C-501 yang tidak ikut ----
aux = open(AUX, encoding="utf-8", errors="replace").read()
nomor = {m.group(1): m.group(2) for m in re.finditer(r"\\newlabel\{([^}]*)\}\{\{([^}]*)\}", aux)}
semua = "".join(teks.values())
ada = set(re.findall(r"\\label\{([^}]*)\}", semua))
hilang = {}


def ganti_ref(s):
    def rep(m):
        awal, lab = (m.group(1) or ""), m.group(2)
        if lab in ada:
            return m.group(0)
        n = nomor.get(lab)
        hilang[lab] = n
        if n is None:
            return m.group(0)
        kata = awal.rstrip("~ ").strip()
        if kata:
            return "%s %s dokumen C-501" % (kata, n)
        return "%s (dokumen C-501)" % n
    s = re.sub(r"((?:Subbab|Tabel|Gambar|Persamaan|Lampiran|Bab)~)?\\ref\{([^}]*)\}", rep, s)
    s = re.sub(r"Persamaan \(([\d.]+) dokumen C-501\)", r"Persamaan \1 dokumen C-501", s)
    return s


teks = {f: ganti_ref(s) for f, s in teks.items()}
for f, s in teks.items():
    open(os.path.join(OUT, "thesis", "Isi_Laporan", f), "w", encoding="utf-8", newline="\n").write(s)
print("rujukan ke C-501:", hilang)

# ---- Referensi ----
ref501 = open(os.path.join(SRC, "Main", "Referensi.tex"), encoding="utf-8").read()
entri = {}
for e in re.split(r"\n[ \t]*\n", ref501.strip()):
    m = re.match(r"\s*\\bibitem\{([^}]*)\}", e)
    if m:
        entri[m.group(1)] = e.strip()
entri["a-A47"] = (B + "bibitem{a-A47} H. Washizaki, Ed., " + B + "textit{Guide to the Software Engineering Body of Knowledge (SWEBOK Guide), Version 4.0}, "
                  "Los Alamitos, CA, USA: IEEE Computer Society, 2024. [Daring]. Tersedia: " + B + "url{https://www.computer.org/education/bodies-of-knowledge/software-engineering/v4}")
entri["c6-GB"] = (B + "bibitem{c6-GB} HM Treasury, " + B + "textit{The Green Book: Central Government Guidance on Appraisal and Evaluation}, London: HM Treasury, 2022. "
                  "[Daring]. Tersedia: " + B + "url{https://www.gov.uk/government/publications/the-green-book-appraisal-and-evaluation-in-central-government}")
entri["c6-MCA"] = (B + "bibitem{c6-MCA} Department for Communities and Local Government, " + B + "textit{Multi-Criteria Analysis: A Manual}, London: DCLG, 2009. "
                   "[Daring]. Tersedia: " + B + "url{https://www.gov.uk/government/publications/multi-criteria-analysis-manual-for-making-government-policy}")
entri["c6-WS"] = (B + "bibitem{c6-WS} I. Fette dan A. Melnikov, ``The WebSocket Protocol,'' IETF RFC 6455, Des. 2011. [Daring]. Tersedia: " + B + "url{https://www.rfc-editor.org/rfc/rfc6455}")

urut = []
for f in BAB:
    s = re.sub(r"(?<!\\)%.*", "", teks[f])
    for m in re.finditer(r"\\cite\{([^}]*)\}", s):
        for k in m.group(1).split(","):
            k = k.strip()
            if k not in urut:
                urut.append(k)
tak_ada = [k for k in urut if k not in entri]
print("kutipan tanpa entri:", tak_ada)
open(os.path.join(OUT, "thesis", "Main", "Referensi.tex"), "w", encoding="utf-8", newline="\n").write(
    "\n\n".join(entri[k] for k in urut if k in entri) + "\n")
print("jumlah referensi:", len([k for k in urut if k in entri]))

# ---- gambar ----
gambar = set(re.findall(r"\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}", "".join(teks.values())))
for g in sorted(gambar):
    tujuan = os.path.join(OUT, "fig", g)
    if os.path.exists(tujuan):
        continue
    asal = os.path.join(FIGSRC, g)
    if os.path.exists(asal):
        shutil.copy(asal, tujuan)
    else:
        print("GAMBAR TIDAK ADA:", g)
print("gambar:", sorted(gambar))

# ---- kata sensitif ----
for kata in ["cuaca", "awan", "mendung", "cerah", "ESP32 palsu", "simulator", "13 bulan", "12 bulan", "setahun",
             "NASA", "Open-Meteo", "Tokopedia", "Kelompok Capstone", "Nugroho", "Bravo", "Figma", "boong"]:
    for f, s in teks.items():
        for m in re.finditer(re.escape(kata), s, re.I):
            print("SENSITIF [%s] %s: ...%s..." % (kata, f, s[max(0, m.start() - 70):m.end() + 50].replace("\n", " ")))
