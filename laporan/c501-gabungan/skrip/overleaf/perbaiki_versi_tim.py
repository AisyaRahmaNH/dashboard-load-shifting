"""Perbaikan versi tim Overleaf (zip revisi 19 Nov (3)), basis C0 Rp1.001.910 tetap.
1. 9 entri referensi internal yang hilang dikembalikan (penyebab sitasi [?]).
2. Kurung kurawal berlebih di Revisi_00.tex (sudah diperbaiki sebelum skrip ini; dicek saja).
3. Path flowchart baru: fig/Flowchart_... -> Flowchart_... (sudah; dicek saja).
4. Sebutan data 12 bulan di Bab 4 dan Bab 5 diganti basis Juli 2026.
5. Rujukan lampiran salah di Bab 1 dan Bab 6.
6. Caption grafik a_01/a_02 tanpa "seperti Juli"; satu kalimat penghubung di Bab 1.
"""
import re
import sys

T = sys.argv[1]          # .../ovl3/thesis
LAMA = sys.argv[2]       # .../untuk_overleaf/thesis (versi saya sebelumnya, sumber teks referensi & Bab 4)


def baca(f, akar=T):
    return open(f"{akar}/{f}", encoding="utf-8").read().replace("\r\n", "\n")


def tulis(f, s):
    open(f"{T}/{f}", "w", encoding="utf-8", newline="\n").write(s)


def ganti(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120])
    return s.replace(a, b)


# ---------------------------------------------------------------- 1. Referensi
pola = r"(?ms)^\\bibitem\{([^}]*)\}(.*?)(?=^\\bibitem\{|\Z)"
tim = re.findall(pola, baca("Main/Referensi.tex"))
lama = re.findall(pola, baca("Main/Referensi.tex", LAMA))
isi_lama = dict(lama)
kunci_tim = [k for k, _ in tim]
urut_lama = [k for k, _ in lama]
hilang = [k for k in urut_lama if k not in kunci_tim]
hasil = list(tim)
for k in hilang:
    i = urut_lama.index(k)
    pendahulu = next((urut_lama[j] for j in range(i - 1, -1, -1) if urut_lama[j] in [x for x, _ in hasil]), None)
    pos = 0 if pendahulu is None else [x for x, _ in hasil].index(pendahulu) + 1
    teks = isi_lama[k]
    if not teks.endswith("\n\n"):
        teks = teks.rstrip("\n") + "\n\n"
    hasil.insert(pos, (k, teks))
s = "".join(f"\\bibitem{{{k}}}" + v for k, v in hasil)
tulis("Main/Referensi.tex", s.rstrip() + "\n")
print("referensi dikembalikan:", hilang)

# ---------------------------------------------------------------- 2-3. cek perbaikan kompilasi
assert "{19/11/2026}}" not in baca("Catatan_Revisi/Revisi_00.tex")
assert "{fig/Flowchart_" not in baca("Isi_Laporan/BAB_04.tex")

# ---------------------------------------------------------------- 4. Bab 4: tanpa data 12 bulan
s = baca("Isi_Laporan/BAB_04.tex")
s = ganti(s, "Data inverter rumah (Agu 2025--Agu 2026), log uji fungsi", "Data inverter rumah (Juli 2026), log uji fungsi")
s = ganti(s, "pengguna memilih tanggal (mulai 1 Agustus 2025) dan grafik", "pengguna memilih tanggal dan grafik")
s = ganti(s, "Menu ini menampilkan identitas rumah, rata-rata beban dan aki per bulan dan per jam dari data DESS 12 bulan, serta kartu Cuaca Setahun yang membandingkan indeks langit data inverter dengan NASA POWER dan Open-Meteo (ERA5).",
          "Menu ini menampilkan identitas rumah, rata-rata beban dan aki per jam dari data DESS Juli 2026, dan proyeksi per bulan dengan basis Juli 2026 (Subbab 1.5). Kartu Cuaca membandingkan indeks langit data inverter dengan satelit NASA POWER pada hari-hari Juli 2026.")
