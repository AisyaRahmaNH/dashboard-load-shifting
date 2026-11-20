r"""Perbaikan bagian Aisya berdasarkan hasil tinjauan (20 Nov 2026).
Cakupan: Bab 1.5 (s.d. 1.5.5), Bab 2.9.3-2.9.4, Bab 3.4, seluruh Bab 4 (PIC), Bab 5.1.9 dan angka before-after,
Lampiran A-D (PIC), Intisari, Ringkasan Eksekutif, entri referensi a-A*. Juga angka "3,2 jam" di Bab 7 dan
sebutan "ditulis Aisya" di Bab 2 agar konsisten.
Argumen: <thesis bersih> <folder merah (berisi salinan merah sebelumnya bila ada)>
"""
import os
import re
import sys

T, M = sys.argv[1], sys.argv[2]
FILES = ["Isi_Laporan/BAB_01.tex", "Isi_Laporan/BAB_02.tex", "Isi_Laporan/BAB_03.tex", "Isi_Laporan/BAB_04.tex",
         "Isi_Laporan/BAB_05.tex", "Isi_Laporan/BAB_07.tex", "Isi_Laporan/LAMPIRAN.tex", "Main/Intisari.tex",
         "Main/Ringkasan_Eksekutif.tex", "Main/Referensi.tex"]
B, R = {}, {}
for f in FILES:
    B[f] = open(os.path.join(T, f), encoding="utf-8").read().replace("\r\n", "\n")
    pm = os.path.join(M, f)
    R[f] = open(pm, encoding="utf-8").read().replace("\r\n", "\n") if os.path.exists(pm) else B[f]
RED = lambda s: "\\textcolor{red}{" + s + "}" if s.strip() else s
log = []


def ganti(f, lama, baru, red=None, n=1):
    c = B[f].count(lama)
    if c != n:
        log.append("LEWATI (ditemukan %d, harus %d): %s :: %s" % (c, n, f, lama[:90]))
        if c == 0:
            return
    B[f] = B[f].replace(lama, baru)
    if R[f].count(lama) >= 1:
        R[f] = R[f].replace(lama, red if red is not None else RED(baru))
    else:
        log.append("merah tidak ditandai (teks sudah berbeda): " + f + " :: " + lama[:60])


def baris_merah(baris):
    """Baris tabel 'a & b & c \\\\ \\hline' -> setiap sel diwarnai merah."""
    akhir = " \\\\ \\hline"
    isi = baris[:-len(akhir)] if baris.endswith(akhir) else baris
    sel = isi.split(" & ")
    return " & ".join(RED(s) for s in sel) + (akhir if baris.endswith(akhir) else "")


def ganti_baris(f, lama, baru):
    ganti(f, lama, baru, red=baris_merah(baru))


def wilayah(f, awal, akhir):
    s = B[f]
    i = s.index(awal)
    j = s.index(akhir, i) if akhir else len(s)
    return i, j


def ganti_di_wilayah(f, awal, akhir, lama, baru, n=None):
    for d, red in ((B, False), (R, True)):
        s = d[f]
        try:
            i = s.index(awal)
            j = s.index(akhir, i) if akhir else len(s)
        except ValueError:
            continue
        bagian = s[i:j]
        if n is not None and not red and bagian.count(lama) != n:
            log.append("WILAYAH (ditemukan %d, harus %d): %s :: %s" % (bagian.count(lama), n, f, lama[:90]))
        bagian = bagian.replace(lama, RED(baru) if red else baru)
        d[f] = s[:i] + bagian + s[j:]


B1, B2, B3, B4, B5, B7 = ("Isi_Laporan/BAB_0%d.tex" % i for i in (1, 2, 3, 4, 5, 7))
LA, IN, RG, RF = "Isi_Laporan/LAMPIRAN.tex", "Main/Intisari.tex", "Main/Ringkasan_Eksekutif.tex", "Main/Referensi.tex"

# ================================================================== BAB 1 (Subbab 1.5)
ganti(B1, "satu-satunya bulan dengan data lengkap yang dipakai tim", "satu-satunya bulan dengan data yang hampir lengkap yang dipakai tim (28 dari 31 hari memiliki data siang utuh)")
ganti(B1, "data DESS bulan ini lengkap (8.590 sampel lima menit, 1--31 Juli)", "data DESS bulan ini hampir lengkap (8.590 sampel lima menit; 28 dari 31 hari memiliki data siang utuh)")
ganti(B1, "pada Tabel 1.8 C-251", "pada tabel perbandingan alternatif dokumen C-251")
ganti(B1, "(6,93 kWh/hari, Tabel 1.10 C-251)", "(6,93 kWh/hari menurut tabel ketersediaan beban dokumen C-251)")
ganti(B1, r"kembali modal $\pm$21 bulan; tetap dalam umurnya bila kurtailmen terjadi $\geq$ $\pm$3 bulan per tahun", r"kembali modal sekitar 21 bulan; tetap dalam umurnya bila kurtailmen terjadi lebih dari 3,1 bulan per tahun")
ganti(B1, "Baik: proteksi tegangan rendah semua kanal;", "Baik: proteksi tegangan rendah kanal AUTO dan pemutus keras kanal MANUAL;")
ganti(B1, "\\textbf{Kesimpulan} &  &  &  & \\textbf{S5 paling dipilih} \\\\ \\hline\n", "", red="% [DIHAPUS] baris Kesimpulan: S5 paling dipilih\n")
ganti(B1, r"(wawancara 11 Agustus 2026) \cite{a-A5}", r"(wawancara 11 Agustus 2026; Lampiran B)")
ganti(B1, r"= \min(\pm 2{,}8;\ 6{,}93) = \pm 2{,}8\ \text{kWh pada hari kurtailmen}", r"= \min(2{,}8;\ 6{,}93) = 2{,}8\ \text{kWh pada hari kurtailmen}")
ganti(B1, r"sehingga surplus terserap $\pm$34,8 kWh/bulan (Lampiran A, R8).",
      r"sehingga surplus terserap sekitar 34,8 kWh/bulan (Lampiran A, R8). Rasio ini dipakai sebagai proporsi, bukan sebagai angka energi. Kapasitas serap tiga beban (6,93 kWh/hari) jauh di atas rata-rata kurtailmen pada hari kejadian (sekitar 2,8 kWh), sehingga proporsi yang sama masih wajar diterapkan pada angka kurtailmen yang lebih besar; meskipun demikian, 34,8 kWh/bulan dibaca sebagai taksiran batas atas.")
