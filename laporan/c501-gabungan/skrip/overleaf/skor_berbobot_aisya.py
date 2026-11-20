"""Tabel penilaian kualitatif bagian Aisya -> matriks keputusan berbobot skor 1--5 (format Zhafran, Subbab 3.6).
  Tabel 1.9 (tab:a-1-2) enam alternatif S1--S6, dan tab:a-3-2 platform penyimpanan/dashboard.
Pemakaian: python skor_berbobot_aisya.py <folder Isi_Laporan> [merah]
"""
import os, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
R = (lambda t: "\\textcolor{red}{" + t + "}") if MERAH else (lambda t: t)


def kol(lebar, rata):
    return "|".join(">{%s\\arraybackslash}p{\\dimexpr %.4f\\linewidth-2\\tabcolsep-1.2pt\\relax}" % (r, w)
                    for w, r in zip(lebar, rata))


def tabel(ukuran, lebar, rata, caption, label, kepala, baris):
    h = "\\rowcolor[gray]{0.82} " + " & ".join("\\textbf{%s}" % R(k) for k in kepala) + " \\\\ \\hline"
    out = ["\\begingroup\\%s\\renewcommand{\\arraystretch}{1.2}" % ukuran,
           "\\begin{longtable}{|" + kol(lebar, rata) + "|}",
           "\\caption{%s}\\label{%s}\\\\" % (R(caption), label), "\\hline", h, "\\endfirsthead", "\\hline", h, "\\endhead"]
    for b in baris:
        tebal = b[0].startswith("*")
        sel = [b[0].lstrip("*")] + list(b[1:])
        out.append(" & ".join(("\\textbf{%s}" % R(s)) if tebal else R(s) for s in sel) + " \\\\ \\hline")
    out += ["\\end{longtable}", "\\endgroup"]
    return out


def skor(bobot, nilai):
    return sum(w * v for w, v in zip(bobot, nilai))


def f2(x):
    return ("%.2f" % x).replace(".", ",")


# ---------------------------------------------------------------- Tabel 1.9
KRIT1 = [("Efektivitas teknis", 0.30), ("Ekonomi", 0.25), ("Keselamatan", 0.25), ("Sosial / kepraktisan", 0.20)]
ALT1 = ["S1 Tambah baterai", "S2 Kurangi modul surya", "S3 Ekspor ke jaringan", "S4 Timer statis",
        "S5 Pengalihan beban IoT", "S6 Diverter PV komersial"]
#        teknis ekonomi keselamatan sosial
S1V = {"S1": (5, 1, 4, 5), "S2": (2, 1, 5, 3), "S3": (3, 1, 2, 4), "S4": (2, 1, 2, 2), "S5": (5, 4, 4, 4), "S6": (3, 2, 5, 5)}
w1 = [w for _, w in KRIT1]
tot1 = {k: skor(w1, v) for k, v in S1V.items()}
assert max(tot1, key=tot1.get) == "S5"
baris1 = []
for i, (nama, w) in enumerate(KRIT1):
    baris1.append(["%s (%s)" % (nama, f2(w))] + [str(S1V["S%d" % (j + 1)][i]) for j in range(6)])
baris1.append(["*Skor terbobot"] + [f2(tot1["S%d" % (j + 1)]) for j in range(6)])

