"""Hapus sebutan cuaca dari semua bagian Aisya (permintaan 20 Nov 2026, malam).
Bab 1.5-1.5.5, Bab 4, 5.1.9-5.1.10, Intisari, Ringkasan, Referensi (a-A34 tidak dikutip lagi).
Pemakaian: python hapus_cuaca_aisya.py <folder thesis> [merah]
Teks baru bertanda [[...]] menjadi merah pada versi merah; pencocokan mengabaikan pembungkus merah lama.
"""
import os, re, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
TAG = "\\textcolor{red}{"


def warna(t):
    f = (lambda m: TAG + m.group(1) + "}") if MERAH else (lambda m: m.group(1))
    return re.sub(r"\[\[(.*?)\]\]", f, t, flags=re.S)


def peta(s):
    buang, pasangan, i = set(), [], 0
    while True:
        i = s.find(TAG, i)
        if i < 0:
            break
        d, k = 0, i + len(TAG) - 1
        for k in range(i + len(TAG) - 1, len(s)):
            if s[k] == "{":
                d += 1
            elif s[k] == "}":
                d -= 1
                if d == 0:
                    break
        buang.update(range(i, i + len(TAG)))
        buang.add(k)
        pasangan.append((i, k))
        i += len(TAG)
    idx = [j for j in range(len(s)) if j not in buang]
    return "".join(s[j] for j in idx), idx, pasangan


def ganti(s, lama, baru, semua=False):
    n = 0
    while True:
        norm, idx, pas = peta(s)
        p = norm.find(lama)
        if p < 0:
            break
        a, b = idx[p], idx[p + len(lama) - 1] + 1
        ubah = True
        while ubah:
            ubah = False
            for (o, c) in pas:
                if o < a <= c < b or (a <= o < b and c >= b):
                    na, nb = min(a, o), max(b, c + 1)
                    if (na, nb) != (a, b):
                        a, b, ubah = na, nb, True
        seg = peta(s[a:b])[0]
        q = seg.find(lama)
        s = s[:a] + seg[:q] + warna(baru) + seg[q + len(lama):] + s[b:]
        n += 1
        if not semua:
            break
    if n == 0:
        raise SystemExit("TIDAK KETEMU: " + lama[:90])
    return s


def olah(rel, daftar):
    p = os.path.join(D, rel)
    s = open(p, encoding="utf-8").read()
    for item in daftar:
        s = ganti(s, item[0], item[1], len(item) > 2)
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("ok", rel, len(daftar))


olah("Isi_Laporan/BAB_01.tex", [
    ("karena Juli berada pada musim kemarau, sedangkan pada musim hujan hari cerah lebih sedikit sehingga aki diperkirakan",
     "karena [[pada bulan-bulan lain produksi PV diperkirakan lebih rendah]] sehingga aki diperkirakan"),
    ("menurunkan ketahanan sistem pada hari mendung.", "menurunkan ketahanan sistem pada hari [[berproduksi rendah]]."),
    ("mengurangi kemampuan sistem pada hari mendung,", "mengurangi kemampuan sistem pada hari [[berproduksi rendah]],"),
    ("Simulasi menaksir kurtailmen dari radiasi Open-Meteo sehingga besar kurtailmennya",
     "Simulasi menaksir kurtailmen [[dengan cara yang berbeda dari metode hari referensi]], sehingga besar kurtailmennya"),
    ("memuat hari cerah tanpa sampel penuh (8 Juli)", "memuat hari [[berproduksi tinggi]] tanpa sampel penuh (8 Juli)"),
    ("Kedua, Juli berada pada musim kemarau, ketika hari cerah banyak dan surplus siang paling mungkin muncul,",
     "Kedua, [[Juli termasuk bulan dengan produksi PV tinggi]], ketika surplus siang paling mungkin muncul,"),
    ("pada bulan yang lebih berawan.", "pada bulan [[dengan produksi PV lebih rendah]]."),
    ("dan pada musim hujan hari cerah lebih jarang sehingga aki diperkirakan lebih jarang penuh.",
     "dan pada bulan [[dengan produksi PV lebih rendah]] aki diperkirakan lebih jarang penuh."),
])

