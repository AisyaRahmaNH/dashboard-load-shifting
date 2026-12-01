"""Sisipkan Bukti B13 (Figma Make) di BAB_07 dan Lampiran E; geser B13-B22 menjadi B14-B23.
Pemakaian: python tambah_bukti_figma.py <BAB_07.tex> <LAMPIRAN.tex> <lampiran_e.tex keluaran>
"""
import re, sys

p7, plamp, pe = sys.argv[1:4]
b7 = open(p7, encoding="utf-8").read()
lamp = open(plamp, encoding="utf-8").read()
assert "Figma Make (desain" not in b7, "sudah pernah ditambahkan"


def geser(s):
    s = re.sub(r"lamp-e-b(\d+)", lambda m: "lamp-e-b%d" % (int(m.group(1)) + (int(m.group(1)) >= 13)), s)
    return re.sub(r"(?<![\w-])B(\d+)(?!\d)", lambda m: "B%d" % (int(m.group(1)) + (int(m.group(1)) >= 13)), s)


k = lamp.index("\\lampiran{E}")
lamp_d, lamp_e = lamp[:k], geser(lamp[k:])
b7 = geser(b7)

# --- BAB 7: baris tabel, kalimat pengantar, dan narasi 7.2.3 ---
baris_b12 = [l for l in b7.splitlines() if l.startswith("B12 & ")][0]
b7 = b7.replace(baris_b12, baris_b12 + "\n"
                "B13 & Figma Make: riwayat versi desain antarmuka \\textit{dashboard} web oleh akun penulis & [isi tanggal]--13 Okt 2026 "
                "& Gambar~\\ref{fig:lamp-e-b13} & \\ref{subsec:kontribusi_tahap3} \\\\ \\hline", 1)
lama = "Penulis membangun \\textit{dashboard} web React--TypeScript beserta seluruh halamannya,"
assert b7.count(lama) == 1
b7 = b7.replace(lama, "Penulis merancang tampilan awal \\textit{dashboard} pada Figma Make (Bukti B13), lalu membangun "
                      "\\textit{dashboard} web React--TypeScript beserta seluruh halamannya,")
lama = "riwayat suntingan naskah, papan tugas, dan percakapan tim"
assert b7.count(lama) == 1
b7 = b7.replace(lama, "riwayat suntingan naskah, riwayat desain antarmuka, papan tugas, dan percakapan tim")

# --- Lampiran E: gambar B13 sesudah B12 ---
akhir_b12 = "\\label{fig:lamp-e-b12}\n\\end{figure}\n"
assert lamp_e.count(akhir_b12) == 1
gambar = ("\n\\begin{figure}[H]\n\\centering\n"
          "\\tempatgambar[7cm]{Figma Make proyek desain \\textit{dashboard}: menu \\textit{Version history} yang memperlihatkan "
          "versi desain beserta tanggal, jam, dan nama akun penulis, ditambah satu tampilan halaman \\textit{dashboard} hasil desain. "
          "Kode hasil desain ini menjadi \\textit{commit} pertama repositori (Bukti B3).}\n"
          "\\caption[Bukti B13: riwayat versi desain antarmuka pada Figma Make]{Bukti B13: riwayat versi desain antarmuka "
          "\\textit{dashboard} pada Figma Make oleh akun penulis ([isi tanggal]--13 Oktober 2026), memperkuat "
          "Subbab~\\ref{subsec:kontribusi_tahap3}}\\label{fig:lamp-e-b13}\n\\end{figure}\n")
lamp_e = lamp_e.replace(akhir_b12, akhir_b12 + gambar)

open(p7, "w", encoding="utf-8", newline="\n").write(b7)
open(plamp, "w", encoding="utf-8", newline="\n").write(lamp_d + lamp_e)
open(pe, "w", encoding="utf-8", newline="\n").write(lamp_e)
print("selesai")
