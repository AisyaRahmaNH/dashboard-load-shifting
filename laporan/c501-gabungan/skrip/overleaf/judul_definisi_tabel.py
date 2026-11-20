r"""Revisi pembimbing 20 Nov 2026:
(2) judul tidak berupa kalimat aktif -> frasa benda (nominalisasi), termasuk judul tebal di awal butir;
(3) Subbab 1.2 (definisi problem) ditulis ulang agar mengalir, dengan kalimat penghubung antar-ciri;
(4) tampilan tabel tegas: garis 0,7 pt (main.tex), header abu 0.82, kolom teks rata kiri tanpa celah
    (\raggedright), kolom angka rata kanan, kolom "No" rata tengah.
"""
import re
import sys

T = sys.argv[1]


def baca(f):
    return open(f"{T}/{f}", encoding="utf-8").read()


def tulis(f, s):
    open(f"{T}/{f}", "w", encoding="utf-8", newline="\n").write(s)


def ganti(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:100])
    return s.replace(a, b)


# ================================================================== (2) judul
JUDUL = {
    "Isi_Laporan/BAB_01.tex": [
        (r"\subsection{Kuantifikasi Masalah: Berapa Energi yang Sebenarnya Terbuang?}", r"\subsection{Kuantifikasi Energi PV yang Terbuang}"),
        (r"\subjudul{Langkah 1: menandai saat baterai penuh}", r"\subjudul{Langkah 1: Penandaan saat baterai penuh}"),
        (r"\subjudul{Langkah 2: menaksir potensi PV saat baterai penuh}", r"\subjudul{Langkah 2: Penaksiran potensi PV saat baterai penuh}"),
        (r"\subjudul{Langkah 3: menjumlahkan energi terbuang}", r"\subjudul{Langkah 3: Penjumlahan energi terbuang}"),
        (r"\subsection{Tidak Memiliki Solusi yang Gamblang}", r"\subsection{Ketiadaan Solusi yang Gamblang}"),
        (r"\subsection{Melibatkan Berbagai Pemangku Kepentingan}", r"\subsection{Keterlibatan Berbagai Pemangku Kepentingan}"),
        (r"\subsection{Mencakup Banyak Sub-permasalahan}", r"\subsection{Cakupan Banyak Sub-permasalahan}"),
        (r"\subsection{Melibatkan Multidisiplin, Termasuk Non-Teknis}", r"\subsection{Keterlibatan Multidisiplin, Termasuk Non-Teknis}"),
        (r"\section{Mata Kuliah dan Kemampuan yang Mendukung}", r"\section{Mata Kuliah dan Kemampuan Pendukung}"),
        (r"\subjudul{S2 -- Mengurangi jumlah modul surya}", r"\subjudul{S2 -- Pengurangan jumlah modul surya}"),
        (r"\subjudul{Langkah 3b -- Alasan memakai bulan Juli 2026}", r"\subjudul{Langkah 3b -- Alasan pemakaian bulan Juli 2026}"),
        (r"\item \textbf{Menjaga aki.}", r"\item \textbf{Perlindungan aki.}"),
        (r"\item \textbf{Mendeteksi surplus yang tidak dapat diukur langsung.}", r"\item \textbf{Deteksi surplus yang tidak dapat diukur langsung.}"),
        (r"\item \textbf{Menyerap surplus tanpa menguras aki.}", r"\item \textbf{Penyerapan surplus tanpa pengurasan aki.}"),
        (r"\item \textbf{Memantau dan mengendalikan dari jarak jauh dengan aman.}", r"\item \textbf{Pemantauan dan pengendalian jarak jauh yang aman.}"),
    ],
    "Isi_Laporan/BAB_03.tex": [
        (r"\subsection{Kondisi Pemicu Teramati Langsung}", r"\subsection{Kondisi Pemicu yang Teramati Langsung}"),
        (r"\subsection{Konsekuensi Kesalahan Bersifat Ringan dan Terbatas}", r"\subsection{Konsekuensi Kesalahan yang Ringan dan Terbatas}"),
        (r"\subsection{Nilai Tambah Peramalan Kecil terhadap Kendali Reaktif}", r"\subsection{Kecilnya Nilai Tambah Peramalan terhadap Kendali Reaktif}"),
    ],
    "Isi_Laporan/BAB_04.tex": [
        (r"\item \textbf{Melindungi relai dan motor.}", r"\item \textbf{Perlindungan relai dan motor.}"),
        (r"\item \textbf{Bersihkan data.}", r"\item \textbf{Pembersihan data.}"),
    ],
    "Isi_Laporan/BAB_07.tex": [
        (r"\item \textbf{Menuntaskan pengujian yang belum dilakukan:}", r"\item \textbf{Penuntasan pengujian yang belum dilakukan:}"),
        (r"\item \textbf{Memperbaiki sambungan aki}", r"\item \textbf{Perbaikan sambungan aki}"),
        (r"dan \textbf{memantau tiap aki}", r"serta \textbf{pemantauan tiap aki}"),
        (r"\item \textbf{Menyesuaikan waktu tunggu}", r"\item \textbf{Penyesuaian waktu tunggu}"),
        (r"\item \textbf{Mempercepat data aki di rumah.}", r"\item \textbf{Percepatan pembacaan data aki di rumah.}"),
    ],
}
for f, daftar in JUDUL.items():
    s = baca(f)
    for a, b in daftar:
        s = ganti(s, a, b)
    tulis(f, s)

