r"""Revisi di atas unduhan Overleaf "(3) (2)" (20 Nov 2026, sore):
1. Bab 1 sepenuhnya memakai metode hari referensi tanpa menyebut "Metode A/B" (juga Bab 6, 7, Lampiran A).
2. Subbab 1.5.5: langkah-langkah perhitungan payback diganti flowchart (fig/a_alur_payback.png); judul "Langkah 1-4"
   dihapus, "Langkah 3b/4" menjadi judul frasa benda; catatan internal tim dihapus.
3. Bab 6: "kembali modal dalam +-12 bulan" dibetulkan menjadi +-21 bulan (sesuai 1.001.910 / 47.609).
4. Nama alternatif di Tabel 1.8, 1.9, dan judul S1-S6 diseragamkan (sama dengan grafik a_01).
5. main.tex garis tabel 0,7 pt; Intisari satu paragraf dan Ringkasan Eksekutif baru disalin dari berkas siap pakai.
Keluaran: versi bersih ke <T>, versi merah ke <M>.
"""
import os
import re
import sys

T, M, INTI, RING = sys.argv[1:5]
FILES = ["Isi_Laporan/BAB_01.tex", "Isi_Laporan/BAB_06.tex", "Isi_Laporan/BAB_07.tex", "Isi_Laporan/LAMPIRAN.tex", "Main/main.tex"]
B = {f: open(os.path.join(T, f), encoding="utf-8").read().replace("\r\n", "\n") for f in FILES}
R = dict(B)
RED = lambda s: "\\textcolor{red}{" + s + "}"


def ganti(f, lama, baru, red=None, wajib=True):
    n = B[f].count(lama)
    if n == 0 and not wajib:
        print("  (lewati, tidak ada)", f, lama[:60])
        return
    assert n == 1, (f, n, lama[:90])
    B[f] = B[f].replace(lama, baru)
    R[f] = R[f].replace(lama, red if red is not None else RED(baru))


B1 = "Isi_Laporan/BAB_01.tex"
# ------------------------------------------------------------------ 1. satu metode
for lama, baru in (
    ("dengan Metode B yang memakai profil hari cerah 8 Juli 2026 sebagai acuan potensi", "dengan metode hari referensi, yang memakai profil hari cerah 8 Juli 2026 sebagai acuan potensi"),
    ("menurut Metode B (profil hari referensi 8 Juli 2026), sama dengan Subbab 1.1.2; Metode A memberi 28,5 kWh.", "menurut metode hari referensi (profil 8 Juli 2026), sama dengan Subbab 1.1.2."),
    ("berbeda dari Metode B; yang dipakai dari simulasi hanya rasio serapannya, lalu diterapkan pada 36,19 kWh Metode B", "berbeda dari hasil Subbab 1.1.2; yang dipakai dari simulasi hanya rasio serapannya, lalu diterapkan pada 36,19 kWh hasil Subbab 1.1.2"),
    ("(36,19 kWh per bulan menurut Metode B)", "(36,19 kWh per bulan, Subbab 1.1.2)"),
    ("yang dibutuhkan Metode B sebagai profil referensi", "yang dibutuhkan sebagai profil referensi"),
    (r"96,2 \% $\times$ Metode B", r"96,2 \% $\times$ 36,2 kWh"),
):
    ganti(B1, lama, baru)
for lama, baru in (("Kurtailmen 3 bulan/tahun, Metode B &", "Kurtailmen 3 bulan/tahun &"), ("Kurtailmen 6 bulan/tahun, Metode B &", "Kurtailmen 6 bulan/tahun &"),
                   ("Kurtailmen 9 bulan/tahun, Metode B &", "Kurtailmen 9 bulan/tahun &"),
                   (r"\textbf{12 bulan/tahun, Metode B (dasar)} &", r"\textbf{12 bulan/tahun (dasar)} &"),
                   (r"Energi PV terbuang, Metode B (dasar) & \textbf{36,2 kWh}", r"Energi PV terbuang & \textbf{36,2 kWh}")):
    sel = baru.split(" &")[0]
    ganti(B1, lama, baru, red=RED(sel) + " &" + baru[len(sel) + 2:])
for baris in ("12 bulan/tahun, Metode A (pembanding) & 28,5 & 27,4 & 36.970 & 27 bln \\\\ \\hline\n",
              "Energi PV terbuang, Metode A (pembanding) & 28,5 kWh & Rata-rata jam tidak penuh \\\\ \\hline\n"):
    ganti(B1, baris, "", red="% [DIHAPUS] " + baris.split("&")[0].strip() + "\n")
