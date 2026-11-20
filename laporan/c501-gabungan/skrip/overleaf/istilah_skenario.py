"""Istilah sensitivitas dirapikan: "porsi bulan seperti Juli / x % bulan menyerupai Juli" menjadi
"jumlah bulan kurtailmen per tahun" (intensitas Juli 2026 tetap disebut sebagai basis). Langkah 3b dipertegas.
Konversi: 25/50/75 % = 3/6/9 bulan; 26 % = 9,4/36,19 x 12 = 3,1 bulan; 31 % (11,4 kWh) = 3,8 bulan;
88 % ((41.746 + 2.687) / 50.297 x 12) = 10,6 bulan."""
import sys

T = sys.argv[1]


def ubah(f, pasangan):
    p = f"{T}/{f}"
    s = open(p, encoding="utf-8").read()
    for a, b in pasangan:
        assert s.count(a) == 1, (f, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w", encoding="utf-8", newline="\n").write(s)


ubah("Isi_Laporan/BAB_01.tex", [
    ("yang menganggap setiap bulan seperti Juli, harus dibaca", "yang memakai intensitas kurtailmen Juli 2026 untuk setiap bulan, harus dibaca"),
    ("dengan menganggap setiap bulan selama umur alat menyerupai Juli 2026. Anggapan ini",
     "pada skenario dasar, yaitu kurtailmen terjadi sepanjang tahun dengan intensitas Juli 2026 (36,19 kWh/bulan). Anggapan ini"),
    ("Pengaruh porsi bulan yang benar-benar menyerupai Juli diuji pada analisis sensitivitas Subbab 1.5.5.",
     "Pengaruh jumlah bulan kurtailmen dalam setahun diuji pada analisis sensitivitas Subbab 1.5.5."),
    ("bergantung pada seberapa sering pola seperti Juli terjadi.", "bergantung pada berapa bulan dalam setahun kurtailmen benar-benar terjadi."),
    (r"tetap dalam umurnya bila $\geq$ 26 \% bulan menyerupai Juli", r"tetap dalam umurnya bila kurtailmen terjadi $\geq$ $\pm$3 bulan per tahun"),
    ("S5 layak secara ekonomi bila pola kurtailmen seperti Juli terjadi setiap bulan; bila pola itu hanya terjadi pada sebagian bulan, payback memanjang",
     "S5 layak secara ekonomi pada skenario dasar (kurtailmen sepanjang tahun); bila kurtailmen hanya terjadi pada sebagian bulan, payback memanjang"),
    ("Karena data bulan lain tidak dipakai, skenario disusun menurut porsi bulan selama umur alat yang diasumsikan memiliki kurtailmen seperti Juli 2026 (36,19 kWh per bulan menurut Metode B); bulan lain dianggap tanpa kurtailmen.",
     "Skenario disusun menurut jumlah bulan kurtailmen dalam setahun. Pada bulan kurtailmen, besarnya sama dengan Juli 2026 (36,19 kWh per bulan menurut Metode B); bulan lain dianggap tanpa kurtailmen."),
    (r"Pada Gambar~\ref{fig:a-1-2} porsi itu dinyatakan sebagai perkiraan lama kurtailmen dalam setahun: 2 bulan (17 \%), 6 bulan (50 \%), dan 1 tahun (100 \%).",
     r"Gambar~\ref{fig:a-1-2} memperlihatkan kurva lengkapnya dan menandai skenario 2 bulan, 6 bulan, dan 1 tahun."),
    (r"Pola Juli pada 25 \% bulan, Metode B &", r"Kurtailmen 3 bulan/tahun, Metode B &"),
    (r"Pola Juli pada 50 \% bulan, Metode B &", r"Kurtailmen 6 bulan/tahun, Metode B &"),
    (r"Pola Juli pada 75 \% bulan, Metode B &", r"Kurtailmen 9 bulan/tahun, Metode B &"),
    ("Setiap bulan seperti Juli, Metode A (pembanding) &", "Kurtailmen 12 bulan/tahun, Metode A (pembanding) &"),
    (r"\textbf{Setiap bulan seperti Juli, Metode B (dasar)} &", r"\textbf{Kurtailmen 12 bulan/tahun, Metode B (dasar)} &"),
    (r"atau pola seperti Juli pada sedikitnya 26 \% bulan.", r"atau kurtailmen pada sedikitnya $\pm$3,1 bulan per tahun."),
    (r"syaratnya naik menjadi $\pm$11,4 kWh/bulan atau 31 \% bulan.", r"syaratnya naik menjadi $\pm$11,4 kWh/bulan atau $\pm$3,8 bulan per tahun."),
    (r"sehingga terpenuhi bila sedikitnya $\pm$88 \% bulan menyerupai Juli.", r"sehingga terpenuhi bila kurtailmen terjadi sedikitnya $\pm$10,6 bulan per tahun."),
    ("Karena itu hasil ``setiap bulan seperti Juli'' dibaca sebagai potensi pada rumah dengan pola surplus seperti Juli, misalnya",
     "Karena itu hasil skenario dasar dibaca sebagai potensi pada rumah yang surplusnya muncul sepanjang tahun, misalnya"),
    ("sedangkan skenario dengan porsi bulan lebih kecil pada Langkah 3", "sedangkan skenario dengan bulan kurtailmen lebih sedikit pada Langkah 3"),
    # Langkah 3b dipertegas
    (r"Juli 2026 dipakai sebagai basis karena merupakan satu-satunya bulan dengan data DESS lengkap yang dipakai tim, dan seluruh angka masalah pada Subbab 1.1.2 diturunkan dari bulan yang sama. Bulan ini juga berada pada musim kemarau, ketika hari cerah banyak dan surplus siang paling mungkin muncul.",
     r"Juli 2026 dipakai sebagai basis karena tiga alasan. Pertama, data DESS bulan ini lengkap (8.590 sampel lima menit, 1--31 Juli) dan memuat hari cerah tanpa sampel penuh (8 Juli) yang dibutuhkan Metode B sebagai profil referensi; seluruh angka masalah pada Subbab 1.1.2 diturunkan dari bulan yang sama. "
     r"Kedua, Juli berada pada musim kemarau, ketika hari cerah banyak dan surplus siang paling mungkin muncul, sehingga basis ini memberi batas atas manfaat yang jelas: bila S5 tidak layak pada intensitas Juli, S5 juga tidak akan layak pada bulan yang lebih berawan. "
     r"Ketiga, ketidakpastian jumlah bulan kurtailmen dalam setahun ditangani dengan analisis sensitivitas pada Langkah 3 (2 sampai 12 bulan per tahun), sehingga kesimpulan tidak bergantung pada satu angka tahunan."),
])
ubah("Isi_Laporan/BAB_04.tex", [
    ("21,0 bulan bila setiap bulan menyerupai Juli 2026 (Subbab 1.5.5).", "21,0 bulan pada skenario dasar (Subbab 1.5.5)."),
])
ubah("Isi_Laporan/BAB_06.tex", [
    (r"bila sedikitnya $\pm$88 \% bulan menyerupai Juli (Subbab 1.5.5)", r"bila kurtailmen terjadi sedikitnya $\pm$10,6 bulan per tahun (Subbab 1.5.5)"),
    (r"$\pm$9,4 kWh/bulan (26 \% bulan seperti Juli)", r"$\pm$9,4 kWh/bulan ($\pm$3,1 bulan kurtailmen per tahun)"),
    (r"tercapai bila $\geq$ 88 \% bulan seperti Juli", r"tercapai bila kurtailmen $\geq$ $\pm$10,6 bulan per tahun"),
    (r"Karena setiap bulan dianggap menyerupai Juli, angka-angka ini adalah proyeksi kondisi terbaik bagi S5. Bila hanya sebagian bulan menyerupai Juli, \textit{payback} memanjang; modal tidak kembali dalam umur modul bila kurang dari $\pm$26 \% bulan berpola seperti Juli (Subbab 1.5.5).",
     r"Karena skenario dasar menganggap kurtailmen terjadi sepanjang tahun dengan intensitas Juli 2026, angka-angka ini adalah proyeksi kondisi terbaik bagi S5. Bila kurtailmen hanya terjadi pada sebagian bulan, \textit{payback} memanjang; modal tidak kembali dalam umur modul bila kurtailmen kurang dari $\pm$3,1 bulan per tahun (Subbab 1.5.5)."),
    (r"kembali modal dalam $\pm$21 bulan bila setiap bulan menyerupai Juli 2026, dan tetap kembali dalam umur modul bila sedikitnya $\pm$26 \% bulan menyerupai Juli",
     r"kembali modal dalam $\pm$21 bulan pada skenario dasar, dan tetap kembali dalam umur modul bila kurtailmen terjadi sedikitnya $\pm$3,1 bulan per tahun"),
])
ubah("Isi_Laporan/LAMPIRAN.tex", [
    ("setiap bulan dianggap seperti Juli 2026 (batas atas)", "skenario dasar: kurtailmen sepanjang tahun dengan intensitas Juli 2026 (batas atas)"),
])
ubah("Main/Intisari.tex", [
    (r"kembali modal dalam $\pm$21 bulan bila setiap bulan menyerupai Juli (NPV 96 bulan $\pm$Rp2,64 juta)",
     r"kembali modal dalam $\pm$21 bulan bila kurtailmen terjadi sepanjang tahun, dan tetap dalam umur modul bila kurtailmen terjadi sedikitnya $\pm$3 bulan per tahun (NPV 96 bulan $\pm$Rp2,64 juta)"),
])
ubah("Main/Ringkasan_Eksekutif.tex", [
    ("balik modal setelah sekitar 21 bulan, itu pun bila setiap bulan secerah Juli.",
     "balik modal setelah sekitar 21 bulan bila kelebihan listrik terjadi sepanjang tahun; bila hanya sekitar 3 bulan dalam setahun, modalnya baru kembali di akhir umur alat."),
])
print("ok")
