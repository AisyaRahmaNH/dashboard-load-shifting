"""Perbaikan bagian Aisya dari dokumen QC Naskah C-501 (V.0.1, 20 Nov 2026).
Pemakaian: python perbaikan_qc_aisya.py <folder thesis/ atau folder merah> [merah]
Teks baru ditandai [[...]]; versi bersih membuang tanda, versi merah menjadi \\textcolor{red}{...}.
Pencocokan pada versi merah mengabaikan pembungkus \\textcolor{red}{...} lama.
"""
import os, re, sys

D = sys.argv[1]
MERAH = len(sys.argv) > 2 and sys.argv[2] == "merah"
TAG = "\\textcolor{red}{"


def warna(t):
    if MERAH:
        return re.sub(r"\[\[(.*?)\]\]", lambda m: TAG + m.group(1) + "}", t, flags=re.S)
    return re.sub(r"\[\[(.*?)\]\]", lambda m: m.group(1), t, flags=re.S)


def peta(s):
    """Kembalikan (teks tanpa pembungkus merah, indeks asli tiap karakter, daftar pasangan pembungkus)."""
    buang, pasangan = set(), []
    i = 0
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


def ganti(s, lama, baru, semua=False, wajib=True):
    n = 0
    while True:
        norm, idx, pas = peta(s)
        p = norm.find(lama)
        if p < 0:
            break
        a, b = idx[p], idx[p + len(lama) - 1] + 1
        # perluas agar tidak memotong pembungkus merah lama
        ubah = True
        while ubah:
            ubah = False
            for (o, c) in pas:
                if o < a <= c < b or (a <= o < b and c >= b) or (o < a and c >= b and False):
                    na, nb = min(a, o), max(b, c + 1)
                    if (na, nb) != (a, b):
                        a, b, ubah = na, nb, True
        seg_norm = peta(s[a:b])[0]
        q = seg_norm.find(lama)
        pengganti = seg_norm[:q] + warna(baru) + seg_norm[q + len(lama):]
        s = s[:a] + pengganti + s[b:]
        n += 1
        if not semua:
            break
    if wajib and n == 0:
        raise SystemExit("TIDAK KETEMU: " + lama[:80])
    return s


def buka(rel):
    for c in (os.path.join(D, rel), os.path.join(D, "thesis", rel)):
        if os.path.exists(c):
            return c
    raise SystemExit("file tidak ada: " + rel)


def olah(rel, daftar):
    p = buka(rel)
    s = open(p, encoding="utf-8").read()
    for item in daftar:
        lama, baru = item[0], item[1]
        semua = len(item) > 2 and item[2]
        try:
            s = ganti(s, lama, baru, semua)
        except SystemExit as e:
            print("  LEWATI:", rel, "::", lama[:80])
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("ok", rel, len(daftar))