ganti("Isi_Laporan/BAB_06.tex", "Kurtailmen Juli 2026 (Metode B) &", "Kurtailmen Juli 2026 &", red=RED("Kurtailmen Juli 2026") + " &", wajib=False)
ganti("Isi_Laporan/BAB_06.tex", "Angka ini batas atas, karena memakai Metode B dan menganggap seluruh energi terserap menggantikan listrik PLN.",
      "Angka ini batas atas, karena menganggap seluruh energi terserap menggantikan listrik PLN.", wajib=False)
ganti("Isi_Laporan/BAB_07.tex", r"(5,2 \% potensi; Metode B)", r"(5,2 \% potensi PV)", wajib=False)
ganti("Isi_Laporan/LAMPIRAN.tex", r"36,19 kWh/bulan (Metode B, dasar); 28,53 kWh/bulan (Metode A, pembanding); 5,2 \% potensi PV",
      r"36,19 kWh/bulan; 5,2 \% potensi PV (metode hari referensi)", wajib=False)

# ------------------------------------------------------------------ 2. Subbab 1.5.5 -> flowchart
INTRO_LAMA = (r"Sesuai pembagian penulisan, subbab ini diringkas karena payback dengan angka baru tidak lagi menonjol. Langkah perhitungannya tetap dibuka agar setiap rupiah dapat ditelusuri dan agar terlihat pada kondisi apa S5 menjadi layak. Semua arus kas dinyatakan per bulan dengan basis Juli 2026.")
INTRO_BARU = (r"Alur perhitungan waktu pengembalian modal S5 ditunjukkan pada Gambar~\ref{fig:a-1-alurpb}. Perhitungan dimulai dari basis Juli 2026, lalu berturut-turut menghitung surplus terserap, manfaat bersih, \textit{payback} sederhana, dan arus kas terdiskonto. Apabila modal kembali dalam umur modul, perhitungan dilanjutkan dengan analisis sensitivitas dan batas kritis. Semua arus kas dinyatakan per bulan; komponennya dirangkum pada Tabel~\ref{tab:a-1-3}, arus kas terdiskonto pada Tabel~\ref{tab:a-1-4}, dan hasil sensitivitas pada Tabel~\ref{tab:a-1-5}.")
FIG = ("\n\n\\begin{figure}[!tbp]\n\\centering\n\\includegraphics[width=0.62\\linewidth,height=0.6\\textheight,keepaspectratio]{a_alur_payback.png}\n"
       "\\caption{Alur perhitungan waktu pengembalian modal S5}\\label{fig:a-1-alurpb}\n\\end{figure}")
FIG_RED = FIG.replace("\\caption{Alur", "\\caption{\\textcolor{red}{Alur").replace("modal S5}\\label", "modal S5}}\\label")
ganti(B1, INTRO_LAMA, INTRO_BARU + FIG, red=RED(INTRO_BARU) + "\n% [BARU] flowchart pengganti Langkah 1-4" + FIG_RED)
for lama, baru in ((r"\subjudul{Langkah 1 -- Komponen arus kas}", ""), (r"\subjudul{Langkah 2 -- Payback sederhana dan terdiskonto}", ""),
                   (r"\subjudul{Langkah 3 -- Analisis sensitivitas}", "")):
    ganti(B1, lama + "\n", baru, red="% [DIHAPUS, diganti flowchart] " + lama + "\n")
ganti(B1, r"\subjudul{Langkah 3b -- Alasan pemakaian bulan Juli 2026}", r"\subjudul{Alasan pemakaian bulan Juli 2026}",
      red=r"\subjudul{\textcolor{red}{Alasan pemakaian bulan Juli 2026}}")
ganti(B1, r"\subjudul{Langkah 4 -- Kedudukan alternatif S5 setelah koreksi angka}", r"\subjudul{Kedudukan alternatif S5 setelah koreksi angka}",
      red=r"\subjudul{\textcolor{red}{Kedudukan alternatif S5 setelah koreksi angka}}")
ganti(B1, "payback memanjang (lihat Langkah 3).", r"payback memanjang (Tabel~\ref{tab:a-1-5}).",
      red="payback memanjang " + RED(r"(Tabel~\ref{tab:a-1-5})") + ".")
ganti(B1, "dengan analisis sensitivitas pada Langkah 3 (2 sampai 12 bulan per tahun)", r"dengan analisis sensitivitas pada Tabel~\ref{tab:a-1-5} dan Gambar~\ref{fig:a-1-2} (2 sampai 12 bulan per tahun)")
ganti(B1, "skenario dengan bulan kurtailmen lebih sedikit pada Langkah 3", r"skenario dengan bulan kurtailmen lebih sedikit pada Tabel~\ref{tab:a-1-5}")
i = B1
s = B[B1]
a = s.index("Dampak ekonomi tersebut diuraikan lebih lanjut pada Bab 6.")
b = s.index("aturan konsistensi tim.", a) + len("aturan konsistensi tim.")
catatan = s[a:b]
ganti(B1, catatan, "Dampak ekonomi tersebut diuraikan lebih lanjut pada Bab 6.",
      red="Dampak ekonomi tersebut diuraikan lebih lanjut pada Bab 6. % [DIHAPUS] catatan internal tim tentang konsistensi angka")