ganti(B1, "(Subbab 5.1.11)", r"(Subbab~\ref{sec:5.1.10})")
ganti(B1, "(Subbab 5.1.6--5.1.7)", r"(Subbab~\ref{sec:5.1.6}--\ref{sec:5.1.7})")
ganti(B1, r"Hasil ini menggantikan NPV Rp7,01 juta, IRR 116,4 \%, dan B/C 7,68 pada C-251.",
      r"Hasil ini menggantikan NPV Rp7,01 juta, IRR 116,4 \%, dan B/C 7,68 pada C-251. Perhitungan tersebut belum mengurangkan tambahan impor PLN akibat beban AUTO (sekitar 4,1 kWh/bulan, Subbab~\ref{sec:6.1.2}). Bila tambahan impor itu ikut dikurangkan, manfaat bersih menjadi sekitar Rp41.686/bulan dan \textit{payback} sekitar 24,0 bulan, tepat pada batas kriteria C-251 (24 bulan); kesimpulan bahwa modal kembali dalam umur modul tidak berubah.",
      red=r"Hasil ini menggantikan NPV Rp7,01 juta, IRR 116,4 \%, dan B/C 7,68 pada C-251. " + RED(r"Perhitungan tersebut belum mengurangkan tambahan impor PLN akibat beban AUTO (sekitar 4,1 kWh/bulan, Subbab~\ref{sec:6.1.2}). Bila tambahan impor itu ikut dikurangkan, manfaat bersih menjadi sekitar Rp41.686/bulan dan \textit{payback} sekitar 24,0 bulan, tepat pada batas kriteria C-251 (24 bulan); kesimpulan bahwa modal kembali dalam umur modul tidak berubah."))
ganti(B1, "Kurtailmen 3 bulan/tahun & 9,0 & 8,7 & 9.887 & 101 bln \\\\ \\hline\n",
      "Kurtailmen 2 bulan/tahun & 6,0 & 5,8 & 5.696 & 176 bln \\\\ \\hline\nKurtailmen 3 bulan/tahun & 9,0 & 8,7 & 9.887 & 101 bln \\\\ \\hline\n",
      red=baris_merah("Kurtailmen 2 bulan/tahun & 6,0 & 5,8 & 5.696 & 176 bln \\\\ \\hline") + "\nKurtailmen 3 bulan/tahun & 9,0 & 8,7 & 9.887 & 101 bln \\\\ \\hline\n")
ganti_baris(B1, r"Lama aki penuh & 29,0 jam & Jumlah seluruh hari aki penuh \\ \hline", r"Lama aki penuh & 22,5 jam & 270 sampel $\times$ 5 menit (Subbab~\ref{sec:1.1.2}) \\ \hline")
ganti(B1, r"99 \% sampelnya tanpa tegangan PLN (anomali A6 pada analisis data DESS)", r"99 \% sampelnya tercatat tanpa tegangan PLN pada analisis data DESS \cite{i-2}")

# ================================================================== BAB 2 (2.9.3-2.9.4 + sebutan nama)
ganti(B2, r"(Subbab~1.5, ditulis Aisya)", r"(Subbab~\ref{sec:1.5})")
A293, A294, A295 = r"\subsection{\textit{Firebase Authentication}", r"\subsection{Aplikasi Web Dashboard dan Hosting Vercel}", r"\subsection{Aspek Keamanan Komunikasi}"
ganti_di_wilayah(B2, A293, A294, r"\cite{i-2}", r"\cite{a-A13}", n=2)
ganti(B2, r"dan 10 GB unduhan per bulan \cite{a-A13}", r"dan 10 GB unduhan per bulan \cite{a-A15}")
ganti(B2, r"dimatikan sampai periode berikutnya \cite{a-A13}", r"dimatikan sampai periode berikutnya \cite{a-A15}")
ganti_di_wilayah(B2, A294, A295, r"\cite{a-A15}", r"\cite{a-A17}", n=2)
ganti(B2, r"Paket Hobby gratis untuk proyek pribadi nonkomersial \cite{a-A17}", r"Paket Hobby gratis untuk proyek pribadi nonkomersial \cite{a-A24}")

# ================================================================== BAB 3 (3.4)
A34, A35 = r"\section{Metode Penyimpanan Data dan Dashboard}", r"\setcounter{section}{4}"
ganti_di_wilayah(B3, A34, A35, r"\cite{a-A26}", r"\cite{a-A45}", n=2)
ganti_di_wilayah(B3, A34, A35, r"\cite{a-A24}", r"\cite{a-A26}", n=2)

