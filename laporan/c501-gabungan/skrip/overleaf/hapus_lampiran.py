"""Lampiran dihapus dari laporan Overleaf (templat C-501 tidak memuat lampiran); isi penting dipindah ke bab.
- Lampiran A (asumsi R1-R14): angka sudah ada di Bab 1.5 dan Tabel 6.1 -> kolom Asal diganti nomor subbab.
- Lampiran C: Tabel butir wawancara -> akhir Subbab 1.1.1.
- Lampiran D: pembagian tugas -> Subbab 4.5 baru.
- Lampiran E (tangkapan layar website): -> Bab 5 setelah Tabel hasil uji dashboard.
- Rujukan "log Lampiran 1/2/3" (tidak pernah ada di laporan gabungan) diganti rujukan yang ada.
Juga: perbaikan kurung di Revisi_00.tex dan 9 entri referensi internal yang hilang di Referensi.tex."""
import re

T = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\ovl\kerja\thesis"
LOKAL = r"C:\capstone\dashboard-load-shifting\laporan\c501-gabungan\thesis"


def baca(f):
    return open(f"{T}\\{f}", encoding="utf-8").read()


def tulis(f, s):
    open(f"{T}\\{f}", "w", encoding="utf-8", newline="\n").write(s)


def ganti(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:100])
    return s.replace(a, b)


lam = baca(r"Isi_Laporan\LAMPIRAN.tex")


def potong(awal, akhir):
    i = lam.index(awal)
    j = lam.index(akhir, i) if akhir else len(lam)
    return lam[i:j]


tabel_wawancara = potong(r"\begingroup\small\renewcommand{\arraystretch}{1.2}" + "\n" + r"\begin{longtable}{|p{\dimexpr 0.3996", r"\lampiran{D}").rstrip()
d_isi = potong(r"Pembagian tugas mengikuti dokumen", r"\lampiran{E}").rstrip()
e_fig = potong(r"\begin{figure}[H]", None).rstrip()
assert e_fig.count(r"\begin{figure}") == 5

# ------------------------------------------------------------------ main.tex
s = baca(r"Main\main.tex")
s = ganti(s, "% Lampiran\n\\input{../Isi_Laporan/LAMPIRAN.tex}\n",
          "% Lampiran tidak dipakai: templat C-501 tidak memuat lampiran; isinya dipindah ke bab terkait (19 Nov 2026)\n% \\input{../Isi_Laporan/LAMPIRAN.tex}\n")
tulis(r"Main\main.tex", s)

# ------------------------------------------------------------------ Revisi_00.tex: kurung kurawal berlebih
s = baca(r"Catatan_Revisi\Revisi_00.tex")
s = ganti(s, "{19/11/2026}} &", "{19/11/2026} &")
tulis(r"Catatan_Revisi\Revisi_00.tex", s)

# ------------------------------------------------------------------ Referensi.tex: kembalikan 9 entri internal, urutan seperti versi lokal
ovl = baca(r"Main\Referensi.tex")
lok = open(f"{LOKAL}\\Main\\Referensi.tex", encoding="utf-8").read()
ent_o = dict(re.findall(r"(?ms)^\\bibitem\{([^}]*)\}(.*?)(?=^\\bibitem\{|\Z)", ovl))
ent_l = re.findall(r"(?ms)^\\bibitem\{([^}]*)\}(.*?)(?=^\\bibitem\{|\Z)", lok)
kunci_l = [k for k, _ in ent_l]
assert set(ent_o) <= set(kunci_l), set(ent_o) - set(kunci_l)
dikembalikan = [k for k in kunci_l if k not in ent_o]
s = "".join(f"\\bibitem{{{k}}}" + (ent_o[k] if k in ent_o else v) for k, v in ent_l)
tulis(r"Main\Referensi.tex", s.rstrip() + "\n")
print("referensi dikembalikan:", dikembalikan)

# ------------------------------------------------------------------ BAB 1
s = baca(r"Isi_Laporan\BAB_01.tex")
s = ganti(s, r"Manajemen Proyek & Pembagian tugas, anggaran, jadwal & 4.4, Lampiran D & Semua", r"Manajemen Proyek & Pembagian tugas, anggaran, jadwal & 4.4, 4.5 & Semua")
s = ganti(s, r" Kemampuan ini dicantumkan pada pemetaan CPL-5 (Lampiran E).", "")
jangkar = "\n\n\\setcounter{subsection}{1}\n\n\\subsection{Kuantifikasi Masalah: Berapa Energi yang Sebenarnya Terbuang?}"
sisip = ("\n\nKebutuhan pengguna digali melalui wawancara dengan Narasumber~1 memakai instrumen C-251 \\cite{i-1}, yang dirumuskan terbuka dan tanpa angka agar tidak menggiring jawaban, "
         "serta wawancara dengan Narasumber~2, praktisi PLTS industri yang identitasnya disamarkan \\textbf{\\tanda{[ISI: tanggal dan bentuk wawancara Narasumber 2, Oktober 2026]}}. "
         "Butir wawancara yang mengubah keputusan rancangan dirangkum pada Tabel~\\ref{tab:h-C-1}.\n\n" + tabel_wawancara)
