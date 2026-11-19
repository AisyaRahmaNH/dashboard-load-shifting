r"""Revisi bagian Heikmal ke basis Juli 2026 (19 Nov 2026). Digabung ke REVISI_BAB / REVISI_LAIN di revisi_juli_gabung.py.
Angka dari laporan/c501-aisya/ekonomi.json: E = 434 kWh/th, nilai Rp627.398, serap 424,5, bersih Rp581.592, payback 1,8 th
(terdiskonto 1,9 th), NPV8 Rp2.959.582, IRR 57 %, B/C 3,82. Impor PLN tambahan = 16,5 % surplus terserap (rasio simulasi)."""

BAB4 = [
    (r"Kedua, dengan kurtailmen paling banyak $\pm$180 kWh dari $\pm$7,7 MWh produksi setahun, SCR tahunan rumah studi kasus sudah $\pm$97,7 \% sejak awal, sehingga kenaikan +20 \% mustahil.",
     r"Kedua, pada Juli 2026 kurtailmen 36,19~kWh dari potensi PV $\pm$695~kWh, sehingga SCR rumah studi kasus sudah $\pm$94,8 \% sejak awal dan kenaikan +20 \% mustahil."),
]

BAB6 = [
    (r"Dengan energi terkurtailmen paling banyak $\pm$180 kWh/tahun dan tarif Rp1.444,70/kWh, nilai energi yang terbuang di rumah studi kasus paling banyak $\pm$Rp260.046 per tahun.",
     r"Dengan energi terkurtailmen $\pm$434 kWh/tahun (data Juli 2026 dengan anggapan setiap bulan berpola seperti Juli) dan tarif Rp1.444,70/kWh, nilai energi yang terbuang di rumah studi kasus $\pm$Rp627.398 per tahun."),
    (r"sehingga surplus terserap $\pm$175,9 kWh/tahun.", r"sehingga surplus terserap $\pm$424,5 kWh/tahun."),
    (r"manfaat bersihnya $\pm$Rp222.535/tahun.", r"manfaat bersihnya $\pm$Rp581.592/tahun."),
    (r"modul Rp1.050.000 diproyeksikan kembali modal dalam $\pm$4,7 tahun (terdiskonto $\pm$5,2 tahun), dengan NPV delapan tahun $\pm$Rp484.189, IRR $\pm$16 \%, dan rasio B/C $\pm$1,46 \textbf{\tanda{[CEK: cocokkan dengan keluaran hitung\_ekonomi.py Aisya]}}. Modul masih kembali modal dalam umur pakainya, tetapi jauh dari klaim C-251 (\textit{payback} 10,8 bulan, NPV Rp7,01 juta), dan tidak memenuhi kriteria ekonomi C-251 yaitu \textit{payback} $\leq$ 2 tahun, yang membutuhkan kurtailmen $\pm$394 kWh/tahun (Subbab 1.5.5).",
     r"modul Rp1.369.740 (RAB modul kendali rumah, Subbab 4.4.3) diproyeksikan kembali modal dalam $\pm$2,4 tahun (terdiskonto $\pm$2,5 tahun), dengan NPV delapan tahun $\pm$Rp2.639.842, IRR $\pm$43 \%, dan rasio B/C $\pm$2,93, sama dengan Subbab 1.5.5. Modul kembali modal jauh sebelum umur pakainya, tetapi belum memenuhi kriteria ekonomi C-251 (\textit{payback} $\leq$ 2 tahun), yang membutuhkan kurtailmen $\pm$507 kWh/tahun, lebih besar daripada proyeksi Juli $\times$ 12, dan tetap jauh dari klaim C-251 (\textit{payback} 10,8 bulan, NPV Rp7,01 juta)."),
    (r"basis kurtailmen paling banyak $\pm$180 kWh/tahun)", r"basis kurtailmen Juli 2026 $\times$ 12 = $\pm$434 kWh/tahun)"),
    (r"Kurtailmen tahunan (batas atas) & $\leq$ $\pm$180 kWh ($\pm$2,3 \% produksi PV) & Lampiran A R5",
     r"Kurtailmen tahunan (Juli $\times$ 12) & $\pm$434 kWh ($\pm$5,2 \% potensi PV) & Lampiran A R5"),
    (r"Nilai energi terbuang & $\leq$ $\pm$Rp260.046/tahun & 180 $\times$ Rp1.444,70", r"Nilai energi terbuang & $\pm$Rp627.398/tahun & 434 $\times$ Rp1.444,70"),
    (r"Surplus terserap (rasio simulasi 97,7 \%) & $\pm$175,9 kWh/tahun & R8", r"Surplus terserap (rasio simulasi 97,7 \%) & $\pm$424,5 kWh/tahun & R8"),
    (r"Manfaat bersih & $\pm$Rp222.535/tahun & R13", r"Manfaat bersih & $\pm$Rp581.592/tahun & R13"),
    (r"\textit{Payback} sederhana; terdiskonto & $\pm$4,7 tahun; $\pm$5,2 tahun", r"\textit{Payback} sederhana; terdiskonto & $\pm$2,4 tahun; $\pm$2,5 tahun"),
    (r"NPV\textsubscript{8}; IRR; rasio B/C & $\pm$Rp484.189; $\pm$16 \%; $\pm$1,46", r"NPV\textsubscript{8}; IRR; rasio B/C & $\pm$Rp2.639.842; $\pm$43 \%; $\pm$2,93"),
    (r"Kurtailmen minimum agar kembali modal dalam 8 tahun & $\pm$115 kWh/tahun & Subbab 1.5.5",
     r"Kurtailmen minimum agar kembali modal dalam 8 tahun & $\pm$144 kWh/tahun ($\pm$4,0 bulan seperti Juli) & Subbab 1.5.5"),
    (r"Tambahan impor PLN akibat beban AUTO & $\pm$10 kWh/tahun (basis 62); $\pm$30 kWh/tahun (diskalakan ke 180, kasar) & Log Lampiran 1; R14",
     r"Tambahan impor PLN akibat beban AUTO & $\pm$70 kWh/tahun ($\pm$16,5 \% surplus terserap, kasar) & Log Lampiran 1; R14"),
    (r"Karena 180 kWh/tahun adalah batas atas metode selubung, angka-angka ini adalah proyeksi kondisi terbaik bagi S5. Bila kurtailmen sebenarnya lebih kecil, \textit{payback} memanjang; modal baru tidak kembali dalam umur modul bila kurtailmen di bawah $\pm$115 kWh/tahun (Subbab 1.5.5).",
     r"Karena 434 kWh/tahun menganggap setiap bulan berpola seperti Juli 2026, angka-angka ini adalah proyeksi kondisi terbaik bagi S5. Bila hanya sebagian bulan berpola seperti Juli, \textit{payback} memanjang; modal baru tidak kembali dalam umur modul bila kurtailmen di bawah $\pm$144 kWh/tahun, setara $\pm$4,0 bulan seperti Juli (Subbab 1.5.5)."),
    (r"Simulasi dengan ambang 98 \% memperkirakan tambahan impor PLN $\pm$10 kWh/tahun pada basis 62 kWh; bila diskalakan sebanding ke basis 180 kWh, nilainya $\pm$30 kWh/tahun.",
     r"Simulasi dengan ambang 98 \% memperkirakan tambahan impor PLN sebesar $\pm$16,5 \% dari surplus terserap, atau $\pm$70 kWh/tahun pada basis 434 kWh."),
    (r"Dengan $\pm$175,9 kWh/tahun terserap dan 21,9 kWh/tahun konsumsi modul: m\textsubscript{CO2} $\leq$ (175,9 $-$ 21,9) $\times$ 0,87 $\approx$ 134 kg CO\textsubscript{2}/tahun, sebelum dikurangi tambahan impor PLN. Bila taksiran kasar tambahan impor $\pm$30 kWh/tahun (Subbab 6.1.2) ikut dikurangi, batas atasnya menjadi (175,9 $-$ 21,9 $-$ 29,9) $\times$ 0,87 $\approx$ 108 kg CO\textsubscript{2}/tahun.",
     r"Dengan $\pm$424,5 kWh/tahun terserap dan 21,9 kWh/tahun konsumsi modul: m\textsubscript{CO2} $\leq$ (424,5 $-$ 21,9) $\times$ 0,87 $\approx$ 350 kg CO\textsubscript{2}/tahun, sebelum dikurangi tambahan impor PLN. Bila taksiran kasar tambahan impor $\pm$70 kWh/tahun (Subbab 6.1.2) ikut dikurangi, batas atasnya menjadi (424,5 $-$ 21,9 $-$ 70,0) $\times$ 0,87 $\approx$ 289 kg CO\textsubscript{2}/tahun."),
    (r"Angka ini batas atas, karena memakai batas atas kurtailmen dan menganggap", r"Angka ini batas atas, karena memakai proyeksi Juli $\times$ 12 dan menganggap"),
    (r"Konsumsi modul sendiri memakan $\pm$12 \% manfaat itu,", r"Konsumsi modul sendiri memakan $\pm$5 \% manfaat itu,"),
]