# ================================================================== (3) definisi problem (Subbab 1.2)
s = baca("Isi_Laporan/BAB_01.tex")
i = s.index(r"\section{Penjabaran Masalah Umum Menjadi Masalah Teknis}\label{sec:1.2}")
j = s.index(r"\setcounter{subsection}{0}", i)
s = s[:i] + r"""\section{Penjabaran Masalah Umum Menjadi Masalah Teknis}\label{sec:1.2}

Subbab 1.1 menunjukkan bahwa persoalan pada rumah studi kasus bukan kekurangan energi, melainkan energi PV yang terbuang ketika aki sudah penuh dan tidak ada beban yang menyerapnya. Agar dapat diselesaikan secara rekayasa, masalah umum ini perlu dijabarkan menjadi masalah teknis. Yang dibutuhkan adalah sistem manajemen energi sisi beban yang mampu mengenali saat surplus sedang terbuang, walaupun daya yang terbuang itu tidak dapat diukur langsung. Begitu surplus dikenali, sistem harus menyalakan beban fleksibel hanya selama surplus masih ada dan melepasnya sebelum isi aki ikut terpakai. Karena penghuni tetap ingin mengetahui dan menentukan apa yang terjadi di rumahnya, sistem itu juga harus dapat dipantau dan dikendalikan dari jarak jauh tanpa melemahkan perlindungan aki.

Ketiga tuntutan tersebut saling terkait dan tidak dapat dipenuhi oleh satu komponen saja. Karena itu topik ini tergolong \textit{complex engineering problem} (kriteria IABEE 1). Lima ciri yang membuatnya kompleks diuraikan berurutan pada Subbab 1.2.1 sampai 1.2.5: persyaratan yang saling bertentangan, ketiadaan solusi yang gamblang, keterlibatan banyak pemangku kepentingan, banyaknya sub-permasalahan, dan kebutuhan lintas disiplin.


""" + s[j:]