# ================================================================== BAB 4
# --- rujukan ke tabel/gambar/persamaan
for lama, baru in (
    ("Tabel 5.1 (Aisya)", r"Tabel~\ref{tab:a-5-1}"),
):
    ganti(B4, lama, baru, n=2)
for huruf in "ABCDE":
    ganti(B4, "Tabel 4.2 %s)" % huruf, r"Tabel~\ref{tab:h-4-2} %s)" % huruf, n={"A": 4, "B": 2, "C": 3, "D": 3, "E": 2}[huruf])
ganti(B4, "Tabel 4.3 B)", r"Tabel~\ref{tab:h-4-2} B)")
for lama, baru in (
    ("Gambar~4.1 memperlihatkan diagram satu garisnya", r"Gambar~\ref{fig:i-4-1} memperlihatkan diagram satu garisnya"),
    ("Tabel~4.1 merangkum alasan pemilihan tiap komponen fisik", r"Tabel~\ref{tab:i-4-1} merangkum alasan pemilihan tiap komponen fisik"),
    ("rating dihitung per jalur (Tabel~4.4)", r"rating dihitung per jalur (Tabel~\ref{tab:i-4-4})"),
    ("Komponen utama sisi daya dirangkum pada Tabel~4.2.", r"Komponen utama sisi daya dirangkum pada Tabel~\ref{tab:i-4-2}."),
    ("Isi box (Gambar~4.2)", r"Isi box (Gambar~\ref{fig:i-4-2})"),
    ("di bagian atas (Gambar~4.3). Gambar kerja dudukan ditunjukkan pada Gambar~4.4.", r"di bagian atas (Gambar~\ref{fig:i-4-3}). Gambar kerja dudukan ditunjukkan pada Gambar~\ref{fig:i-4-4}."),
    ("Pemetaan kanal ditunjukkan pada Tabel~4.3.", r"Pemetaan kanal ditunjukkan pada Tabel~\ref{tab:i-4-3}."),
    ("ditunjukkan pada Gambar~4.5 dan Gambar~4.6.", r"ditunjukkan pada Gambar~\ref{fig:i-4-5} dan Gambar~\ref{fig:i-4-6}."),
    ("pengamannya hanya sekring (Tabel~4.4)", r"pengamannya hanya sekring (Tabel~\ref{tab:i-4-4})"),
    ("pemilihan F4 dan Persamaan 4.1", r"pemilihan F4 dan Persamaan~\ref{eq:h-4-1}"),
    ("& Persamaan 4.4 \\\\ \\hline", r"& Persamaan~\ref{eq:h-4-4} \\ \hline"),
    (r"$\tau$ $\approx$ 5,6 s (Persamaan 2.4)", r"$\tau$ $\approx$ 5,6 s (Persamaan~\ref{eq:z-2-4})"),
    ("Membatasi siklus relai (Persamaan 2.3)", r"Membatasi siklus relai (Persamaan~\ref{eq:z-2-3})"),
    ("(Subbab 5.2.4, Zhafran)", r"(Subbab~\ref{sec:5.2.5})"),
    ("(Subbab 5.2.2, Ivan)", r"(Subbab~\ref{sec:5.2.2})"),
    (r"Pompa $\rightarrow$ pemanas $\rightarrow$ LED (Subbab 5.2.5)", r"Pompa $\rightarrow$ pemanas $\rightarrow$ LED (Subbab~\ref{sec:4.3.5.7})"),
):
    ganti(B4, lama, baru)
# --- Tabel 4.2: nomor uji dan baris grup tidak terpisah
ganti(B4, r"Riwayat Firebase, LWT, Serial & 5.1.9 & No. 6 \\ \hline", r"Riwayat Firebase, LWT, Serial & Belum diuji & No. 6 \\ \hline")
ganti(B4, r"Uji kotak hitam per peran & 5.1.10 & Baru \\ \hline", r"Uji kotak hitam per peran & 5.1.9 & Baru \\ \hline")
ganti(B4, r"rumah: data inverter & 5.1.11 & Mengganti no. 5 (SCR) \\ \hline", r"rumah: data inverter & 5.1.10 & Mengganti no. 5 (SCR) \\ \hline")
for grup in ("A. Pengukuran", "B. Perangkat keras modul kendali", "C. Kendali dan perlindungan aki", "D. Komunikasi dan antarmuka", "E. Manfaat dan biaya"):
    lama = "{\\textbf{%s}} \\\\ \\hline" % grup
    if B4 in B and B[B4].count(lama) == 1:
        ganti(B4, lama, "{\\textbf{%s}} \\\\* \\hline" % grup, red="{\\textbf{%s}} \\\\* \\hline" % grup)
# --- spesifikasi dan logika yang berubah 14-18 November
ganti(B4, r"pelepasan satu per satu pada SoC \textless{} 98 \% atau V \textless{} 12,7 V, proteksi tegangan rendah semua kanal,",
      r"pelepasan bertingkat (pemanas dan LED pada SoC \textless{} 98 \%, pompa pada SoC \textless{} 90 \% atau V \textless{} 12,7 V), proteksi tegangan rendah kanal AUTO dan pemutus keras kanal MANUAL 11,5 V,")
ganti_baris(B4, r"10 & Proteksi aki semua kanal & Semua kanal OFF $\leq$ 12 s setelah V $\leq$ protV atau SoC \textless{} 50 \%; MANUAL ON ditahan; pulih hanya bila V $\geq$ protV + 0,5 V dan SoC $\geq$ 55 \% selama 60 s & Prosedur K6 (protV dinaikkan sementara ke 12,6 V) & 5.1.7 & Baru (janji C-251 8.5.1) \\ \hline",
            r"10 & Proteksi aki & Kanal AUTO OFF $\leq$ 12 s setelah V $\leq$ protV atau SoC \textless{} 50 \%; kanal MANUAL diputus bila V $\leq$ 11,5 V selama 20 s; pulih bila V $\geq$ protV + 0,3 V dan SoC $\geq$ 55 \% selama 60 s & Prosedur uji dengan protV dinaikkan sementara ke 12,6 V & 5.1.7 & Baru (janji C-251 8.5.1) \\ \hline")