B4 = [
    ("& Subbab 5.1.10--5.1.11 &", "& Subbab~[[\\ref{sec:5.1.10}]] &"),
    ("sekitar 324 Wh nominal atau", "sekitar 324 Wh [[pada tegangan nominal 12 V (346 Wh bila dihitung pada 12,8 V)]] atau"),
    ("dan satu hari uji lapangan dengan varian firmware yang membaca data inverter dengan menggunakan PZEM-004T.",
     "dan satu hari uji lapangan dengan [[varian firmware yang membaca tegangan dan arus aki dari data inverter rumah, bukan dari INA226]]."),
    ("300 $\\div$ 220 $\\approx$ 1,36 A, atau 13,6 \\% rating relai 10 A; beban yang benar-benar terpasang (sekitar 100 W) hanya sekitar 0,45 A. Batas \\textit{derating} 60 \\% (6 A) baru terlewati oleh beban di atas sekitar 1.300 W",
     "[[300 $\\div$ 230 $\\approx$ 1,30 A, atau 13 \\% rating relai 10 A]]; beban yang benar-benar terpasang (sekitar 100 W) hanya sekitar [[0,43 A]]. Batas \\textit{derating} 60 \\% (6 A) baru terlewati oleh beban di atas sekitar [[1.380 W]]"),
    ("Konsumsi inverter tanpa beban (sekitar 0,3--0,5 A)", "Konsumsi inverter tanpa beban ([[sekitar 0,43 A terukur, Tabel~\\ref{tab:i-4-1}]])"),
    ("Firmware 18 Nov masih mengisi ts dengan time() $\\times$ 1000, sehingga resolusinya tetap 1 s dan harus diubah sebelum uji (log perubahan tim \\cite{a-A2}).",
     "[[Sejak firmware 18 November, ts diisi dari gettimeofday() sehingga beresolusi milidetik; sebelumnya ts diisi time() $\\times$ 1000 dan hanya beresolusi 1 s]] (log perubahan tim \\cite{a-A2})."),
    ("Hal ini dinyatakan terbuka agar penggunaan anggaran transparan.", "[[Nilai ini dicantumkan agar realisasi anggaran dapat ditelusuri.]]"),
    ("belum diuji di alat, karena tim memutuskan pada 16 November tidak ada uji ulang sebelum tenggat.",
     "[[belum diuji dengan prosedur Bab 5]], karena tim memutuskan pada 16 November tidak ada uji ulang sebelum tenggat. [[Firmware 18 November hanya dijalankan pada alat untuk pemeriksaan singkat lewat Serial dan uji fungsi \\textit{dashboard} (Subbab~\\ref{sec:5.1.9}); pemeriksaan itu tidak menggantikan uji proteksi dan uji pelepasan bertingkat.]]"),
    ("perintah MANUAL ON selama proteksi aktif hanya disimpan sebagai keinginan dan relai tetap OFF.",
     "[[perintah MANUAL tetap dijalankan walaupun proteksi tegangan rendah aktif, karena proteksi hanya melepas kanal AUTO; kanal MANUAL diputus oleh pemutus keras bila tegangan aki $\\leq$ 11,5 V selama 20 s.]]"),
    ("\\textbf{Rel} &", "\\textbf{[[Jalur tegangan]]} &", True),
    ("(Subbab 5.2.5) & Tidak", "(Subbab~[[\\ref{sec:5.2.7}]]) & Tidak", True),
    ("Alasan lengkapnya disajikan pada Subbab 5.2.5.", "Alasan lengkapnya disajikan pada Subbab~[[\\ref{sec:5.2.7}]]."),
    ("dengan beban siaga inverter (sekitar 0,8 A)",
     "dengan [[arus siaga sekitar 0,8 A (inverter tanpa beban sekitar 0,43 A ditambah modul kendali dengan tiga relai ON sekitar 0,36 A)]]"),
    ("\\caption{Kartu Status Logika (SoC) di halaman Pengaturan saat terhubung ke ESP32 asli: langkah 3 aktif karena tegangan aki turun ke 11,69 V ketika beban MANUAL menyala (18 November 2026)}",
     "\\caption[Kartu Status Logika (SoC) di halaman Pengaturan saat terhubung ke ESP32 asli]{Kartu Status Logika (SoC) di halaman Pengaturan saat terhubung ke ESP32 asli: langkah 3 [[(syarat lepas beban kanal AUTO, bukan proteksi tegangan rendah)]] aktif karena tegangan aki turun ke 11,69 V ketika beban MANUAL menyala (18 November 2026)[[; proteksi baru aktif bila tegangan mentah dan terfilter sama-sama $\\leq$ protV selama 3 sampel berturut-turut]]}"),
    ("(probabilitas ketersediaan 1,00 pada Tabel 1.10 C-251)", "(probabilitas ketersediaan 1,00 [[menurut dokumen C-251 \\cite{i-1}]])"),
    ("(C-251 Subbab 1.5.7)", "([[Subbab 1.5.7 dokumen C-251]])"),
    ("Pompa + pemanas + LED & $\\approx$8,6 A (taksiran) & $\\approx$15 menit", "Pompa + pemanas + LED & [[$\\approx$10 A]] & [[$\\approx$13 menit]]"),
    ("Arus pada tabel berasal dari uji fungsi 4 November 2026. Baris ketiga adalah taksiran: arus pompa + pemanas ditambah arus LED 10 W di sisi DC (10 W $\\div$ 12 V $\\div$ efisiensi inverter sekitar 0,85 $\\approx$ 1,0 A).",
     "[[Arus dua baris pertama berasal dari uji fungsi 4 November 2026. Baris ketiga memakai arus aki terukur saat ketiga beban menyala, sekitar 10 A (Subbab~\\ref{sec:4.3.2.1}). Tambahan arus karena LED, sekitar 2,5 A, jauh di atas perkiraan dari labelnya (10 W $\\div$ 12 V $\\div$ 0,85 $\\approx$ 1,0 A) dan sejalan dengan pengukuran pada Subbab~\\ref{sec:5.1.4}, sehingga arus terukur yang dipakai.]]"),
    ("Kesulitannya terletak pada jam-jam saat aki rumah sudah penuh.",
     "\\subjudul{[[Taksiran Potensi PV untuk Halaman Simulasi Beban]]}\n[[Halaman Simulasi Beban memerlukan potensi PV rumah per 15 menit.]] Kesulitannya terletak pada jam-jam saat aki rumah sudah penuh."),
    ("Potensi ditaksir dari profil langit cerah dan indeks awan berikut", "Potensi ditaksir dari profil langit cerah dan [[indeks langit cerah]] berikut"),
    ("\\subjudul{Perhitungan indeks awan (ketebalan awan)}", "\\subjudul{[[Perhitungan Indeks Langit Cerah]]}"),
    ("Indeks awan yang dipakai adalah \\textbf{indeks langit cerah}", "[[Indeks yang dipakai adalah]] \\textbf{indeks langit cerah}"),
    ("profil langit cerah $\\times$ indeks awan dibandingkan", "profil langit cerah $\\times$ [[indeks langit cerah]] dibandingkan"),
    ("pada 27 hari lengkap Juli 2026", "pada 27 hari lengkap Juli 2026 [[(28 hari data lengkap dikurangi 31 Juli, yang tidak memiliki data NASA POWER)]]"),
    ("(Tabel 9.1 C-251)", "([[Tabel 9.1 dokumen C-251]])"),
    ("Dibanding C-251 Gambar 8.1", "Dibanding [[Gambar 8.1 dokumen C-251]]"),
    ("\\textbf{Perubahan dari C-251 Tabel 6.1}", "\\textbf{Perubahan dari [[Tabel 6.1 dokumen C-251]]}", True),
    ("stop kontak 220 V untuk adaptor", "stop kontak [[230 V]] untuk adaptor"),
    ("kontaktor (sekitar Rp300 ribu per kanal) diganti modul relai 30 A 250 V AC berisolasi optokopler (sekitar Rp62 ribu per kanal)",
     "kontaktor (sekitar Rp300 ribu per kanal [[\\cite{a-A36}]]) diganti modul relai 30 A 250 V AC berisolasi optokopler (sekitar Rp62 ribu per kanal [[\\cite{a-A44}]])"),
    ("menarik sekitar 6,8 A,", "menarik sekitar [[6,5 A]],"),
    ("pengisi EV 0,8 kW (sekitar 3,6 A)", "pengisi EV 0,8 kW (sekitar [[3,5 A]])"),
    ("hampir sama dengan Rp1.050.000 pada C-251 Tabel 1.8", "hampir sama dengan Rp1.050.000 [[pada dokumen C-251 \\cite{i-1}]]"),
    ("dipadamkan oleh \\textit{fail-safe} sensor hilang (Subbab 5.1.7).",
     "dipadamkan oleh \\textit{fail-safe} sensor hilang ([[Subbab~\\ref{sec:4.2.3}; fungsi ini belum diuji pada varian rumah]])."),
]

