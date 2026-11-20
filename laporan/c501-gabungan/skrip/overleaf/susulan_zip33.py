"""Susulan khusus zip (3)(3): teks yang ditulis ulang tim sehingga skrip lama tidak cocok.
Pemakaian: python susulan_zip33.py <folder thesis atau merah> [merah]
"""
import os, re, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
TAG = "\\textcolor{red}{"


def warna(t):
    f = (lambda m: TAG + m.group(1) + "}") if MERAH else (lambda m: m.group(1))
    return re.sub(r"\[\[(.*?)\]\]", f, t, flags=re.S)


def buka(rel):
    for c in (os.path.join(D, rel), os.path.join(D, "thesis", rel)):
        if os.path.exists(c):
            return c
    raise SystemExit("file tidak ada: " + rel)


def olah(rel, daftar):
    p = buka(rel)
    s = open(p, encoding="utf-8").read()
    for lama, baru, n in daftar:
        c = s.count(lama)
        if c != n:
            raise SystemExit("%s: '%s' ditemukan %d, harus %d" % (rel, lama[:70], c, n))
        s = s.replace(lama, warna(baru))
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("ok", rel, len(daftar))


olah("Isi_Laporan/BAB_04.tex", [
    ("Semua fitur pada Tabel 5.1 berhasil", "Semua fitur pada Tabel~[[\\ref{tab:a-5-1}]] berhasil", 1),
    ("per peran sesuai Tabel 5.1, termasuk", "per peran sesuai Tabel~[[\\ref{tab:a-5-1}]], termasuk", 1),
    ("Gambar~4.1 memperlihatkan \\textit{single line diagram}-nya", "Gambar~[[\\ref{fig:i-4-1}]] memperlihatkan \\textit{single line diagram}-nya", 1),
    ("tidak saling konflik daya \\textbf{} \\\\ \\hline", "tidak saling konflik daya \\\\ \\hline", 1),
    ("(RELAY\\_PINS = \\{33, 25, 26\\}). IN1 GPIO26, IN2 GPIO25, IN3 GPIO33, IN4 GPIO32. ",
     "(RELAY\\_PINS = \\{33, 25, 26\\}). [[Dokumen PCB awal menulis]] IN1 GPIO26, IN2 GPIO25, IN3 GPIO33, IN4 GPIO32[[; pemetaan pada Tabel~\\ref{tab:i-4-3} mengikuti firmware 18 November]].", 1),
    ("EMQX Cloud Serverless (Subbab 5.2.4).", "EMQX Cloud Serverless (Subbab~[[\\ref{sec:5.2.5}]]).", 1),
    ("batas DoD 50 \\% (Subbab 5.2.2) \\\\ \\hline", "batas DoD 50 \\% (Subbab~[[\\ref{sec:5.2.2}]]) \\\\ \\hline", 1),
    ("15 spesifikasi luaran akan dirincikan pada Tabel~\\ref{tab:h-4-2} ", "[[Lima belas spesifikasi luaran dirinci pada]] Tabel~\\ref{tab:h-4-2}[[.]]", 1),
])

olah("Isi_Laporan/BAB_01.tex", [
    ("yaitu Bapak Bravo Drajat Niti Totowibowo (PT Global Media Data Prima (GMDP)) atau yang selanjutnya disebut Narasumber 2,",
     "yaitu [[Narasumber 2]],", 1),
    ("LED 10 W yang mewakili pengisi daya kendaraan listrik (CH3), dapat diubah dari \\textit{dashboard}.",
     "LED 10 W yang mewakili pengisi daya kendaraan listrik (CH3)[[; urutan ini disimpan di firmware dan hanya ditampilkan di \\textit{dashboard}]].", 1),
])

# sitasi 2.9.3--2.9.4 (hanya di wilayah subbab tersebut)
p = buka("Isi_Laporan/BAB_02.tex")
s = open(p, encoding="utf-8").read()
a = s.index("\\label{sec:2.9.3}")
b = s.index("\\label{sec:2.9.5}", a)
w = s[a:b]
for lama, baru in (("merawat server sendiri \\cite{i-2}", "merawat server sendiri [[\\cite{a-A13}]]"),
                   ("(JWT) \\cite{i-2}", "(JWT) [[\\cite{a-A13}]]"),
                   ("hanya mengubah bagian itu \\cite{a-A15}", "hanya mengubah bagian itu [[\\cite{a-A17}]]"),
                   ("terdeteksi saat kompilasi \\cite{a-A15}", "terdeteksi saat kompilasi [[\\cite{a-A17}]]")):
    assert w.count(lama) == 1, lama
    w = w.replace(lama, warna(baru))
s = s[:a] + w + s[b:]
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok BAB_02 sitasi")

# Ringkasan: hasil uji lapangan indikatif
p = buka("Main/Ringkasan_Eksekutif.tex")
s = open(p, encoding="utf-8").read()
k = "dan selama kelebihan listrik masih ada isi baterai tidak terpakai."
assert s.count(k) == 1
s = s.replace(k, k + " " + warna("[[Kedua hari pengujian tidak sepenuhnya setara, sehingga hasil ini masih bersifat awal.]]"))
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok Ringkasan")