ganti(B4, r"\subjudul{Penjelasan Proteksi aki semua kanal (Spesifikasi No. 10", r"\subjudul{Penjelasan Proteksi aki (Spesifikasi No. 10", red=r"\subjudul{\textcolor{red}{Penjelasan Proteksi aki} (Spesifikasi No. 10")
ganti(B4, r"Pemeriksaan firmware 14 November menemukan kanal MANUAL tidak diputus oleh aturan apa pun, sehingga proteksi ditambahkan (log I4). Spesifikasi ini membuktikan bahwa janji itu sekarang terpenuhi. Target waktu sama dengan pelepasan ($\leq$ 12 s).",
      r"Firmware akhir (18 November) memenuhinya dengan dua lapis: proteksi tegangan rendah melepas semua kanal AUTO dan menahan penambahan beban, sedangkan kanal MANUAL diputus oleh batas keras 11,5 V selama 20 s, di atas LVD (\textit{low voltage disconnect}) inverter sekitar 10,5 V. Kanal MANUAL sengaja tidak dikunci oleh proteksi agar gangguan bacaan sesaat tidak mengunci kendali manual \cite{a-A2}. Target waktu pelepasan kanal AUTO sama dengan pelepasan biasa ($\leq$ 12 s).")
ganti(B4, r"Setelah pulih, penambahan kanal AUTO dikunci 10 menit sejak saat pulih (koreksi firmware 18 Nov), sedangkan kanal MANUAL yang diminta ON langsung dinyalakan kembali.",
      r"Setelah pulih (V $\geq$ protV + 0,3 V dan SoC $\geq$ 55 \% selama 60 s), penambahan kanal AUTO dikunci 10 menit sejak saat pulih.")
ganti(B4, r"Bawaan pompa $\rightarrow$ pemanas $\rightarrow$ LED, dapat diubah dari \textit{dashboard}. Bila syarat lepas terpenuhi (SoC \textless{} 98 \% atau V \textless{} 12,7 V selama 6 s), kanal AUTO prioritas terendah yang menyala dilepas lebih dulu; kanal berikutnya dilepas setelah 6 s lagi bila syarat masih terpenuhi. Tidak ada ambang lepas yang berbeda per kanal.",
      r"Bawaan pompa $\rightarrow$ pemanas $\rightarrow$ LED, disimpan di NVS ESP32 dan ditampilkan di \textit{dashboard}. Pelepasan bertingkat: bila SoC \textless{} 98 \% atau V \textless{} 12,7 V selama 6 s, kanal AUTO prioritas terendah yang menyala dilepas lebih dulu dan kanal berikutnya 6 s kemudian, tetapi kanal prioritas 1 (pompa) disisakan sampai SoC \textless{} 90 \% atau V \textless{} 12,7 V.")
ganti(B4, r"Hanya floatV, waitSec, protV, dan prioritas yang dapat diubah dari \textit{dashboard}; konstanta lain tetap di firmware.",
      r"floatV, waitSec, protV, dan prioritas dapat diubah melalui pesan MQTT \textit{config} dan disimpan di NVS; \textit{dashboard} versi akhir tidak mengirim pesan tersebut, sehingga nilainya ditetapkan di firmware. Konstanta lain tetap di firmware.")
ganti(B4, r"(ambang lepas 98 \%, proteksi semua kanal, riwayat daya AC,", r"(pelepasan bertingkat 98/90 \%, proteksi kanal AUTO dan pemutus keras kanal MANUAL, riwayat daya AC,")
ganti(B4, r"Riwayat baru tertulis sejak FB\_API\_KEY diisi pada 14 November 2026.", r"Riwayat dan log kejadian dari firmware baru tertulis setelah kunci Firebase diisi pada firmware awal November 2026.")
# --- angka aki dan beban
ganti(B4, r"Kapasitas 324~Wh memberi $\pm$2 jam beban penuh sampai DoD 50 \%;", r"Energi pakai 162~Wh pada DoD 50 \% cukup untuk sekitar 1,3 jam bila ketiga beban menyala (sekitar 125~W terukur);")
ganti(B4, r"Total beban \textless{} 100 W, sehingga purwarupa tidak memakai kontaktor.", r"Total daya label beban di bawah 100 W (sekitar 125 W terukur saat ketiganya menyala), sehingga purwarupa tidak memakai kontaktor.")
ganti(B4, r"Untuk purwarupa (27 Ah $\times$ 12,8 V $\approx$ 346 Wh), pita 98 \% meminjam paling banyak $\pm$7 Wh, sedangkan pita 90 \% $\pm$35 Wh.",
      r"Untuk purwarupa (27 Ah $\times$ 12 V = 324 Wh), pita 98 \% meminjam paling banyak sekitar 6,5 Wh, sedangkan pita 90 \% sekitar 32 Wh.")
