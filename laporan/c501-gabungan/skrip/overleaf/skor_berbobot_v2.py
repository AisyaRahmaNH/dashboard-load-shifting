"""Matriks keputusan berbobot skor 1--5 format Zhafran (rubrik + matriks + persamaan + pembahasan), basis zip (3)(3).
  Bab 1: Tabel 1.9 (tab:a-1-2) S1--S6 + rubrik tab:a-1-2r.
  Bab 3: tabel kualitatif tab:a-3-2 di 3.4.4 dihapus; matriks platform penyimpanan/dashboard menjadi Subbab 3.6.4
         (rubrik tab:a-3-2r + matriks tab:a-3-2); Justifikasi -> 3.6.5, Perbedaan -> 3.6.6.
Pemakaian: python skor_berbobot_v2.py <folder Isi_Laporan> [merah]
"""
import os, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
R = (lambda t: "\\textcolor{red}{" + t + "}") if MERAH else (lambda t: t)


def kol(lebar, rata):
    return "|".join(">{%s\\arraybackslash}p{\\dimexpr %.4f\\linewidth-2\\tabcolsep-1.2pt\\relax}" % (r, w)
                    for w, r in zip(lebar, rata))


def kepala_tabel(ukuran, lebar, rata, caption, label, kepala):
    h = "\\rowcolor[gray]{0.82} " + " & ".join("\\textbf{%s}" % R(k) for k in kepala) + " \\\\ \\hline"
    return ["\\begingroup\\%s\\renewcommand{\\arraystretch}{1.2}" % ukuran,
            "\\begin{longtable}{|" + kol(lebar, rata) + "|}",
            "\\caption{%s}\\label{%s}\\\\" % (R(caption), label), "\\hline", h, "\\endfirsthead", "\\hline", h, "\\endhead"]


def tabel(ukuran, lebar, rata, caption, label, kepala, baris):
    out = kepala_tabel(ukuran, lebar, rata, caption, label, kepala)
    for b in baris:
        tebal = b[0].startswith("*")
        sel = [b[0].lstrip("*")] + list(b[1:])
        out.append(" & ".join(("\\textbf{%s}" % R(s)) if tebal else R(s) for s in sel) + " \\\\ \\hline")
    return out + ["\\end{longtable}", "\\endgroup"]


def rubrik(caption, label, isi):
    out = kepala_tabel("small", [0.10, 0.90], ["\\centering", "\\raggedright"], caption, label, ["Skor", "Definisi"])
    for (nama, w), defs in isi:
        out.append("\\rowcolor[gray]{0.93} \\multicolumn{2}{|l|}{\\textbf{%s}} \\\\ \\hline" % R("%s (bobot %s)" % (nama, f2(w))))
        for sk, d in zip((5, 4, 3, 2, 1), defs):
            out.append("%s & %s \\\\ \\hline" % (R(str(sk)), R(d)))
    return out + ["\\end{longtable}", "\\endgroup"]


def skor(bobot, nilai):
    return sum(w * v for w, v in zip(bobot, nilai))


def f2(x):
    return ("%.2f" % x).replace(".", ",")


def persamaan(label, bobot, nilai, total):
    suku = " + ".join("(%s \\times %d)" % (f2(w).replace(",", "{,}"), v) for w, v in zip(bobot, nilai))
    return ["\\begin{equation}\\label{%s}" % label, R(suku + " = " + f2(total).replace(",", "{,}")), "\\end{equation}"]