olah("Isi_Laporan/BAB_04.tex", [
    ("indeks langit cerah, simulasi \\textit{replay}", "[[indeks produksi PV]], simulasi \\textit{replay}"),
    ("dibanding hari tanpa EMS dengan cuaca setara;", "dibanding hari tanpa EMS dengan [[produksi panel setara]];"),
    ("\\item \\textbf{Cuaca.} Pengujian berlangsung pada awal musim hujan di Yogyakarta, sehingga hari cerah untuk uji surplus terbatas.",
     "\\item \\textbf{[[Waktu pengujian.]]} [[Pengujian berlangsung pada November 2026, ketika hari dengan surplus PV yang cukup untuk uji terbatas.]]"),
    ("dan layanan awan. Garis", "dan layanan [[\\textit{cloud}]]. Garis"),
    ("jalur jarak jauh melalui layanan awan}", "jalur jarak jauh melalui layanan [[\\textit{cloud}]]}"),
    ("dalam beberapa jam cerah;", "dalam beberapa jam [[produksi panel penuh]];"),
    ("uji dalam ruangan atau cuaca mendung", "uji dalam ruangan atau [[saat produksi panel rendah]]"),
    ("cepat dibanding perubahan awan", "cepat dibanding perubahan [[daya panel]]"),
    ("Potensi ditaksir dari profil langit cerah dan indeks langit cerah berikut",
     "Potensi ditaksir dari [[profil PV acuan dan indeks produksi PV]] berikut"),
    ("\\subjudul{Perhitungan Indeks Langit Cerah}", "\\subjudul{[[Perhitungan Indeks Produksi PV]]}"),
    ("\\textbf{indeks langit cerah} (\\textit{clear-sky index}), yaitu perbandingan daya PV terukur terhadap daya PV pada langit cerah di jam dan bulan yang sama",
     "\\textbf{[[indeks produksi PV]]}, yaitu perbandingan daya PV terukur terhadap [[daya PV acuan]] di jam dan bulan yang sama"),
    ("dibuang dari perhitungan langit cerah karena", "dibuang dari perhitungan [[profil acuan]] karena"),
    ("\\item \\textbf{Profil langit cerah.} Untuk setiap slot s, daya langit cerah",
     "\\item \\textbf{[[Profil PV acuan.]]} Untuk setiap slot s, [[daya acuan]]"),
    ("berarti daya PV mendekati profil langit cerah.", "berarti daya PV mendekati [[profil acuan]]."),
    ("Potensi PV hasil profil langit cerah $\\times$ indeks langit cerah dibandingkan",
     "Potensi PV hasil [[profil PV acuan $\\times$ indeks produksi PV]] dibandingkan"),
    ("\\mathrm{cerah}", "\\mathrm{acuan}", True),
])

olah("Isi_Laporan/BAB_05.tex", [
    ("Grafik beban, aki, dan kartu cuaca tampil", "Grafik beban [[dan aki]] tampil"),
    ("yaitu hari tanpa alat dengan cuaca siang yang setara", "yaitu hari tanpa alat dengan [[produksi panel siang]] yang setara"),
    ("Kesetaraan cuaca diperiksa dari data inverter sendiri, karena data radiasi model Open-Meteo \\cite{a-A34} untuk kedua hari menyerupai langit cerah (6,2--6,8~kWh/m\\textsuperscript{2}), padahal tutupan awannya 80--100 \\%. ",
     "[[Kesetaraan kedua hari diperiksa dari data inverter.]] "),
    ("tidak berasal dari satu hari yang lebih cerah.", "tidak berasal dari [[perbedaan produksi panel]]."),
    ("ketika awan menurunkan daya panel surya pada pukul 10.33", "ketika daya panel surya [[turun]] pada pukul 10.33"),
])

olah("Main/Intisari.tex", [
    ("dari ekstrapolasi data sepuluh hari cerah dan", "dari ekstrapolasi data sepuluh hari dan"),
])

olah("Main/Ringkasan_Eksekutif.tex", [
    ("Pada siang hari yang cerah, panel menghasilkan", "Pada siang hari, panel menghasilkan"),
    ("agar tetap cukup pada musim hujan, sehingga pada musim kemarau kelebihan energinya sering terbuang.",
     "agar tetap cukup pada [[hari berproduksi rendah]], sehingga pada [[hari lain]] kelebihan energinya sering terbuang."),
    ("Pengatur waktu tidak dapat membedakan hari cerah dan hari mendung, sehingga pada hari mendung peralatan tetap menyala",
     "Pengatur waktu tidak dapat [[mengetahui apakah sedang ada kelebihan listrik]], sehingga pada hari [[produksi panel rendah]] peralatan tetap menyala"),
    ("Ketika awan datang dan baterai mulai terpakai", "Ketika [[produksi panel turun]] dan baterai mulai terpakai"),
])

# a-A34 (Open-Meteo) tidak dikutip lagi
for root, _, fs in os.walk(D):
    for f in fs:
        if f.endswith(".tex") and f != "Referensi.tex":
            assert "a-A34" not in open(os.path.join(root, f), encoding="utf-8").read(), f
p = os.path.join(D, "Main/Referensi.tex")
s = open(p, encoding="utf-8").read()
i = s.index("\\bibitem{a-A34}")
awal = s.rfind("\n", 0, i) + 1
assert not s.startswith(TAG, awal), "a-A34 di dalam pembungkus merah"
j = s.find("\n\n", i)          # entri berakhir di baris kosong berikutnya (jangan memotong pembungkus merah entri lain)
j = len(s) if j < 0 else j + 2
s = s[:i] + ("% [DIHAPUS] a-A34\n\n" if MERAH else "") + s[j:]
open(p, "w", encoding="utf-8", newline="\n").write(s)
print("ok Referensi")