# --- catatan internal, kalimat rusak
ganti(B4, "agar anggaran yang digunakan transparansi.", "agar penggunaan anggaran transparan.")
ganti(B4, " [pastikan versi gambar sama dengan yang dibuat]}", "}", red="}")
ganti(B4, " [cek versi gambar terhadap keputusan F2 dihapus dan F3 15~A]}", "}", red="}")
ganti(B4, r"tidak saling mengumpani \textbf{[} \\ \hline", r"tidak saling mengumpani \\ \hline")
ganti(B4, r"Aktif-LOW; cocokkan dengan dokumen PCB awal (26/25/33/32)", r"Aktif-LOW; urutan mengikuti firmware 18 November (dokumen PCB awal menulis 26/25/33/32)")
ganti(B4, " [cocokkan dengan kabel di alat].", r" Pemetaan pada Tabel~\ref{tab:i-4-3} mengikuti firmware 18 November.")
ganti(B4, " [Cocokkan dengan manual SCC MS-SC30A.]", "", red="% [DIHAPUS] catatan internal pencocokan manual SCC\n")
ganti(B4, r"Urutan dapat diubah dari \textit{dashboard}.", r"Urutan disimpan di NVS ESP32 dan ditampilkan di \textit{dashboard}.")
ganti(B4, r"PCB berukuran 6 $\times$ 10 cm (RAB, Subbab 4.4.2) 2 layer pada Easy EDA dan dipasang di tengah plat dudukan box panel (Subbab 4.3.2.2).",
      r"PCB dua lapis berukuran 6 $\times$ 10 cm (Subbab~\ref{sec:4.4.2}) dirancang dengan EasyEDA dan dipasang di tengah plat dudukan box panel (Subbab~\ref{sec:4.3.2.2}).")
ganti(B4, "Alasan keputusan menggunakan regulator linear karena tanpa derau pensaklaran", "Regulator linear dipilih karena tidak menghasilkan derau pensaklaran")
ganti(B4, ", dan jalur sinyal cukup lebar standar 0,25 mm, pada PCB lebarnya Adalah 0,8 mm untuk jalur power supply.", ", dan jalur sinyal cukup memakai lebar standar 0,25 mm. Pada PCB yang dibuat, jalur catu daya selebar 0,8 mm.")
# --- log kode tanpa penjelasan
for lama in ("(log K2, T3)", "(log I4)", "(log F5, Y11)"):
    if B[B4].count(lama):
        ganti(B4, lama, r"(log perubahan tim \cite{a-A2})")
for lama in ("(log C1)", "(log E9)", "(log E10)", "(log E8)"):
    ganti(B4, " " + lama, r" \cite{a-A2}")
# --- pengaturan dari dashboard (Tabel 4.12, 4.14, 4.16, 4.22)
ganti(B4, r"\textbf{Atur dari dashboard} \\ \hline", r"\textbf{Atur lewat MQTT \textit{config}} \\ \hline", n=2)
ganti(B4, r"Pengaturan diterima dari halaman Pengaturan \textit{dashboard} melalui topik config.",
      r"Pengaturan dapat diterima melalui topik \textit{config}, misalnya dari klien MQTT admin; \textit{dashboard} versi akhir tidak mengirim pesan ke topik ini (Subbab~\ref{sec:4.3.5.6}).")
ganti(B4, r"lsh/a02-demo/config & \textit{Dashboard} $\rightarrow$ ESP32 &", r"lsh/a02-demo/config & Klien MQTT admin $\rightarrow$ ESP32 (tidak dipakai \textit{dashboard} versi akhir) &")
ganti(B4, r"proteksi 10,5--12,5 V;", r"proteksi 10,5--12,5 V (aturan Firebase; firmware sendiri hanya menerima 10,8--12,6 V);")
ganti(B4, r"Urutan ini dapat diubah (disimpan di memori NVS ESP32), tetapi", r"Urutan ini disimpan di NVS ESP32 dan hanya dapat diubah melalui pesan MQTT \textit{config}, tetapi")
# --- Tabel 4.12: nama konstanta tidak meluber
i, j = wilayah(B4, r"\caption{Konstanta pengendali firmware JDSS EMS}", r"\end{longtable}")
for d in (B, R):
    s = d[B4]
    a = s.index(r"\caption{Konstanta pengendali firmware JDSS EMS}")
    b = s.index(r"\end{longtable}", a)
    blok = s[a:b].replace("\\_", "\\_\\allowbreak{}")
    blok = re.sub(r"\(([A-Z][A-Z0-9_\\{}a-z,/ ]+)\)", lambda m: "(\\texttt{" + m.group(1) + "})" if "\\_" in m.group(1) else m.group(0), blok)
    d[B4] = s[:a] + blok + s[b:]
    k = d[B4].rindex(r"\begingroup", 0, a)
    d[B4] = d[B4][:k] + r"\begingroup\hyphenpenalty=10000" + d[B4][k + len(r"\begingroup"):]
# --- paragraf ganda riwayat
ganti(B4, r"di Firebase Console. Selain tegangan, arus, SoC, dan status relai, firmware 14 November 2026 menulis rata-rata daya AC satu menit (ac\_w), jumlah sampel PZEM yang valid (ac\_n), energi PZEM (ac\_kwh), dan porsi waktu menyala tiap kanal (on1--on3).",
      "di Firebase Console.", red="di Firebase Console. % [DIHAPUS] kalimat ganda tentang ac_w dan on1--on3")