LAMPIRAN = [
    (r"R5 & Kurtailmen tahunan & $\leq$ $\pm$180 kWh ($\pm$0,49 kWh/hari; $\pm$2,3 \% produksi) & Batas atas metode selubung, data inverter Sep 2025--Agu 2026 \cite{i-2}; keputusan tim 17 Nov. C-251: 936 kWh (gugur)",
     r"R5 & Kurtailmen tahunan & $\pm$434 kWh (36,19 kWh/bulan $\times$ 12; $\pm$5,2 \% potensi PV) & Data logger Juli 2026, Metode B, dengan anggapan setiap bulan seperti Juli \cite{i-2}. C-251: 936 kWh (gugur)"),
    (r"R6 & Produksi PV tahunan & $\pm$7,7 MWh (21,3 kWh/hari) & Data inverter, 299 hari lengkap",
     r"R6 & Produksi PV tahunan & $\pm$7,9 MWh (659,27 kWh/bulan $\times$ 12) & Data inverter Juli 2026"),
    (r"R7 & Hari kurtailmen & 33 hari ($\geq$ 30 menit) per tahun & \cite{i-2}", r"R7 & Hari baterai penuh & 13 dari 31 hari (Juli 2026) & \cite{i-2}"),
    (r"R8 & Surplus terserap per tahun & $\pm$175,9 kWh (97,7 \% $\times$ R5)", r"R8 & Surplus terserap per tahun & $\pm$424,5 kWh (97,7 \% $\times$ R5)"),
    (r"R13 & Manfaat bersih S5; \textit{payback}; NPV\textsubscript{8} & $\pm$Rp222.535/tahun; $\pm$4,7 tahun; $\pm$Rp484.189 & R8 $\times$ R4 $-$ R10; Subbab 6.1.2 \textbf{\tanda{[CEK: hitung\_ekonomi.py]}}",
     r"R13 & Manfaat bersih S5; \textit{payback}; NPV\textsubscript{8} & $\pm$Rp581.592/tahun; $\pm$2,4 tahun; $\pm$Rp2.639.842 & R8 $\times$ R4 $-$ R10; Subbab 1.5.5 dan 6.1.2"),
    (r"R14 & Tambahan impor PLN akibat beban AUTO & $\pm$10,3 kWh/tahun (basis 62); $\pm$30 kWh/tahun bila diskalakan ke basis 180 (kasar) & Log Lampiran 1; Subbab 6.1.2 \textbf{\tanda{[CEK]}}",
     r"R14 & Tambahan impor PLN akibat beban AUTO & $\pm$70 kWh/tahun ($\pm$16,5 \% $\times$ R8, kasar) & Rasio simulasi \textit{replay}; Subbab 6.1.2"),
]