s = ganti(s, r"Tabel~\ref{tab:h-1-1} merangkum tuntutan yang saling bertentangan dan cara rancangan C-501 menengahinya. Berbeda dengan C-251, kolom terakhir kini berisi keputusan yang benar-benar diterapkan pada purwarupa.",
          r"Ciri pertama tampak dari tuntutan yang menarik rancangan ke arah berlawanan. Menyerap surplus sebanyak mungkin, misalnya, berarti beban dibiarkan menyala lebih lama, padahal beban yang terlambat dilepas justru memakai isi aki. Tabel~\ref{tab:h-1-1} merangkum pertentangan seperti ini pada tujuh dimensi beserta cara rancangan C-501 menengahinya. Berbeda dengan C-251, kolom terakhir kini berisi keputusan yang benar-benar diterapkan pada purwarupa.")
s = ganti(s, r"""Tidak ada satu besaran terukur yang langsung menyatakan "surplus sedang terbuang". Metode C-251 menghitung surplus dari selisih daya PV, daya beban, dan daya pengisian, tetapi pada purwarupa daya PV dan daya pengisian tidak terukur, dan daya yang dipangkas SCC memang tidak pernah ada untuk diukur. Tim harus memilih indikator pengganti, yaitu kondisi aki, lalu membuktikan bahwa indikator itu muncul tepat ketika surplus terbuang dan hilang begitu surplus habis .""",
          r"""Pertentangan tersebut sulit ditengahi karena masalahnya sendiri tidak memiliki solusi yang gamblang. Tidak ada satu besaran terukur yang langsung menyatakan bahwa surplus sedang terbuang. Metode C-251 menghitung surplus dari selisih daya PV, daya beban, dan daya pengisian, tetapi pada purwarupa daya PV dan daya pengisian tidak terukur, sedangkan daya yang dipangkas SCC memang tidak pernah dihasilkan sehingga tidak ada yang dapat diukur. Karena itu tim harus memilih indikator pengganti, yaitu kondisi aki, lalu membuktikan bahwa indikator itu muncul tepat ketika surplus terbuang dan hilang begitu surplus habis.""")
s = ganti(s, r"Pemangku kepentingan dan pengaruhnya pada rancangan dirangkum pada Tabel~\ref{tab:h-1-2}.",
          r"Keputusan rancangan juga tidak ditentukan tim sendiri. Pemilik rumah, penghuni, regulator, vendor PLTS, praktisi, instalatir, calon pengguna, hingga penyandang dana masing-masing membawa kepentingan yang ikut membentuk rancangan. Pengaruh tiap pemangku kepentingan dirangkum pada Tabel~\ref{tab:h-1-2}.")
s = ganti(s, r"Sistem terdiri atas sub-permasalahan berikut, yang masing-masing dikerjakan pemilik subsistemnya lalu diintegrasikan:",
          r"Banyaknya tuntutan dan pihak yang terlibat membuat sistem tidak dapat dikerjakan sebagai satu kesatuan sekaligus. Persoalan dipecah menjadi delapan sub-permasalahan berikut; masing-masing dikerjakan pemilik subsistemnya, lalu diintegrasikan dan diuji bersama:")
s = ganti(s, r"Penyelesaian masalah menuntut integrasi keilmuan berikut:",
          r"Kedelapan sub-permasalahan tersebut menuntut keilmuan yang berbeda, tidak hanya teknik elektro dan teknologi informasi, tetapi juga bidang non-teknis seperti ekonomi dan perilaku pengguna:")
k = s.index(r"\setcounter{section}{2}", s.index(r"\label{sec:1.2.5}"))
akhir = s.rindex(r"\end{enumerate}", 0, k) + len(r"\end{enumerate}")
s = s[:akhir] + "\n\nKelima ciri ini sekaligus membatasi ruang solusi yang dapat dipilih. Batas-batas tersebut dirinci sebagai kendala rancangan pada Subbab 1.3." + s[akhir:]
tulis("Isi_Laporan/BAB_01.tex", s)

# ================================================================== (4) tabel
ANGKA = re.compile(r"^(?:[-+±≤≥<>≈~–−]|\\pm|\\leq|\\geq|\\approx|\\sim|\\textless\{\}|\\textgreater\{\}|\s)*"
                   r"(?:Rp\s?)?[0-9][0-9.,]*(?:\s?(?:--|–|-)\s?(?:Rp)?[0-9][0-9.,]*)?"
                   r"\s*(?:\\%|%|[A-Za-zΩµ°/²³~ ]{0,10})?$")