# --- 4.3.5.7
ganti(B4, r"\subsubsection{Simulasi Beban untuk Demo Sidang}", r"\subsubsection{Simulasi Beban untuk Demonstrasi}", red=r"\subsubsection{\textcolor{red}{Simulasi Beban untuk Demonstrasi}}")
ganti(B4, r"sesuai saran narasumber agar surplus dialihkan ke beban produktif \cite{a-A5}", r"sesuai saran narasumber agar surplus dialihkan ke beban produktif (Lampiran B)")
ganti(B4, r"selubung atas data inverter sendiri, dengan langkah berikut.", r"selubung atas data inverter sendiri, dengan langkah berikut. Indeks ini hanya dipakai untuk halaman Simulasi Beban, yang memerlukan potensi PV per 15 menit untuk setiap hari. Angka kurtailmen laporan tetap memakai metode hari referensi pada Subbab~\ref{sec:1.1.2}; bentuk kurva kedua cara serupa pada 1 Juli 2026 (Gambar~\ref{fig:z-1-1} dan Gambar~\ref{fig:a-4-11}), tetapi angka energi tidak diambil dari simulasi ini.",
      red=r"selubung atas data inverter sendiri, dengan langkah berikut. " + RED(r"Indeks ini hanya dipakai untuk halaman Simulasi Beban, yang memerlukan potensi PV per 15 menit untuk setiap hari. Angka kurtailmen laporan tetap memakai metode hari referensi pada Subbab~\ref{sec:1.1.2}; bentuk kurva kedua cara serupa pada 1 Juli 2026 (Gambar~\ref{fig:z-1-1} dan Gambar~\ref{fig:a-4-11}), tetapi angka energi tidak diambil dari simulasi ini."))
ganti(B4, r"(tegangan aki $\geq$ 52,3 V dan PV \textgreater{} 0)", r"(tegangan aki $\geq$ 52,3 V, yaitu 0,2 V di bawah setelan 52,5 V agar sampel menjelang penuh ikut dikeluarkan, dan PV \textgreater{} 0)")
ganti(B4, r"rasio langit cerah NASA POWER (CERES) \cite{i-13}", r"rasio langit cerah NASA POWER (CERES) \cite{a-A46}")
# --- 4.4
ganti(B4, "Template C-501 tidak memuat bab RAB; subbab ini ditambahkan mengikuti laporan referensi (ZEPHIRUS 4.4) dan sekaligus menjadi bukti",
      "Templat C-501 tidak memuat subbab RAB; subbab ini ditambahkan sebagai bukti")
ganti(B4, "sensor DC PZEM-017 (Rp287.200) tidak dibeli", r"sensor DC PZEM-017 (Rp287.200 \cite{a-A35}) tidak dibeli")
ganti(B4, "3,2 jam pada 8 November", "3,1 jam pada 8 November")

# ================================================================== BAB 5 dan 7 (angka before-after, sitasi)
ganti(B5, r"data radiasi model Open-Meteo \cite{a-A36}", r"data radiasi model Open-Meteo \cite{a-A34}")
ganti(B5, "turun dari 3,2 jam menjadi sekitar 5 menit", "turun dari 3,1 jam menjadi sekitar 5 menit")
ganti(B5, "& 3,2 jam (11.57--15.04) &", "& 3,1 jam (11.57--15.04) &")
ganti(B5, "tertahan penuh selama 3,2 jam tepat di tengah hari", "tertahan penuh selama 3,1 jam tepat di tengah hari")
ganti(B7, "aki tertahan penuh 3,2 jam dengan PV terpangkas", "aki tertahan penuh 3,1 jam dengan PV terpangkas")

# ================================================================== LAMPIRAN
ganti_baris(LA, r"R7 & Hari kurtailmen Juli 2026 & 13 dari 31 hari; lama aki penuh 29,0 jam; terburuk 7,33 kWh (1 Juli) & Data DESS Juli 2026 \\ \hline",
            r"R7 & Hari kurtailmen Juli 2026 & 13 dari 31 hari; lama aki penuh 22,5 jam; terburuk 7,33 kWh (1 Juli) & Data DESS Juli 2026 \\ \hline")
ganti(LA, r"$\pm$Rp47.609/bulan; 21,0 bulan (terdiskonto 22,3 bulan); $\pm$Rp2.642.349", r"Rp47.609/bulan; 21,0 bulan (terdiskonto 22,3 bulan); Rp2.642.349")
ganti(LA, r"3 $\times$ 12 V 9 Ah = 27 Ah ($\pm$324--346 Wh)", r"3 $\times$ 12 V 9 Ah = 27 Ah (324 Wh pada 12 V nominal)")
ganti(LA, r"Firmware floatV (atur dari \textit{dashboard})", r"Firmware floatV (dapat diubah lewat MQTT \textit{config})")
ganti(LA, r"Status PENUH lepas \textless{} 98 \%; semua kanal AUTO lepas bila SoC \textless{} 98 \% atau V \textless{} 12,7 V (P7), satu kanal per 6 s",
      r"Status PENUH lepas \textless{} 98 \%; pemanas dan LED lepas bila SoC \textless{} 98 \% atau V \textless{} 12,7 V (P7), pompa bila SoC \textless{} 90 \%; satu kanal per 6 s")
ganti_baris(LA, r"P8 & Proteksi semua kanal & V $\leq$ protV 11,9 V atau SoC \textless{} 50 \%; pulih V $\geq$ protV + 0,5 V dan SoC $\geq$ 55 \% selama 60 s & Firmware; Subbab 4.3.3.1 \\ \hline",
            r"P8 & Proteksi tegangan rendah & Kanal AUTO lepas bila V $\leq$ protV 11,9 V atau SoC \textless{} 50 \%; pulih V $\geq$ protV + 0,3 V dan SoC $\geq$ 55 \% selama 60 s; kanal MANUAL diputus bila V $\leq$ 11,5 V selama 20 s & Firmware 18 Nov; Subbab~\ref{sec:4.3.3.1} \\ \hline")