s = ganti(s, jangkar, sisip + jangkar)
tulis(r"Isi_Laporan\BAB_01.tex", s)

# ------------------------------------------------------------------ BAB 4
s = baca(r"Isi_Laporan\BAB_04.tex")
s = ganti(s, r"log kejadian Firebase 28 Okt--7 Nov & Lampiran B &", r"log kejadian Firebase 28 Okt--7 Nov & Subbab 1.1.2 dan Bab 5 &")
s = ganti(s, r"dari riwayat Firebase (log Lampiran 2)", r"dari riwayat Firebase (Subbab 4.3.5)")
s = ganti(s, r"tanpa benar-benar menguras aki (log Lampiran 3).", r"tanpa benar-benar menguras aki (Subbab 4.3.3.1).")
d_isi = ganti(d_isi, r"\label{tab:lamp-D-1}", r"\label{tab:a-4-tugas}")
d_isi = ganti(d_isi, r"Aisya menjadi PIC Lampiran karena sekaligus menyusun \LaTeX{}.",
              r"Aisya menjadi PIC Lampiran karena sekaligus menyusun \LaTeX{}. Lampiran A--E yang semula direncanakan tidak dipakai pada versi akhir karena templat C-501 tidak memuat lampiran; isinya dilebur ke bab terkait.")
s = s.rstrip() + "\n\n\n\\section{Pembagian Tugas dan Tanggung Jawab Tim}\\label{sec:4.5}\n\n" + d_isi + "\n"
tulis(r"Isi_Laporan\BAB_04.tex", s)

# ------------------------------------------------------------------ BAB 5
s = baca(r"Isi_Laporan\BAB_05.tex")
s = ganti(s, r"Prosedur tersedia (log Lampiran 3);", r"Prosedur tersedia (Subbab 4.3.3.1);")
i = s.index(r"\label{tab:a-5-1}")
j = s.index(r"\endgroup", i) + len(r"\endgroup")
e_fig = e_fig.replace(r"\begin{figure}[H]", r"\begin{figure}[htbp]")
for a, b in (("fig:a-F-1", "fig:a-5-web1"), ("fig:a-F-2", "fig:a-5-web2"), ("fig:a-F-3", "fig:a-5-web3"), ("fig:a-F-4", "fig:a-5-web4"), ("fig:a-F-5", "fig:a-5-web5")):
    e_fig = e_fig.replace(a, b)
paragraf = ("\n\nGambar~\\ref{fig:a-5-web1}--\\ref{fig:a-5-web5} adalah bukti pendukung Tabel~\\ref{tab:a-5-1} yang tidak ditampilkan pada Subbab 4.3.5: pesan galat saat masuk, "
            "mode gelap, log kejadian, tampilan ponsel, dan koneksi ESP32 serta \\textit{dashboard} ke broker EMQX. Semua tangkapan layar diambil dari "
            "\\url{https://lsh-a02.vercel.app} saat terhubung ke ESP32 asli pada 18 November 2026.\n\n")
s = s[:j] + paragraf + e_fig + "\n" + s[j:]
tulis(r"Isi_Laporan\BAB_05.tex", s)

# ------------------------------------------------------------------ BAB 6: kolom Asal Tabel 6.1 dan rujukan log
s = baca(r"Isi_Laporan\BAB_06.tex")
for a, b in ((r"& Lampiran A R5 \\", r"& Subbab 1.1.2 dan 1.5.1 \\"), (r"& R8 \\", r"& Subbab 1.5.4 \\"), (r"& R10 \\", r"& Subbab 1.5.2 \\"),
             (r"& R13 \\", r"& Subbab 1.5.5 \\"), (r"& R9 \\", r"& Subbab 4.4.3 \\"), (r"& Log Lampiran 1; R14 \\", r"& Simulasi \textit{replay} \cite{a-A6} \\")):
    s = ganti(s, a, b)
s = ganti(s, r"syarat agar perlindungan bekerja wajar (log Lampiran 3).", r"syarat agar perlindungan bekerja wajar (Subbab 4.3.3.1).")
tulis(r"Isi_Laporan\BAB_06.tex", s)
print("ok")