LAMP = [
    ("Aturan tim: setiap angka masuk tabel ini lebih dulu, lalu bab lain mengutip kodenya.",
     "[[Tabel ini menghimpun angka yang dipakai di beberapa bab beserta sumbernya; bab lain merujuk angka tersebut dengan kodenya.]]"),
    ("0,87 tCO\\textsubscript{2}/MWh (sementara)", "0,87 tCO\\textsubscript{2}/MWh"),
    ("Firmware floatV (dapat diubah lewat MQTT \\textit{config})",
     "Firmware floatV (dapat diubah lewat MQTT \\textit{config}[[; \\textit{dashboard} versi akhir tidak mengirimnya]])"),
]

B1 = [
    ("$-$Rp1.050.000 &", "[[Rp0]] &"),
    ("Alternatif ini menyelesaikan gejala dengan merusak aset dan menurunkan ketahanan sistem pada hari mendung.",
     "Alternatif ini menyelesaikan gejala dengan merusak aset dan menurunkan ketahanan sistem pada hari mendung. [[Melepas modul tidak memerlukan biaya perangkat, sehingga investasinya ditulis Rp0; nilai jual kembali tiga modul tidak diperhitungkan karena tidak ada harga bekas yang dapat diverifikasi.]]"),
    ("\\subjudul{S5 -- Pengalihan beban IoT (JDSS EMS)}\n",
     "\\subjudul{S5 -- Pengalihan beban IoT (JDSS EMS)}\n[[JDSS EMS adalah nama sistem manajemen energi (\\textit{energy management system}, EMS) yang dikembangkan tim pada proyek ini.]]\n"),
]