# ================================================================ Bab 1, Tabel 1.9
KRIT1 = [("Efektivitas teknis", 0.30), ("Ekonomi", 0.25), ("Keselamatan", 0.25), ("Sosial dan kepraktisan", 0.20)]
RUB1 = [
    ["Menyerap hampir seluruh kurtailmen ($\\geq$ 90 \\%) tanpa efek samping",
     "Menyerap sebagian besar kurtailmen, tetapi bergantung pada syarat di luar alat",
     "Hanya menyerap sebagian kurtailmen (satu beban) atau bergantung pada izin pihak lain",
     "Mengurangi kurtailmen dengan efek samping, misalnya produksi ikut turun atau beban menyala tanpa surplus",
     "Tidak mengurangi kurtailmen"],
    ["Modal kembali dalam 12 bulan atau kurang",
     "Modal kembali dalam umur pakai",
     "Modal kembali dalam umur pakai hanya pada skenario terbaik",
     "Modal kembali setelah umur pakai habis, paling lama 1,5 kali umur pakai",
     "Modal tidak kembali, manfaat bersih negatif, atau payback lebih dari 1,5 kali umur pakai"],
    ["Tidak menambah risiko listrik baru, atau perangkatnya bersertifikat",
     "Menambah perangkat atau energi tersimpan baru yang dilengkapi proteksi, tetapi belum bersertifikat",
     "Menambah risiko kecil yang dapat dikendalikan dengan prosedur",
     "Memerlukan izin dan proteksi khusus, atau berjalan tanpa proteksi",
     "Membahayakan sistem atau penghuni"],
    ["Tidak mengubah kebiasaan penghuni dan siap pakai",
     "Praktis, tetapi penghuni perlu mengenal fitur atau prosedur baru",
     "Mengurangi kenyamanan atau kemampuan sistem",
     "Perlu penyetelan ulang manual secara berkala",
     "Tidak dapat diterima penghuni"],
]
ALT1 = ["S1 Tambah baterai", "S2 Kurangi modul surya", "S3 Ekspor ke jaringan", "S4 Timer statis",
        "S5 Pengalihan beban IoT", "S6 Diverter PV komersial"]
S1V = {"S1": (5, 1, 4, 5), "S2": (2, 1, 5, 3), "S3": (3, 1, 2, 4), "S4": (2, 1, 2, 2), "S5": (5, 4, 4, 4), "S6": (3, 2, 5, 5)}
w1 = [w for _, w in KRIT1]
tot1 = {k: skor(w1, v) for k, v in S1V.items()}
assert max(tot1, key=tot1.get) == "S5"
baris1 = [["%s (%s)" % (n, f2(w))] + [str(S1V["S%d" % (j + 1)][i]) for j in range(6)] for i, (n, w) in enumerate(KRIT1)]
baris1.append(["*Skor terbobot"] + [f2(tot1["S%d" % (j + 1)]) for j in range(6)])