def bersih(sel):
    sel = sel.strip()
    sel = re.sub(r"\\textbf\{(.*)\}$", r"\1", sel)
    sel = re.sub(r"\\textit\{([^}]*)\}", r"\1", sel)
    sel = sel.replace("$", "").replace("~", " ").replace("{}", "")
    return sel.strip()


def sel_baris(teks):
    baris = re.split(r"\\\\\s*(?:\\hline|\\cline\{[^}]*\})?", teks)
    hasil = []
    for b in baris:
        b = b.strip()
        if not b or "&" not in b or "\\multicolumn" in b or "\\rowcolor" in b:
            continue
        hasil.append(re.split(r"(?<!\\)&", b))
    return hasil


def kolom_jenis(isi, header, n):
    jenis = []
    rows = [r for r in sel_baris(isi) if len(r) == n]
    for c in range(n):
        h = bersih(header[c]) if c < len(header) else ""
        if re.fullmatch(r"No\.?", h):
            jenis.append("c")
            continue
        vals = [bersih(r[c]) for r in rows if bersih(r[c]) not in ("", "-", "--", "–")]
        num = [v for v in vals if len(v) <= 22 and ANGKA.match(v)]
        if len(vals) >= 2 and len(num) >= 0.75 * len(vals):
            pendek = all(len(v) <= 6 and "Rp" not in v for v in num)
            jenis.append("c" if pendek else "r")
        else:
            jenis.append("l")
    return jenis


PREF = {"l": r">{\raggedright\arraybackslash}", "r": r">{\raggedleft\arraybackslash}", "c": r">{\centering\arraybackslash}"}
stat = {"tabel": 0, "r": 0, "c": 0}
for f in ["BAB_01", "BAB_02", "BAB_03", "BAB_04", "BAB_05", "BAB_06", "BAB_07", "LAMPIRAN"]:
    s = baca(f"Isi_Laporan/{f}.tex")
    out, pos = [], 0
    for m in re.finditer(r"\\begin\{longtable\}\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}", s):
        spec = m.group(1)
        if ">{" in spec:
            continue
        kol = re.findall(r"p\{\\dimexpr [^}]*\}", spec)
        if not kol or not spec.startswith("|p{"):
            continue
        akhir = s.index(r"\end{longtable}", m.end())
        badan = s[m.end():akhir]
        hm = re.search(r"\\rowcolor\[gray\]\{0\.92\}\s*(.*?)\\\\", badan, re.S)
        header = re.split(r"(?<!\\)&", hm.group(1)) if hm else []
        isi = badan.split(r"\endhead", 1)[-1]
        jenis = kolom_jenis(isi, header, len(kol))
        spec_baru = "|" + "|".join(PREF[j] + k for j, k in zip(jenis, kol)) + "|"
        out.append(s[pos:m.start()] + r"\begin{longtable}{" + spec_baru + "}")
        pos = m.end()
        stat["tabel"] += 1
        stat["r"] += jenis.count("r")
        stat["c"] += jenis.count("c")
    s = "".join(out) + s[pos:]
    s = s.replace(r"\rowcolor[gray]{0.92}", r"\rowcolor[gray]{0.82}")
    tulis(f"Isi_Laporan/{f}.tex", s)
print("tabel:", stat)

m = baca("Main/main.tex")
if "arrayrulewidth" not in m:
    m = ganti(m, "\\usepackage{array}\n", "\\usepackage{array}\n% Garis tabel lebih tegas (revisi pembimbing 20 Nov 2026)\n\\setlength{\\arrayrulewidth}{0.7pt}\n")
    tulis("Main/main.tex", m)
print("ok")