ganti(LA, r"Firmware (Tabel~\ref{tab:h-4-4} Zhafran)", r"Firmware (Tabel~\ref{tab:z-4-4})")
ganti(LA, r"& Keputusan 2 Nov; asumsi.md \\ \hline", r"& Keputusan tim 2 Nov; Tabel~\ref{tab:i-4-4} \\ \hline")
ganti(LA, r"& asumsi.md C; Persamaan 4.1 \\ \hline", r"& Tabel~\ref{tab:h-4-5}; Persamaan~\ref{eq:h-4-1} \\ \hline")
ganti(LA, r"\lampiran{B}{INSTRUMEN DAN HASIL WAWANCARA PENGGUNA}", r"\lampiran{B}{INSTRUMEN DAN RINGKASAN HASIL WAWANCARA PENGGUNA}", red=r"\lampiran{B}{INSTRUMEN DAN RINGKASAN HASIL WAWANCARA PENGGUNA} % [DIUBAH] judul")
# Lampiran C: ditulis ulang tanpa administrasi internal
for d, red in ((B, False), (R, True)):
    s = d[LA]
    a = s.index(r"\lampiran{C}{PEMBAGIAN TUGAS DAN TANGGUNG JAWAB TIM}") + len(r"\lampiran{C}{PEMBAGIAN TUGAS DAN TANGGUNG JAWAB TIM}")
    b = s.index(r"\lampiran{D}", a)
    baru = r"""

Pembagian tugas mengikuti dokumen \textit{Pembagian Penulisan Laporan C501 -- Kelompok A-02} (13 November 2026). Bagian teknis ditulis oleh pemilik subsistemnya, dan setiap anggota menjadi penanggung jawab (PIC) dua bab yang menyatukan dan merapikan tulisan pada bab tersebut. Pemeriksaan silang dilakukan berpasangan.

\begingroup\small\renewcommand{\arraystretch}{1.2}
\begin{longtable}{|>{\raggedright\arraybackslash}p{\dimexpr 0.20\linewidth-2\tabcolsep\relax}|>{\raggedright\arraybackslash}p{\dimexpr 0.22\linewidth-2\tabcolsep\relax}|>{\raggedright\arraybackslash}p{\dimexpr 0.12\linewidth-2\tabcolsep\relax}|>{\raggedright\arraybackslash}p{\dimexpr 0.46\linewidth-2\tabcolsep-1.2pt\relax}|}
\caption{Pembagian tugas dan penulisan laporan C-501}\label{tab:lamp-D-1}\\
\hline
\rowcolor[gray]{0.82} \textbf{Anggota} & \textbf{Peran dalam proyek} & \textbf{PIC bab} & \textbf{Bagian yang ditulis} \\ \hline
\endfirsthead
\hline
\rowcolor[gray]{0.82} \textbf{Anggota} & \textbf{Peran dalam proyek} & \textbf{PIC bab} & \textbf{Bagian yang ditulis} \\ \hline
\endhead
Zhafran Cikal Pinandito (ketua) & IoT, komunikasi, dan firmware CSTC & Bab 3, Bab 7 & Subbab 1.1 dan 1.1.2; teori ESP32, histeresis, dan MQTT; Bab 3 metode kendali dan komunikasi; firmware dan komunikasi (4.3.3--4.3.4); uji algoritme, histeresis, dan latensi; skenario dan simulasi \textit{before--after}; Bab 7 \\ \hline
Aisya Rahma Noor Haqiqoh & \textit{Dashboard} web, RAB, dan alternatif solusi & Bab 4, Lampiran & Subbab 1.5--1.5.5; teori Firebase dan \textit{dashboard} web; Bab 3 metode penyimpanan data dan \textit{dashboard}; implementasi \textit{dashboard} (4.3.5); RAB (4.4); uji fungsionalitas \textit{dashboard}; data riwayat dan grafik \textit{before--after} \\ \hline
Ivan De Guru & Perangkat keras (PLTS mini, aki, box, beban) dan IoT & Bab 2, Bab 5 & Subbab 1.1.1 dan 1.1.3; teori PLTS, SCC, aki, kurtailmen, sensor, relai, dan catu daya; Bab 3 metode pengukuran daya; implementasi perangkat keras (4.3.2); uji perangkat keras; uji alat fisik \textit{before--after}; Subbab 5.2 \\ \hline
Heikmal Imana Mutawali & PCB, diagram blok, dan diagram alir & Bab 1, Bab 6 & Subbab 1.2--1.4 dan 1.5.6--1.5.7; alasan sistem tanpa peramalan (Bab 3); luaran, spesifikasi, dan batasan (4.1--4.2); arsitektur, diagram alir, dan PCB (4.3.1, 4.3.2.3); Bab 6; Intisari dan Ringkasan Eksekutif \\ \hline
\end{longtable}
\endgroup

"""
    if red:
        baru = "\n% ===== [DIUBAH] isi Lampiran C ditulis ulang tanpa administrasi internal (jumlah halaman, kompilasi LaTeX, beban kerja) =====\n\\begingroup\\color{red}" + baru + "\\endgroup\n"
    d[LA] = s[:a] + baru + s[b:]

# ================================================================== INTISARI dan RINGKASAN
ganti(IN, r"Beban dinyalakan berurutan menurut prioritas selama surplus tersedia dan dilepas ketika SoC turun di bawah 98 \%, sedangkan proteksi tegangan rendah memutus seluruh kanal, termasuk kanal manual;",
      r"Beban dinyalakan berurutan menurut prioritas selama surplus tersedia dan dilepas bertingkat ketika SoC turun di bawah 98 \% (pompa di bawah 90 \%), sedangkan proteksi tegangan rendah melepas kanal otomatis dan kanal manual diputus pada 11,5 V;")