INTISARI = [
    (r"Analisis 12 bulan data inverter (September 2025--Agustus 2026) dengan metode selisih selubung menaksir energi terkurtailmen paling banyak $\pm$180 kWh/tahun ($\pm$0,49 kWh/hari), atau $\pm$2,3 \% produksi PV, dengan 33 hari kurtailmen dalam setahun.",
     r"Analisis data logger inverter Juli 2026 (8.590 sampel lima menit) menunjukkan baterai penuh pada 13 dari 31 hari dan energi PV terbuang 36,19 kWh dalam sebulan, atau 5,2 \% potensi PV. Bila pola Juli dianggap berulang sepanjang tahun, kurtailmen menjadi $\pm$434 kWh/tahun."),
    (r"Proteksi tegangan rendah memutus semua kanal, termasuk kanal yang dinyalakan manual, sebelum aki melewati batas DoD 50 \%.",
     r"Proteksi tegangan rendah melepas kanal otomatis sebelum aki melewati batas DoD 50 \%, dan kanal manual diputus bila tegangan aki turun ke 11,5 V."),
    (r"Pada rumah studi kasus, nilai energi terbuang $\pm$Rp260 ribu per tahun. Modul kendali seharga Rp1.050.000 diproyeksikan kembali modal dalam $\pm$4,7 tahun (NPV delapan tahun $\pm$Rp0,48 juta).",
     r"Pada rumah studi kasus dengan pola Juli sepanjang tahun, nilai energi terbuang $\pm$Rp627 ribu per tahun. Modul kendali seharga Rp1.369.740 diproyeksikan kembali modal dalam $\pm$2,4 tahun (NPV delapan tahun $\pm$Rp2,64 juta); bila hanya tiga bulan per tahun berpola seperti Juli, \textit{payback} menjadi $\pm$11,3 tahun, melewati umur modul delapan tahun."),
]

