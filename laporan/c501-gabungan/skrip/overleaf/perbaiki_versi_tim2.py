"""Perbaikan lanjutan versi tim: sisa data di luar Juli 2026 yang terbawa dari versi lama.
- Bab 4.3.5 indeks awan: 299/267 hari, musim hujan Nov-Feb, contoh 29 Agustus -> data Juli 2026 (teks versi Juli, commit 3f19242).
- Hari Simulasi Beban 29 Agustus 2026 -> 1 Juli 2026 (sama dengan dashboard).
- Bab 1.1.2: "proyeksi tahunan (Juli x 12)" -> angka per bulan (sesuai Subbab 1.5 versi tim).
Gambar a_03, a_13, a_14 diganti versi Juli (disalin terpisah)."""
import sys

T = sys.argv[1]        # .../ovl3/thesis
LAMA4 = sys.argv[2]    # BAB_04 versi Juli (3f19242)


def baca(f):
    return open(f, encoding="utf-8").read().replace("\r\n", "\n")


def ganti(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120])
    return s.replace(a, b)


b4 = baca(f"{T}/Isi_Laporan/BAB_04.tex")
lama = baca(LAMA4).split("\n")
for awal_tim, awal_lama in (("Dari 299 hari data lengkap", "Dari 28 hari data lengkap Juli 2026"),
                            (r"\caption{Potensi PV hasil profil langit cerah", r"\caption{Potensi PV hasil profil langit cerah"),
                            ("Indeks ini divalidasi terhadap data satelit", "Indeks ini divalidasi terhadap data satelit"),
                            (r"\caption{Validasi indeks langit harian", r"\caption{Validasi indeks langit harian")):
    bt = [x for x in b4.split("\n") if x.startswith(awal_tim)]
    bl = [x for x in lama if x.startswith(awal_lama)]
    assert len(bt) == 1 and len(bl) == 1, (awal_tim, len(bt), len(bl))
    b4 = ganti(b4, bt[0], bl[0])
b4 = ganti(b4, "29 Agustus 2026", "1 Juli 2026", n=2)
for k in ("299 hari", "267", "musim hujan)", "Agustus 2026"):
    assert k not in b4, k
open(f"{T}/Isi_Laporan/BAB_04.tex", "w", encoding="utf-8", newline="\n").write(b4)

b1 = baca(f"{T}/Isi_Laporan/BAB_01.tex")
b1 = ganti(b1, r"proyeksi tahunan pada Subbab~\ref{sec:1.5} (Juli $\times$ 12) harus dibaca sebagai taksiran batas atas, bukan angka tahunan terukur",
           r"angka ekonomi per bulan pada Subbab~\ref{sec:1.5}, yang menganggap setiap bulan seperti Juli, harus dibaca sebagai taksiran batas atas, bukan hasil pengukuran sepanjang tahun")
open(f"{T}/Isi_Laporan/BAB_01.tex", "w", encoding="utf-8", newline="\n").write(b1)
print("ok")