# ------------------------------------------------------------------ 3. Bab 6 payback
ganti("Isi_Laporan/BAB_06.tex", r"diproyeksikan kembali modal dalam $\pm$12 bulan pada rumah studi kasus", r"diproyeksikan kembali modal dalam $\pm$21 bulan pada rumah studi kasus",
      red=r"diproyeksikan kembali modal dalam " + RED(r"$\pm$21 bulan") + " pada rumah studi kasus", wajib=False)

# ------------------------------------------------------------------ 4. nama alternatif (Tabel 1.8, 1.9, judul S1-S6)
for lama, baru in (
    ("S1 Tambah baterai 4,8 kWh & Rp12.000.000", "S1 Tambah baterai & Rp12.000.000"),
    ("S2 Kurangi 3 modul PV & $-$Rp1.050.000", "S2 Kurangi modul surya & $-$Rp1.050.000"),
    ("S5 Load shifting IoT (JDSS EMS) & Rp1.001.910", "S5 Pengalihan beban IoT & Rp1.001.910"),
    ("S6 Diverter komersial & Rp7.500.000", "S6 Diverter PV komersial & Rp7.500.000"),
    ("S1 Baterai & Baik:", "S1 Tambah baterai & Baik:"), ("S2 Kurangi PV & Sedang:", "S2 Kurangi modul surya & Sedang:"),
    ("S3 Ekspor & Baik bila legal", "S3 Ekspor ke jaringan & Baik bila legal"), ("S4 Timer & Buruk:", "S4 Timer statis & Buruk:"),
    ("S5 IoT & Baik:", "S5 Pengalihan beban IoT & Baik:"), ("S6 Diverter & Sedang:", "S6 Diverter PV komersial & Sedang:"),
):
    sel = baru.split(" &")[0]
    ganti(B1, lama, baru, red=RED(sel) + " &" + baru[len(sel) + 2:])
for lama, baru in ((r"\subjudul{S1 -- Ekspansi kapasitas baterai}", r"\subjudul{S1 -- Tambah baterai}"),
                   (r"\subjudul{S2 -- Pengurangan jumlah modul surya}", r"\subjudul{S2 -- Kurangi modul surya}"),
                   (r"\subjudul{S3 -- Ekspor kelebihan energi ke jaringan}", r"\subjudul{S3 -- Ekspor ke jaringan}"),
                   (r"\subjudul{S4 -- Timer statis atau mekanik}", r"\subjudul{S4 -- Timer statis}"),
                   (r"\subjudul{S5 -- Pengalihan beban otomatis berbasis IoT (JDSS EMS)}", r"\subjudul{S5 -- Pengalihan beban IoT (JDSS EMS)}")):
    ganti(B1, lama, baru, red=baru.replace(r"\subjudul{", r"\subjudul{\textcolor{red}{") + "}")

# ------------------------------------------------------------------ 5. main.tex
ganti("Main/main.tex", "\\usepackage{array}\n", "\\usepackage{array}\n% Garis tabel lebih tegas (revisi pembimbing 20 Nov 2026)\n\\setlength{\\arrayrulewidth}{0.7pt}\n",
      red="\\usepackage{array}\n% [BARU] Garis tabel lebih tegas (revisi pembimbing 20 Nov 2026)\n\\setlength{\\arrayrulewidth}{0.7pt}\n", wajib=False)

for f in FILES:
    assert not re.search(r"\bMetode [AB]\b", B[f]), f
    assert "Langkah" not in B[f] or f != B1 or "Langkah 1:" not in B[f], f
    open(os.path.join(T, f), "w", encoding="utf-8", newline="\n").write(B[f])
    os.makedirs(os.path.dirname(os.path.join(M, f)), exist_ok=True)
    open(os.path.join(M, f), "w", encoding="utf-8", newline="\n").write(R[f])
for src, f in ((INTI, "Main/Intisari.tex"), (RING, "Main/Ringkasan_Eksekutif.tex")):
    isi = open(src, encoding="utf-8").read()
    open(os.path.join(T, f), "w", encoding="utf-8", newline="\n").write(isi)
    open(os.path.join(M, f), "w", encoding="utf-8", newline="\n").write(
        "% ===== [BARU] seluruhnya merah =====\n\\begingroup\\color{red}\n" + isi.rstrip("\n") + "\n\\endgroup\n")
print("ok")