ganti(IN, r"waktu konfirmasi $\pm$6 s per beban, penguncian 10 menit,", r"waktu konfirmasi sekitar 6 s per beban, penguncian penambahan beban setelah pelepasan,")
ganti(IN, r"berkurang dari 3,2 jam tanpa alat menjadi $\pm$5 menit dengan alat, dengan 0,53 kWh terserap dalam 25 menit tanpa arus buang baterai.",
      r"berkurang dari 3,1 jam tanpa alat menjadi sekitar 5 menit dengan alat, dengan 0,53 kWh terserap dalam 25 menit dan tanpa arus buang baterai selama surplus tersedia.")
ganti(IN, r"Modul kendali rumah seharga $\pm$Rp1,0 juta diproyeksikan kembali modal dalam $\pm$21 bulan", r"Modul kendali rumah seharga sekitar Rp1,0 juta diproyeksikan kembali modal dalam sekitar 21 bulan")
ganti(RG, "Apabila kelebihan listrik hanya terjadi sedikitnya sekitar tiga bulan dalam setahun, modal masih kembali dalam umur alat, yaitu delapan tahun.",
      "Apabila kelebihan listrik terjadi lebih dari sekitar tiga bulan dalam setahun, modal masih kembali dalam umur alat, yaitu delapan tahun.")
ganti(RG, "peralatan menyerap sekitar 0,53 kWh listrik yang sebelumnya terbuang tanpa mengambil isi baterai.",
      "peralatan menyerap sekitar 0,53 kWh listrik yang sebelumnya terbuang, dan selama kelebihan listrik masih ada isi baterai tidak terpakai.")

# ================================================================== REFERENSI
for d, red in ((B, False), (R, True)):
    s = d[RF]
    a = s.index(r"\bibitem{a-A30}")
    b = s.index(r"\bibitem{", a + 5)
    baru = (r"\bibitem{a-A30} Kelompok Capstone A-02, ``Spesifikasi proyek dan catatan uji \textit{dashboard} JDSS EMS (SPEC.md),'' dokumen kerja tim pada repositori proyek, Yogyakarta, Okt.--Nov. 2026." + "\n\n")
    d[RF] = s[:a] + (RED(baru.strip()) + "\n\n" if red else baru) + s[b:]
    s = d[RF]
    a = s.index(r"\bibitem{a-A5}")
    b = s.index(r"\bibitem{", a + 5)
    d[RF] = s[:a] + ("% [DIHAPUS] a-A5: duplikat X-Banner (sama dengan z-Z29)\n\n" if red else "") + s[b:]
    s = d[RF]
    a = s.index(r"\bibitem{a-A35}")
    tambah = (r"\bibitem{a-A45} OpenJS Foundation, \textit{Node-RED Documentation}. [Daring]. Tersedia: \url{https://nodered.org/docs/}" + "\n\n"
              r"\bibitem{a-A46} NASA Langley Research Center, ``POWER Project: Prediction of Worldwide Energy Resources (data harian, CERES),'' NASA POWER. [Daring]. Tersedia: \url{https://power.larc.nasa.gov/}" + "\n\n")
    d[RF] = s[:a] + (RED(tambah.strip().replace("\n\n", " ")) + "\n\n" if red else tambah) + s[a:]
B_ref_ok = r"\bibitem{a-A45}" in B[RF]

# ================================================================== tanda +- -> sekitar / kutip
WIL = [(B1, r"\section{Usulan Solusi Potensial dan Analisis Alternatif}", r"\setcounter{subsection}{5}"),
       (B2, A293, A295), (B3, A34, A35), (B4, r"\subsection{Implementasi Dashboard Web}", None),
       (B5, r"\subsection{Pengujian Fungsionalitas Dashboard}", r"\setcounter{subsection}{9}"),
       (LA, r"\lampiran{A}", r"\lampiran{B}")]
PM = re.compile(r"\$\\pm\$ ?(?=[0-9]|Rp)")


def bersihkan_pm(teks, red):
    keluar = []
    for baris in teks.split("\n"):
        tabel = " & " in baris
        def ganti_pm(m):
            sebelum = baris[max(0, m.start() - 3):m.start()]
            if re.search(r"[0-9VA%]\s?$", sebelum):      # toleransi seperti "5 V $\pm$ 5 %"
                return m.group(0)
            pengganti = "$\\approx$" if tabel else "sekitar "
            return RED(pengganti.strip()) + ("" if tabel else " ") if red else pengganti
        baris = PM.sub(ganti_pm, baris)
        baris = re.sub(r'(?<![\w`\\])"([^"\n$]{1,60})"', lambda m: (RED("``" + m.group(1) + "''") if red else "``" + m.group(1) + "''"), baris)
        keluar.append(baris)
    return "\n".join(keluar)


for f, awal, akhir in WIL:
    for d, red in ((B, False), (R, True)):
        s = d[f]
        if awal not in s:
            continue
        i = s.index(awal)
        j = s.index(akhir, i) if akhir and akhir in s[i:] else len(s)
        d[f] = s[:i] + bersihkan_pm(s[i:j], red) + s[j:]

for f in FILES:
    open(os.path.join(T, f), "w", encoding="utf-8", newline="\n").write(B[f])
    os.makedirs(os.path.dirname(os.path.join(M, f)), exist_ok=True)
    open(os.path.join(M, f), "w", encoding="utf-8", newline="\n").write(R[f])
print("ok; referensi baru:", B_ref_ok)
for l in log:
    print(" -", l)