bab1 = [
    "\\subsection{" + R("Matriks Keputusan Berbobot per Parameter Ukur") + "}\\label{sec:1.5.3}",
    "",
    R("Tabel~\\ref{tab:a-1-2} menilai keenam alternatif pada empat parameter ukur yang sama dengan C-251 memakai matriks keputusan berbobot dengan skor 1--5, sama dengan matriks pada Subbab~\\ref{sec:3.6}. Bobot terbesar (0,30) diberikan pada efektivitas teknis karena tujuan utama adalah menyerap surplus PV; ekonomi dan keselamatan masing-masing 0,25; sosial dan kepraktisan 0,20. Skor setiap alternatif mengikuti rubrik pada Tabel~\\ref{tab:a-1-2r}, sehingga setiap angka dapat ditelusuri dasarnya. Skor ekonomi diturunkan dari payback pada Tabel~\\ref{tab:a-1-1}, sedangkan skor efektivitas teknis S5 memakai hasil simulasi \\textit{replay}."),
    "",
] + rubrik("Rubrik penilaian alternatif solusi", "tab:a-1-2r", list(zip(KRIT1, RUB1))) + [""] + \
    tabel("footnotesize", [0.28] + [0.12] * 6, ["\\raggedright"] + ["\\centering"] * 6,
          "Matriks keputusan berbobot alternatif solusi menurut parameter ukur", "tab:a-1-2",
          ["Kriteria (bobot)"] + ALT1, baris1) + \
    persamaan("eq:a-1-13", w1, S1V["S5"], tot1["S5"]) + [
    R("S5 memperoleh skor terbobot tertinggi (4,30), disusul S1 (3,75) dan S6 (3,65). Dasar skornya sebagai berikut."),
    "\\begin{itemize}",
    "\\item " + R("\\textbf{Efektivitas teknis.} S1 dan S5 bernilai 5 karena dapat menyerap hampir seluruh kurtailmen (S5: 34,8 dari 36,2 kWh/bulan pada simulasi). S6 bernilai 3 karena hanya melayani satu beban. S3 bernilai 3 karena energi hanya tersalur bila ekspor legal dan diizinkan. S2 menurunkan puncak sekaligus produksi, dan S4 buta terhadap kondisi aki, sehingga keduanya bernilai 2."),
    "\\item " + R("\\textbf{Ekonomi.} S5 bernilai 4: modal kembali sekitar 21 bulan dan tetap dalam umur pakai 96 bulan bila kurtailmen terjadi lebih dari 3,1 bulan per tahun. S6 bernilai 2 karena payback 148 bulan melewati umur pakainya (120 bulan). S1 ($\\geq$ 230 bulan, hampir dua kali umur pakai), S2 (rugi netto), S3 (tidak diperhitungkan dalam tagihan), dan S4 (biaya penggantian aki lebih besar daripada manfaat) bernilai 1."),
    "\\item " + R("\\textbf{Keselamatan.} S2 dan S6 (bersertifikat) bernilai 5. S1 bernilai 4 karena menambah bank aki walaupun tidak menambah sirkuit AC baru. S5 bernilai 4: kanal AUTO dilindungi proteksi tegangan rendah, kanal MANUAL dilindungi pemutus keras, relai 30 A berisolasi optokopler, dan sirkuit dilindungi MCB rumah sesuai PUIL 2011, tetapi modul belum bersertifikat. S3 (perlu izin dan proteksi \\textit{anti-islanding}) dan S4 (tanpa proteksi) bernilai 2."),
    "\\item " + R("\\textbf{Sosial dan kepraktisan.} S1 dan S6 bernilai 5 karena tidak mengubah kebiasaan penghuni dan siap pakai. S3 bernilai 4 karena memerlukan pengurusan izin. S5 bernilai 4 karena tersedia kendali manual dan pemantauan dari jarak jauh, tetapi penghuni perlu mengenal \\textit{dashboard}. S2 bernilai 3 karena mengurangi kemampuan sistem pada hari mendung, dan S4 bernilai 2 karena jadwalnya harus disetel ulang secara manual."),
    "\\end{itemize}",
    R("S5 juga satu-satunya alternatif yang dapat dikembangkan untuk beban jamak serta dipantau dari jarak jauh. Namun, keunggulannya tidak bersandar pada penghematan tagihan; alasannya dirinci pada Subbab~\\ref{sec:1.5.5}."),
    "",
    "",
]

# ================================================================ Bab 3, platform penyimpanan dan dashboard
KRIT3 = [("Keamanan dan hak akses per peran", 0.25), ("Kendali manual \\textit{real-time} dan integrasi MQTT", 0.25),
         ("Biaya operasional", 0.15), ("Kemudahan pengembangan dan pemeliharaan", 0.15),
         ("Penyimpanan riwayat", 0.10), ("Fleksibilitas tampilan", 0.10)]
