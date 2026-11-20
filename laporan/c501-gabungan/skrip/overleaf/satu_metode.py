r"""Hanya satu metode kuantifikasi kurtailmen yang ditampilkan (permintaan Aisya 20 Nov 2026):
"Metode B" -> "metode hari referensi"; semua pembanding Metode A (28,53 kWh) dihapus.
Menulis dua versi:
  - versi bersih ke <thesis>/...
  - versi bertanda merah (\textcolor{red}{...}; baris yang dihapus diberi komentar % [DIHAPUS]) ke <merah>/...
"""
import os
import sys

T, M = sys.argv[1], sys.argv[2]
DEL = "__HAPUS__"

UBAH = {
    "Isi_Laporan/BAB_01.tex": [
        ("dengan Metode B yang memakai profil hari cerah 8 Juli 2026 sebagai acuan potensi",
         "dengan metode hari referensi, yang memakai profil hari cerah 8 Juli 2026 sebagai acuan potensi"),
        (r"\caption{Metode B pada 1 Juli 2026: potensi PV", r"\caption{Penaksiran energi terbuang pada 1 Juli 2026: potensi PV"),
        (r"\caption{Energi PV terbuang per hari baterai penuh, Juli 2026, Metode B \cite{z-Z37}}", r"\caption{Energi PV terbuang per hari baterai penuh, Juli 2026 \cite{z-Z37}}"),
        (r"Energi terbuang Juli (Metode B) & \textbf{36,19 kWh}", r"Energi terbuang Juli & \textbf{36,19 kWh}"),
        ("Pembanding: Metode A (profil rata-rata hari tidak penuh) & 28,53 kWh (4,2 \\%) & Perkiraan rendah, lembar yang sama \\\\ \\hline\n", DEL),
        ("Metode B dipilih karena profil hari referensinya berasal dari satu hari nyata yang seluruh dayanya terambil, sehingga bentuk kurva siang--sore tidak tertekan oleh hari-hari mendung. Metode A, yang memakai rata-rata semua jam tidak penuh, memberikan angka lebih rendah (28,53 kWh) karena rata-ratanya ikut memuat jam berawan; selisih kedua metode memberi gambaran ketidakpastian taksiran.",
         "Profil hari referensi dipakai karena berasal dari satu hari nyata yang seluruh dayanya terambil, sehingga bentuk kurva siang--sore tidak tertekan oleh hari-hari mendung, dan profil itu diskalakan setiap hari dengan produksi pagi sehingga tetap mengikuti cuaca hari yang dihitung."),
        ("menurut Metode B (profil hari referensi 8 Juli 2026), sama dengan Subbab 1.1.2; Metode A memberi 28,5 kWh.",
         "menurut metode hari referensi (profil 8 Juli 2026), sama dengan Subbab 1.1.2."),
        ("berbeda dari Metode B; yang dipakai dari simulasi hanya rasio serapannya, lalu diterapkan pada 36,19 kWh Metode B",
         "berbeda dari hasil Subbab 1.1.2; yang dipakai dari simulasi hanya rasio serapannya, lalu diterapkan pada 36,19 kWh hasil Subbab 1.1.2"),
        ("(36,19 kWh per bulan menurut Metode B)", "(36,19 kWh per bulan, Subbab 1.1.2)"),
        ("Kurtailmen 3 bulan/tahun, Metode B &", "Kurtailmen 3 bulan/tahun &"),
        ("Kurtailmen 6 bulan/tahun, Metode B &", "Kurtailmen 6 bulan/tahun &"),
        ("Kurtailmen 9 bulan/tahun, Metode B &", "Kurtailmen 9 bulan/tahun &"),
        ("12 bulan/tahun, Metode A (pembanding) & 28,5 & 27,4 & 36.970 & 27 bln \\\\ \\hline\n", DEL),
        (r"\textbf{12 bulan/tahun, Metode B (dasar)} &", r"\textbf{Kurtailmen 12 bulan/tahun (dasar)} &"),
        ("yang dibutuhkan Metode B sebagai profil referensi", "yang dibutuhkan sebagai profil referensi"),
        (r"Energi PV terbuang, Metode B (dasar) & \textbf{36,2 kWh}", r"Energi PV terbuang & \textbf{36,2 kWh}"),
        ("Energi PV terbuang, Metode A (pembanding) & 28,5 kWh & Rata-rata jam tidak penuh \\\\ \\hline\n", DEL),
        (r"96,2 \% $\times$ Metode B", r"96,2 \% $\times$ 36,2 kWh"),
    ],
    "Isi_Laporan/BAB_06.tex": [
        ("energi PV terbuang 36,19 kWh (Metode B);", "energi PV terbuang 36,19 kWh (Subbab 1.1.2);"),
        ("Kurtailmen Juli 2026 (Metode B) &", "Kurtailmen Juli 2026 &"),
        ("Angka ini batas atas, karena memakai Metode B dan menganggap seluruh energi terserap menggantikan listrik PLN.",
         "Angka ini batas atas, karena menganggap seluruh energi terserap menggantikan listrik PLN."),
    ],
    "Isi_Laporan/BAB_07.tex": [
        (r"(5,2 \% potensi; Metode B)", r"(5,2 \% potensi PV)"),
    ],
    "Isi_Laporan/LAMPIRAN.tex": [
        (r"36,19 kWh/bulan (Metode B, dasar); 28,53 kWh/bulan (Metode A, pembanding); 5,2 \% potensi PV",
         r"36,19 kWh/bulan; 5,2 \% potensi PV (metode hari referensi)"),
    ],
    "Main/Intisari.tex": [
        (r"atau 5,2 \% potensi PV (Metode B, profil hari referensi).", r"atau 5,2 \% potensi PV (metode profil hari referensi)."),
    ],
}


def merah(baru, lama):
    if baru == DEL:
        return "% [DIHAPUS] " + lama.strip().split("&")[0].strip() + "\n"
    # caption / sel tabel: warnai bagian teksnya saja, jangan bungkus perintah \caption{
    if baru.startswith("\\caption{"):
        isi = baru[len("\\caption{"):]
        if isi.endswith("}}"):
            return "\\caption{\\textcolor{red}{" + isi[:-1] + "}}"
        return "\\caption{\\textcolor{red}{" + isi + "}"
    if " & " in baru or baru.endswith("&"):
        sel, sisa = baru.split("&", 1)
        return "\\textcolor{red}{" + sel.strip() + "} &" + sisa
    return "\\textcolor{red}{" + baru + "}"


for f, daftar in UBAH.items():
    s = open(os.path.join(T, f), encoding="utf-8").read()
    bersih, red = s, s
    for lama, baru in daftar:
        assert bersih.count(lama) == 1, (f, bersih.count(lama), lama[:80])
        bersih = bersih.replace(lama, "" if baru == DEL else baru)
        red = red.replace(lama, merah(baru, lama))
    for k in ("Metode A", "Metode B"):
        assert k not in bersih, (f, k)
    open(os.path.join(T, f), "w", encoding="utf-8", newline="\n").write(bersih)
    os.makedirs(os.path.dirname(os.path.join(M, f)), exist_ok=True)
    open(os.path.join(M, f), "w", encoding="utf-8", newline="\n").write(red)
print("ok")