bab1 = [
    "\\subsection{" + R("Matriks Keputusan Berbobot per Parameter Ukur") + "}\\label{sec:1.5.3}",
    "",
    R("Tabel~\\ref{tab:a-1-2} menilai keenam alternatif pada empat parameter ukur yang sama dengan C-251 memakai matriks keputusan berbobot dengan skor 1--5, sama dengan matriks pada Subbab~\\ref{sec:3.6}. Skor 1 berarti alternatif sangat tidak memenuhi kriteria, skor 3 cukup, dan skor 5 sangat memenuhi. Bobot terbesar (0,30) diberikan pada efektivitas teknis karena tujuan utama adalah menyerap surplus PV; ekonomi dan keselamatan masing-masing 0,25; sosial dan kepraktisan 0,20. Skor ekonomi diturunkan dari payback pada Tabel~\\ref{tab:a-1-1}, sedangkan skor efektivitas teknis S5 memakai hasil simulasi \\textit{replay}."),
    "",
] + tabel("footnotesize", [0.28] + [0.12] * 6, ["\\raggedright"] + ["\\centering"] * 6,
          "Matriks keputusan berbobot alternatif solusi menurut parameter ukur", "tab:a-1-2",
          ["Kriteria (bobot)"] + ALT1, baris1) + [
    "\\begin{equation}\\label{eq:a-1-13}",
    R("(0{,}30 \\times 5) + (0{,}25 \\times 4) + (0{,}25 \\times 4) + (0{,}20 \\times 4) = 4{,}30"),
    "\\end{equation}",
    R("S5 memperoleh skor terbobot tertinggi (4,30), disusul S1 (3,75) dan S6 (3,65). Dasar skornya sebagai berikut."),
    "\\begin{itemize}",
    "\\item " + R("\\textbf{Efektivitas teknis.} S1 dan S5 bernilai 5 karena dapat menyerap hampir seluruh kurtailmen (S5: 34,8 dari 36,2 kWh/bulan pada simulasi). S6 bernilai 3 karena hanya melayani satu beban. S3 bernilai 3 karena energi hanya tersalur bila ekspor legal dan diizinkan. S2 menurunkan puncak sekaligus produksi, dan S4 buta cuaca serta kondisi aki, sehingga keduanya bernilai 2."),
    "\\item " + R("\\textbf{Ekonomi.} S5 bernilai 4: modal kembali sekitar 21 bulan dan tetap dalam umur pakai 96 bulan bila kurtailmen terjadi lebih dari 3,1 bulan per tahun. S6 bernilai 2 karena payback 148 bulan melewati umur pakainya. S1 ($\\geq$ 230 bulan), S2 (rugi netto), S3 (tidak diperhitungkan dalam tagihan), dan S4 (biaya penggantian aki lebih besar daripada manfaat) bernilai 1."),
    "\\item " + R("\\textbf{Keselamatan.} S2 dan S6 (bersertifikat) bernilai 5. S1 bernilai 4 karena tidak menambah sirkuit AC baru, tetapi menambah bank aki. S5 bernilai 4: kanal AUTO dilindungi proteksi tegangan rendah, kanal MANUAL dilindungi pemutus keras, relai 30 A berisolasi optokopler, dan sirkuit dilindungi MCB rumah sesuai PUIL 2011, tetapi modul belum bersertifikat. S3 (perlu izin dan proteksi \\textit{anti-islanding}) dan S4 (tanpa proteksi) bernilai 2."),
    "\\item " + R("\\textbf{Sosial dan kepraktisan.} S1 dan S6 bernilai 5 karena tidak mengubah kebiasaan penghuni dan siap pakai. S3 bernilai 4. S5 bernilai 4 karena tersedia kendali manual dan pemantauan dari jarak jauh, tetapi penghuni perlu mengenal \\textit{dashboard}. S2 bernilai 3, dan S4 bernilai 2 karena jadwalnya harus disetel ulang secara manual."),
    "\\end{itemize}",
    R("S5 juga satu-satunya alternatif yang dapat dikembangkan untuk beban jamak serta dipantau dari jarak jauh. Namun keunggulannya tidak bersandar pada penghematan tagihan; alasannya dirinci pada Subbab~\\ref{sec:1.5.5}."),
    "",
    "",
]

# ---------------------------------------------------------------- tab:a-3-2
KRIT3 = [("Keamanan \\& hak akses per peran", 0.25), ("Kendali manual realtime \\& integrasi MQTT", 0.25),
         ("Biaya operasional", 0.15), ("Kemudahan pengembangan \\& pemeliharaan", 0.15),
         ("Penyimpanan riwayat", 0.10), ("Fleksibilitas tampilan", 0.10)]