RUB3 = [
    ["Hak akses per peran ditegakkan di server secara bawaan",
     "Hak akses per peran tersedia, tetapi perlu konfigurasi tambahan yang sudah teruji",
     "Pembatasan per peran harus disusun sendiri dan belum teruji",
     "Hanya kunci API atau kanal privat tanpa pemisahan peran",
     "Tanpa pengamanan akses"],
    ["Kendali kanal dua arah langsung melalui MQTT dan dibatasi per peran",
     "Kendali kanal melalui MQTT tersedia, tetapi tanpa pembatasan peran bawaan",
     "Kendali tersedia, tetapi dengan jeda atau melalui perantara tambahan",
     "Hanya pemantauan dengan kendali sangat terbatas",
     "Tidak ada kendali kanal"],
    ["Rp0 dalam kuota gratis yang jauh di atas kebutuhan",
     "Gratis, tetapi kuotanya mendekati kebutuhan",
     "Biaya berlangganan kecil",
     "Memerlukan server berbayar atau perangkat yang menyala 24 jam",
     "Biaya tinggi"],
    ["Siap pakai tanpa pemrograman dan tanpa server",
     "Sedikit konfigurasi dan tanpa server",
     "Aplikasi harus ditulis sendiri, tetapi tanpa server yang dirawat",
     "Server, broker, dan basis data harus dirawat sendiri",
     "Seluruh infrastruktur harus dikembangkan dan dirawat sendiri"],
    ["Tanpa batas praktis karena basis datanya milik sendiri",
     "Leluasa dalam kuota yang jauh di atas kebutuhan",
     "Dibatasi kuota pesan atau selang minimum",
     "Riwayat sangat terbatas",
     "Tanpa riwayat"],
    ["Tampilan dapat dirancang bebas",
     "Komponen baku yang dapat dikustomisasi luas",
     "Simpul \\textit{dashboard} baku dengan kustomisasi terbatas",
     "Grafik baku per kolom data",
     "Tanpa tampilan"],
]
S3V = [(2, 3, 5), (1, 4, 5), (5, 2, 5), (5, 2, 3), (3, 5, 4), (2, 3, 5)]
w3 = [w for _, w in KRIT3]
tot3 = [skor(w3, [r[k] for r in S3V]) for k in range(3)]
assert tot3[2] == max(tot3)
baris3 = [["%s (%s)" % (n, f2(w))] + [str(v) for v in S3V[i]] for i, (n, w) in enumerate(KRIT3)]
baris3.append(["*Skor terbobot"] + [f2(t) for t in tot3])

sub364 = [
    "\\setcounter{subsection}{3}",
    "",
    "\\subsection{" + R("Matriks Keputusan Platform Penyimpanan dan \\textit{Dashboard}") + "}\\label{sec:3.6.4}",
    "",
    R("Matriks keputusan berbobot untuk platform penyimpanan dan \\textit{dashboard} disusun dengan enam kriteria yang diturunkan dari kebutuhan pada Subbab~\\ref{sec:3.4} dan skor 1--5. Keamanan dan kendali manual diberi bobot terbesar (masing-masing 0,25) karena perintah dari \\textit{dashboard} menggerakkan relai beban 230 V, sehingga hanya pengguna berwenang yang boleh mengendalikannya. Biaya dan kemudahan pengembangan diberi bobot 0,15 karena berkaitan dengan anggaran dan jadwal, sedangkan riwayat dan tampilan diberi bobot 0,10. Skor setiap platform mengikuti rubrik pada Tabel~\\ref{tab:a-3-2r}."),
    "",
] + rubrik("Rubrik penilaian platform penyimpanan dan \\textit{dashboard}", "tab:a-3-2r", list(zip(KRIT3, RUB3))) + [""] + \
    tabel("small", [0.4185, 0.1859, 0.1859, 0.2097], ["\\raggedright"] + ["\\centering"] * 3,
          "Matriks keputusan berbobot platform penyimpanan dan \\textit{dashboard}", "tab:a-3-2",
          ["Kriteria (bobot)", "ThingSpeak", "Node-RED", "Firebase + kustom"], baris3) + \
    persamaan("eq:a-3-1", w3, [r[2] for r in S3V], tot3[2]) + [
    R("Firebase dengan \\textit{dashboard} kustom memperoleh skor tertinggi (4,60), jauh di atas Node-RED (3,15) dan ThingSpeak (2,75). ThingSpeak paling mudah disiapkan dan gratis, tetapi tidak memiliki hak akses per peran maupun kendali kanal. Node-RED unggul dalam penyimpanan riwayat karena basis datanya milik sendiri, tetapi memerlukan server yang menyala 24 jam beserta biaya dan perawatannya. Firebase hanya kalah pada kemudahan pengembangan, karena aplikasi webnya harus ditulis sendiri."),
    "",
    "",
]