RINGKASAN = [
    (r"\textbf{Seberapa besar?} Data setahun dari rumah yang kami pelajari menunjukkan energi yang terbuang paling banyak sekitar 180 kWh per tahun, kira-kira 2 \% produksi panel, atau sekitar Rp260 ribu per tahun. Di rumah ini masalahnya tidak besar karena produksi panel hampir sama dengan pemakaian, sehingga aki hanya penuh pada sebagian kecil hari.",
     r"\textbf{Seberapa besar?} Data Juli 2026 dari rumah yang kami pelajari menunjukkan aki penuh pada 13 dari 31 hari dan sekitar 36 kWh listrik terbuang dalam sebulan, kira-kira 5 \% potensi panel. Bila setiap bulan seperti Juli, jumlahnya sekitar 434 kWh per tahun atau sekitar Rp627 ribu. Di rumah ini masalahnya tidak besar karena produksi panel hampir sama dengan pemakaian, sehingga aki hanya penuh pada sebagian hari."),
]

# sisa rentang data di luar Juli (anggota lain), 19 Nov 2026
BAB4 += [
    (r"Data inverter rumah (Agu 2025--Agu 2026)", r"Data inverter rumah (Juli 2026)"),
    (r"memutar data rumah 29 Agustus 2026 yang diskalakan", r"memutar data rumah 1 Juli 2026 yang diskalakan"),
]
BAB1_TAMBAH = [
    (r"Keterbatasannya: hanya satu bulan data yang dipakai, sehingga angka tidak diproyeksikan ke setahun;",
     r"Keterbatasannya: hanya satu bulan data yang dipakai, sehingga proyeksi tahunan pada Subbab 1.5 dibuat dengan anggapan setiap bulan seperti Juli dan diuji dengan analisis sensitivitas jumlah bulan;"),
]
LAMPIRAN += [
    (r"B6 & Data inverter rumah Agu 2025--Agu 2026", r"B6 & Data inverter rumah Juli 2026"),
]
BAB6 += [
    (r"Kesimpulannya, dari sisi tagihan listrik JDSS EMS di rumah studi kasus berada di batas layak: kembali modal dalam umur modul hanya bila kurtailmen mendekati batas atasnya. Penyebabnya bukan biaya alat, melainkan masalahnya yang tidak besar: produksi PV harian rumah ini (21,3 kWh) hampir sama dengan konsumsinya (21,6 kWh), sehingga aki jarang penuh.",
     r"Kesimpulannya, dari sisi tagihan listrik JDSS EMS di rumah studi kasus layak bila pola Juli 2026 sering berulang, tetapi kelayakannya bergantung kuat pada jumlah bulan berpola seperti Juli: modal kembali dalam umur modul bila setidaknya $\pm$4,0 bulan per tahun berpola seperti Juli. Penyebabnya bukan biaya alat, melainkan masalahnya yang tidak besar: pada Juli 2026 produksi PV harian rumah ini (21,3 kWh) hanya sedikit di atas keluaran AC inverter (16,7 kWh/hari) ditambah rugi pengisian aki, sehingga aki penuh pada 13 dari 31 hari."),
]

