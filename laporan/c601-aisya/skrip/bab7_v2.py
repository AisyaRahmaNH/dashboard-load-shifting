"""Sesuaikan Bab 7 (Kontribusi) dengan C-601 versi 2, yaitu Bab 1-6 = C-501 apa adanya.
Pemakaian: python bab7_v2.py <bab7 masukan> <BAB_07.tex keluaran>
"""
import sys

s = open(sys.argv[1], encoding="utf-8").read()
B = "\\"
R = [
    ("bukti bernomor pada Subbab~" + B + "ref{sec:bukti_kontribusi} dan Lampiran~A.",
     "bukti bernomor pada Subbab~" + B + "ref{sec:bukti_kontribusi} dan Lampiran~E."),
    ("dipetakan ke tahapan yang sama dengan struktur dokumen C-501, ditambah tahap koordinasi proyek.",
     "dipetakan ke tahapan yang sama dengan Bab 1--6, ditambah tahap koordinasi proyek."),
    ("Subbab 1.5.1--1.5.5 dokumen C-501 (Subbab~" + B + "ref{sec:c601-3.1} dokumen ini), termasuk",
     "Subbab~" + B + "ref{sec:1.5.1}--" + B + "ref{sec:1.5.5}, termasuk"),
    ("(Subbab 1.1.2--1.1.3 dokumen C-501)", "(Subbab~" + B + "ref{sec:1.1.2}--" + B + "ref{sec:1.1.3})"),
    ("dipakai pada Bab 6 dan Intisari C-501.", "dipakai pada Bab 6, Intisari, dan Ringkasan Eksekutif."),
    ("Subbab 1.5.1--1.5.5 C-501 ditulis seluruhnya", "Subbab~" + B + "ref{sec:1.5.1}--" + B + "ref{sec:1.5.5} ditulis seluruhnya"),
    ("kemudian menyusun rubrik dan matriks keputusan berbobot platform.",
     "kemudian merangkumnya dalam tabel komparasi platform."),
    ("Subbab 3.4 dan matriks keputusan platform pada C-501 (Subbab~" + B + "ref{sec:3.4} dan " + B + "ref{sec:c601-3.3} dokumen ini) dengan hasil Firebase 4,60, Node-RED 3,15, dan ThingSpeak 2,75.",
     "Subbab~" + B + "ref{sec:3.4} beserta Tabel~" + B + "ref{tab:a-3-1}, yang menghasilkan pilihan Firebase dengan " + B + "textit{dashboard} kustom."),
    ("serta Subbab 4.3.5 dan 4.4 C-501 (Subbab~" + B + "ref{sec:4.3.5} dan " + B + "ref{sec:4.4} dokumen ini).",
     "serta Subbab~" + B + "ref{sec:4.3.5} dan " + B + "ref{sec:4.4}."),
    ("Subbab 5.1.9 C-501 (Subbab~" + B + "ref{sec:5.1.9} dokumen ini) beserta", "Subbab~" + B + "ref{sec:5.1.9} beserta"),
    ("serta percakapan koordinasi tim (Lampiran~A).", "serta percakapan koordinasi tim (Lampiran~E)."),
    ("dan percakapan tim pada Lampiran~A.", "dan percakapan tim pada Lampiran~E."),
    ("Percakapan WhatsApp koordinasi tim (Lampiran~A)", "Percakapan WhatsApp koordinasi tim (Lampiran~E)"),
    ("Pemilihan solusi dan platform memakai matriks keputusan berbobot (Persamaan~" + B + "ref{eq:c601-wsm})",
     "Pemilihan solusi memakai matriks keputusan berbobot (Persamaan~" + B + "ref{eq:c601-wsm}, Subbab~" + B + "ref{sec:c601-2.11})"),
    ("serta NPV (Persamaan~" + B + "ref{eq:c601-pb} dan " + B + "ref{eq:c601-npv})",
     "serta NPV (Persamaan~" + B + "ref{eq:c601-pb} dan " + B + "ref{eq:c601-npv}, Subbab~" + B + "ref{sec:c601-2.10})"),
    ("Prinsip hak akses minimum (" + B + "textit{least privilege}) menyatakan bahwa setiap pengguna hanya diberi akses yang benar-benar diperlukan.",
     "Prinsip hak akses minimum (Subbab~" + B + "ref{sec:c601-2.9.7}) menyatakan bahwa setiap pengguna hanya diberi akses yang benar-benar diperlukan."),
    ("Selisih ini hanya bermakna apabila kedua jam tersinkron, karena galat jam ikut terbaca sebagai latensi.",
     "Selisih ini hanya bermakna apabila kedua jam tersinkron, karena galat jam ikut terbaca sebagai latensi (Subbab~" + B + "ref{sec:c601-2.9.6})."),
    ("dengan kriteria kesesuaian fungsional ISO/IEC 25010 " + B + "cite{a-A47}.",
     "dengan kriteria kesesuaian fungsional ISO/IEC 25010 (Subbab~" + B + "ref{sec:c601-2.12}) " + B + "cite{c6-SWEBOK}."),
]
for a, b in R:
    n = s.count(a)
    if n != 1:
        print("PERINGATAN (%d): %s" % (n, a[:80]))
    s = s.replace(a, b)
s = s.replace(B + "cite{a-A47}", B + "cite{c6-SWEBOK}")
open(sys.argv[2], "w", encoding="utf-8", newline="\n").write(s)
print("ok; sisa c601-3:", s.count("c601-3"), "dokumen ini:", s.count("dokumen ini)"))