def ganti_wilayah(L, awal, akhir, baru, ikut_akhir):
    a = next(k for k, s in enumerate(L) if awal in s)
    b = next(k for k in range(a + 1, len(L)) if akhir in L[k])
    return L[:a] + baru + L[b + (1 if ikut_akhir else 0):]


# ---- Bab 1
p = os.path.join(D, "BAB_01.tex")
L = open(p, encoding="utf-8").read().split("\n")
L = ganti_wilayah(L, "\\label{sec:1.5.3}", "\\setcounter{subsection}{3}", bab1, False)
open(p, "w", encoding="utf-8", newline="\n").write("\n".join(L))

# ---- Bab 3
p = os.path.join(D, "BAB_03.tex")
s = open(p, encoding="utf-8").read()
lama_intro = ("Tabel~\\ref{tab:a-3-1} membandingkan ketiga platform berdasarkan sifat masing-masing, lalu Tabel~\\ref{tab:a-3-2} merangkum penilaian kualitatifnya terhadap kebutuhan di awal subbab.")
assert s.count(lama_intro) == 1
s = s.replace(lama_intro, R("Tabel~\\ref{tab:a-3-1} membandingkan ketiga platform berdasarkan sifat masing-masing.") if MERAH else
              "Tabel~\\ref{tab:a-3-1} membandingkan ketiga platform berdasarkan sifat masing-masing.")
L = s.split("\n")
a = next(k for k, x in enumerate(L) if "\\label{tab:a-3-2}" in x) - 2
assert L[a].startswith("\\begingroup"), L[a]
b = next(k for k in range(a, len(L)) if L[k].startswith("\\endgroup"))
L = L[:a] + (["% [DIHAPUS] tabel penilaian kualitatif; diganti matriks berbobot skor 1--5 pada Subbab 3.6.4"] if MERAH else []) + L[b + 1:]
s = "\n".join(L)
lama_rujuk = "Pemilihan platform penyimpanan dan \\textit{dashboard} yang dipakai pada alat dibahas pada Subbab~\\ref{sec:3.6}."
assert s.count(lama_rujuk) == 1
s = s.replace(lama_rujuk, "Pemilihan platform penyimpanan dan \\textit{dashboard} yang dipakai pada alat dibahas pada Subbab~" + R("\\ref{sec:3.6.4}") + ".")
# subbab baru 3.6.4 sebelum Justifikasi; penomoran berikutnya bergeser
lama_j = "\\setcounter{subsection}{3}\n\n\\subsection{Justifikasi Pemilihan Metode}\\label{sec:3.6.4}"
assert s.count(lama_j) == 1, "penanda Justifikasi"
s = s.replace(lama_j, "\n".join(sub364) + "\n\\setcounter{subsection}{4}\n\n\\subsection{Justifikasi Pemilihan Metode}\\label{sec:3.6.5}")
lama_p = "\\setcounter{subsection}{4}\n\n\\subsection{Perbedaan Metode Terimplementasi dengan C-251}\\label{sec:3.6.5}"
assert s.count(lama_p) == 1, "penanda Perbedaan"
s = s.replace(lama_p, "\\setcounter{subsection}{5}\n\n\\subsection{Perbedaan Metode Terimplementasi dengan C-251}\\label{sec:3.6.6}")
for lama, baru in (("kedua matriks keputusan", R("ketiga matriks keputusan")),
                   ("Platform ini paling sesuai dengan kebutuhan pada Subbab~\\ref{sec:3.4} (Tabel~\\ref{tab:a-3-2}).",
                    R("Platform ini memperoleh skor tertinggi pada Tabel~\\ref{tab:a-3-2} (4,60) dan paling sesuai dengan kebutuhan pada Subbab~\\ref{sec:3.4}."))):
    assert s.count(lama) == 1, lama
    s = s.replace(lama, baru)
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("Tabel 1.9:", {k: f2(v) for k, v in tot1.items()})
print("Tabel 3.x:", [f2(t) for t in tot3])