# C0 = RAB modul kendali rumah Rp1.369.740 (keputusan tim 19 Nov 2026)
BAB6 += [
    (r"Investasi modul kendali & Rp1.050.000 & R9", r"Investasi modul kendali (RAB Subbab 4.4.3) & Rp1.369.740 & R9"),
    (r"Kurtailmen untuk kriteria C-251 (\textit{payback} $\leq$ 2 tahun) & $\pm$394 kWh/tahun & Subbab 1.5.5",
     r"Kurtailmen untuk kriteria C-251 (\textit{payback} $\leq$ 2 tahun) & $\pm$507 kWh/tahun ($>$ 12 bulan seperti Juli) & Subbab 1.5.5"),
]
LAMPIRAN += [
    (r"R9 & Investasi modul kendali rumah & Rp1.050.000 \textbf{\tanda{[CEK]}} & C-251 Tabel 1.8",
     r"R9 & Investasi modul kendali rumah & Rp1.369.740 & RAB modul kendali rumah, Subbab 4.4.3 (C-251 Tabel 1.8: Rp1.050.000)"),
]

BAB6 += [
    (r"C-251 Tabel 1.8 menaksir biaya modul skala rumah Rp1.050.000. INA226 hanya sampai 36 V",
     r"C-251 Tabel 1.8 menaksir biaya modul skala rumah Rp1.050.000; RAB modul kendali rumah (Subbab 4.4.3) menghitung ulang menjadi Rp1.369.740 dengan harga November 2026, dan angka ini yang dipakai pada analisis ekonomi. INA226 hanya sampai 36 V"),
    (r"Sebagai ilustrasi, agar modul kendali Rp1.050.000 kembali modal dalam umur delapan tahun, manfaatnya harus Rp131.250 per tahun.",
     r"Sebagai ilustrasi, agar modul kendali Rp1.369.740 kembali modal dalam umur delapan tahun, manfaatnya harus $\pm$Rp171.218 per tahun."),
    (r"E\textsubscript{impas} = 131.250 $\div$ 8.748 $\approx$ 15 kWh/tahun  (atau 44--53 kWh/tahun pada Rp2.500--3.000/kWh)",
     r"E\textsubscript{impas} = 171.218 $\div$ 8.748 $\approx$ 20 kWh/tahun  (atau 57--68 kWh/tahun pada Rp2.500--3.000/kWh)"),
]
BAB4 += [
    (r"(Rp1.050.000 pada C-251 Tabel 1.8), yang dipakai pada perhitungan ekonomi",
     r"(Rp1.369.740 pada RAB modul kendali rumah, Subbab 4.4.3), yang dipakai pada perhitungan ekonomi"),
]