lama4 = baca("Isi_Laporan/BAB_04.tex", LAMA)
for awal in (r"\item \textbf{Bersihkan data.}", r"\item \textbf{Profil langit cerah", r"\item \textbf{Indeks per slot.}", r"\item \textbf{Slot saat aki penuh.}"):
    baris_tim = [b for b in s.split("\n") if b.startswith(awal)]
    baris_lama = [b for b in lama4.split("\n") if b.startswith(awal)]
    assert len(baris_tim) == 1 and len(baris_lama) == 1, (awal, len(baris_tim), len(baris_lama))
    s = ganti(s, baris_tim[0], baris_lama[0])
s = ganti(s, r"k(t) = P\_PV(t) $\div$ P\_cerah(b, s);   P\_potensi(t) = P\_cerah(b, s) $\times$ k\_isi(t)",
          r"k(t) = P\_PV(t) $\div$ P\_cerah(s);   P\_potensi(t) = P\_cerah(s) $\times$ k\_isi(t)")
assert "(b, s)" not in s and "2025" not in s and "12 bulan" not in s
tulis("Isi_Laporan/BAB_04.tex", s)

s = baca("Isi_Laporan/BAB_05.tex")
s = ganti(s, "20 & Menu Rumah 4,95 kWp & Semua & Grafik beban/aki dan cuaca setahun tampil &", "20 & Menu Rumah 4,95 kWp & Semua & Grafik beban/aki dan kartu cuaca tampil &")
tulis("Isi_Laporan/BAB_05.tex", s)

# ---------------------------------------------------------------- 5. rujukan lampiran
s = baca("Isi_Laporan/BAB_01.tex")
s = ganti(s, "Pembagian tugas, anggaran, jadwal & 4.4, Lampiran D & Semua", "Pembagian tugas, anggaran, jadwal & 4.4, Lampiran C & Semua")
s = ganti(s, " Kemampuan ini dicantumkan pada pemetaan CPL-5 (Lampiran E).", "")

# ---------------------------------------------------------------- 6. caption grafik
s = ganti(s, r"\caption{Waktu pengembalian modal alternatif S1, S4, S5, dan S6 terhadap umur pakainya dalam bulan (basis Juli 2026, setiap bulan dianggap seperti Juli)}",
          r"\caption{Waktu pengembalian modal alternatif S1, S4, S5, dan S6 terhadap umur pakainya dalam bulan (basis Juli 2026, proyeksi)}")
s = ganti(s, r"\caption{Payback S5 sebagai fungsi porsi bulan dengan kurtailmen seperti Juli 2026}",
          r"\caption{Payback S5 terhadap perkiraan lama kurtailmen dalam setahun (basis Juli 2026)}")
s = ganti(s, r"bulan lain dianggap tanpa kurtailmen. Rasio serapan 96,2 \% diambil dari simulasi ambang 98 \% pada data Juli.",
          r"bulan lain dianggap tanpa kurtailmen. Rasio serapan 96,2 \% diambil dari simulasi ambang 98 \% pada data Juli. "
          r"Pada Gambar~\ref{fig:a-1-2} porsi itu dinyatakan sebagai perkiraan lama kurtailmen dalam setahun: 2 bulan (17 \%), 6 bulan (50 \%), dan 1 tahun (100 \%).")
tulis("Isi_Laporan/BAB_01.tex", s)

s = baca("Isi_Laporan/BAB_06.tex")
s = ganti(s, "syarat agar perlindungan bekerja wajar (log Lampiran 3).", "syarat agar perlindungan bekerja wajar (Subbab 4.3.3.1).")
tulis("Isi_Laporan/BAB_06.tex", s)
print("ok")

# ---------------------------------------------------------------- tambahan: Lampiran A baris P8
s = baca("Isi_Laporan/LAMPIRAN.tex")
if "Firmware; log Lampiran 3" in s:
    tulis("Isi_Laporan/LAMPIRAN.tex", ganti(s, "Firmware; log Lampiran 3", "Firmware; Subbab 4.3.3.1"))