#                 TS  NR  FB
S3V = [(2, 3, 5), (1, 4, 5), (5, 2, 5), (5, 2, 3), (3, 5, 4), (2, 3, 5)]
w3 = [w for _, w in KRIT3]
tot3 = [skor(w3, [r[k] for r in S3V]) for k in range(3)]
assert tot3[2] == max(tot3)
baris3 = [["%s (%s)" % (n, f2(w))] + [str(v) for v in S3V[i]] for i, (n, w) in enumerate(KRIT3)]
baris3.append(["*Skor terbobot"] + [f2(t) for t in tot3])

intro3 = R("Tabel~\\ref{tab:a-3-1} membandingkan ketiga platform berdasarkan sifat masing-masing, lalu Tabel~\\ref{tab:a-3-2} menilainya terhadap kebutuhan di awal subbab dengan matriks keputusan berbobot berskor 1--5, sama dengan matriks pada Subbab~\\ref{sec:3.6}. Keamanan dan kendali manual diberi bobot terbesar (masing-masing 0,25) karena berkaitan langsung dengan keselamatan beban.")

bab3 = tabel("small", [0.4185, 0.1859, 0.1859, 0.2096], ["\\raggedright"] + ["\\centering"] * 3,
             "Matriks keputusan berbobot platform penyimpanan dan dashboard", "tab:a-3-2",
             ["Kriteria (bobot)", "ThingSpeak", "Node-RED", "Firebase + kustom"], baris3) + [
    "\\begin{equation}\\label{eq:a-3-1}",
    R("(0{,}25 \\times 5) + (0{,}25 \\times 5) + (0{,}15 \\times 5) + (0{,}15 \\times 3) + (0{,}10 \\times 4) + (0{,}10 \\times 5) = 4{,}60"),
    "\\end{equation}",
    R("Firebase dengan \\textit{dashboard} kustom memperoleh skor tertinggi (4,60), jauh di atas Node-RED (3,15) dan ThingSpeak (2,75). ThingSpeak paling mudah disiapkan dan gratis, tetapi tidak memiliki hak akses per peran maupun kendali kanal. Node-RED unggul dalam penyimpanan riwayat karena basis datanya milik sendiri, tetapi memerlukan server yang menyala 24 jam beserta biaya dan perawatannya. Firebase hanya kalah pada kemudahan pengembangan, karena aplikasi webnya harus ditulis sendiri. Firebase dengan \\textit{dashboard} web kustom karena itu dipilih dengan justifikasi berikut."),
]


def ganti_wilayah(L, awal, akhir, baru, ikut_akhir):
    a = next(k for k, s in enumerate(L) if awal in s)
    b = next(k for k in range(a + 1, len(L)) if akhir in L[k])
    return L[:a] + baru + L[b + (1 if ikut_akhir else 0):]


p = os.path.join(D, "BAB_01.tex")
L = open(p, encoding="utf-8").read().split("\n")
L = ganti_wilayah(L, "\\label{sec:1.5.3}", "\\setcounter{subsection}{3}", bab1, False)
open(p, "w", encoding="utf-8", newline="\n").write("\n".join(L))

p = os.path.join(D, "BAB_03.tex")
L = open(p, encoding="utf-8").read().split("\n")
k = next(k for k, s in enumerate(L) if "merangkum penilaian kualitatifnya" in s)
L[k] = intro3
a = next(k for k, s in enumerate(L) if "\\label{tab:a-3-2}" in s) - 2   # baris \begingroup
assert L[a].startswith("\\begingroup")
b = next(k for k in range(a, len(L)) if "dipilih dengan justifikasi berikut" in L[k])
L = L[:a] + bab3 + L[b + 1:]
open(p, "w", encoding="utf-8", newline="\n").write("\n".join(L))
print("Tabel 1.9:", {k: f2(v) for k, v in tot1.items()})
print("Tabel 3.x:", [f2(t) for t in tot3])