olah("Isi_Laporan/BAB_04.tex", B4)
olah("Isi_Laporan/LAMPIRAN.tex", LAMP)
olah("Isi_Laporan/BAB_01.tex", B1)

# paragraf nilai energi (tarif PLN sebagai nilai ekonomi), sesudah paragraf "Waktu pengembalian modal ..."
p = buka("Isi_Laporan/BAB_01.tex")
L = open(p, encoding="utf-8").read().split("\n")
k = next(i for i, x in enumerate(L) if peta(x)[0].startswith("Waktu pengembalian modal (\\textit{payback}) dihitung dalam bulan"))
L.insert(k + 1, "\n" + warna("[[Energi diberi nilai dengan tarif PLN Rp1.444,70/kWh walaupun pada Juli 2026 hampir seluruh sampel tercatat tanpa tegangan PLN (Subbab~\\ref{sec:1.5.5}). Karena itu Rp52.283/bulan dibaca sebagai nilai ekonomi energi yang terselamatkan, yaitu energi yang pada hari lain harus diambil dari aki atau diimpor dari PLN, bukan sebagai penghematan tagihan tunai.]]"))
open(p, "w", encoding="utf-8", newline="\n").write("\n".join(L))
print("ok paragraf nilai energi")

INTISARI = ("PLTS atap ber-baterai memangkas produksi panel ketika baterai sudah penuh dan tidak ada beban yang menyerap kelebihan energinya, sehingga terjadi kurtailmen. "
    "Dokumen rancangan tahap sebelumnya (C-251) menaksir kurtailmen pada rumah studi kasus sebesar 936 kWh/tahun dari ekstrapolasi data sepuluh hari cerah dan merencanakan pengalihan beban otomatis berbasis IoT. "
    "Analisis ulang terhadap data inverter satu bulan (Juli 2026) pada PLTS \\textit{hybrid} 4,95 kWp dengan baterai 24 kWh menunjukkan bahwa baterai penuh pada 13 dari 31 hari dan energi PV yang terbuang sebesar 36,2 kWh atau 5,2 \\% dari potensi PV bulan tersebut. "
    "Pada C-501, solusi diwujudkan sebagai sistem pengalihan beban otomatis dengan purwarupa PLTS \\textit{off-grid} 12 V dan pengendali ESP32 pada PCB rancangan sendiri. "
    "Karena daya yang dipangkas tidak dapat diukur, surplus dikenali dari kondisi baterai, yaitu tingkat pengisian yang dihitung dari arus masuk dan keluar baterai menunjukkan penuh dan tegangannya tertahan pada tegangan \\textit{float}. "
    "Beban dinyalakan berurutan menurut prioritas selama surplus tersedia dan dilepas bertingkat ketika tingkat pengisian turun di bawah 98 \\% (pompa di bawah 90 \\%). "
    "Proteksi tegangan rendah melepas kanal otomatis, sedangkan kanal manual diputus pada 11,5 V. Data dikirim secara terenkripsi ke \\textit{dashboard} web. "
    "Uji fungsi membuktikan urutan penambahan dan pelepasan beban, waktu konfirmasi sekitar 6 s per beban, penundaan penambahan beban setelah pelepasan, dan jeda perintah \\textit{dashboard} ke relai sebesar 0,09 s. "
    "Pada uji lapangan di rumah studi kasus, baterai tertahan penuh dengan PV terpangkas selama 3,1 jam pada hari tanpa alat dan sekitar 5 menit pada hari dengan alat; beban prioritas menyerap 0,53 kWh, dan baterai tidak membuang arus selama 20 menit pertama. "
    "Hasil ini indikatif karena kedua hari tidak sepenuhnya setara. "
    "Modul kendali rumah seharga sekitar Rp1,0 juta diproyeksikan kembali modal dalam sekitar 21 bulan apabila kurtailmen terjadi sepanjang tahun, sedangkan proteksi tegangan rendah dan \\textit{uptime} 24 jam masih perlu diuji pada alat.")
print("kata Intisari:", len(re.sub(r"\\textit\{|\}", "", INTISARI).split()))
p = buka("Main/Intisari.tex")
if MERAH:
    isi = "% ===== [BARU] seluruhnya merah =====\n\\begingroup\\color{red}\n" + INTISARI + "\n\\endgroup\n"
else:
    isi = INTISARI + "\n"
open(p, "w", encoding="utf-8", newline="\n").write(isi)
print("ok Intisari")
