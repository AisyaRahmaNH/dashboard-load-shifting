r"""Penyatuan referensi laporan gabungan C-501 (19 Nov 2026).

REF_GABUNG : kunci -> kunci kanonis (entri kembar dari draf berbeda, atau dokumen sejenis yang disatukan)
REF_BUANG  : kunci yang sitasinya dibuang (tidak menopang klaim penting / sudah tercakup sumber lain)
REF_TEKS   : teks bibitem baru untuk kunci kanonis (gabungan, atau koreksi hasil pengecekan daring)

Hasil pengecekan daring 19 Nov 2026: semua karya ilmiah, standar, peraturan, dan berita yang diperiksa ADA.
Koreksi: judul IEEE 1562-2021 (i-9 memakai judul edisi 2007), urutan penulis JNTETI (penulis pertama
E. W. Kenali), volume/tahun Arcos-Aviles (Applied Energy vol. 205, 2017), dan penanda [VERIFIKASI] dihapus.
"""

REF_GABUNG = {
    # Dokumen C-251
    "z-Z26": "i-1", "a-A1": "i-1", "h-H1": "i-1",
    # Log perubahan C-251 -> C-501
    "z-Z25": "a-A2", "i-25": "a-A2", "h-H2": "a-A2",
    # Permen ESDM 2/2024
    "z-Z4": "i-4", "h-H8": "i-4", "a-A4": "i-4",
    # PUIL 2011, IEC 60364-4-43
    "i-20": "h-H6", "h-H7": "h-H6", "i-23": "h-H13",
    # X-Banner Capstone Expo
    "a-A7": "z-Z29", "i-24": "z-Z29", "h-H4": "z-Z29",
    # Analisis data DESS 1 tahun (+ skrip kurtailmen 12 bulan + simulasi replay)
    "a-A9": "i-2", "h-H24": "i-2", "i-3": "i-2", "a-A8": "i-2",
    # Catatan uji fungsi 4 Nov 2026
    "a-A33": "i-13", "z-Z27": "i-13", "h-H5": "i-13",
    # IEEE 1562-2021, Vaziri Rad 2023, Luthander 2015
    "i-9": "z-Z32", "i-15": "z-Z33", "i-14": "z-Z14",
    # Lembar data ESP32, INA226, PZEM-004T, relai Songle
    "i-22": "z-Z5", "h-H20": "z-Z5", "i-16": "z-Z24", "h-H10": "z-Z24", "h-H18": "i-17", "h-H22": "i-19",
    # Open-Meteo
    "z-Z28": "a-A36",
    # Firebase: dokumentasi (Auth, RTDB, Rules) dan harga/batas
    "a-A10": "a-A13", "a-A12": "a-A13", "a-A14": "a-A13", "a-A16": "a-A15",
    # Pustaka frontend
    "a-A18": "a-A17", "a-A19": "a-A17", "a-A20": "a-A17", "a-A21": "a-A17", "a-A23": "a-A17",
    # Vercel, EMQX Cloud, ThingSpeak
    "a-A25": "a-A24", "z-Z11": "z-Z10", "z-Z12": "z-Z10", "a-A27": "a-A26",
    # Tarif PLN
    "h-H19": "a-A3",
    # Konversi PLTD -> PLTS (dua berita, satu topik)
    "h-H15": "h-H14",
}

REF_BUANG = {
    "z-Z2",    # berita kuota PLTS industri; latar belakang cukup ditopang IESR [Z3] dan PP 40/2025
    "z-Z31",   # berita "1 desa 1 MW"; topik sama dengan Katadata [Z30]
    "z-Z34",   # manual Victron; contoh diverter komersial cukup SMA Sunny Island [Z18]
    "i-12",    # IEEE 1491-2012; klaim pemantauan aki sudah ditopang Linden & INA226
    "a-A11",   # RFC JWT; detail implementasi Firebase Auth
    "a-A22",   # RFC WebSocket; detail implementasi MQTT.js
    "a-A31",   # pracetak arXiv belum ditelaah sejawat; studi IoT-Firebase cukup [A29], [A30]
}

REF_TEKS = {
    "i-1": r"Kelompok Capstone A-02, ``Rancang Bangun Sistem \textit{Load Shifting} Otomatis Berbasis IoT untuk Mitigasi \textit{Excess Energy} pada PLTS Hybrida Skala Rumah Tangga,'' Dokumen C-251-A\_02, Departemen Teknik Elektro dan Teknologi Informasi, Universitas Gadjah Mada, Yogyakarta, 14 Agu. 2026.",
    "a-A2": r"Kelompok Capstone A-02, ``Log perubahan C-251 ke C-501,'' dokumen kerja tim, Yogyakarta, 14 Nov. 2026.",
    "i-4": r"Kementerian Energi dan Sumber Daya Mineral RI, \textit{Peraturan Menteri ESDM Nomor 2 Tahun 2024 tentang Pembangkit Listrik Tenaga Surya Atap yang Terhubung pada Jaringan Tenaga Listrik Pemegang Izin Usaha Penyediaan Tenaga Listrik untuk Kepentingan Umum}, Jakarta, 29 Jan. 2024.",
    "z-Z29": r"Kelompok Capstone A-02, ``JDSS EMS: Manajemen Energi Sisi Beban PLTS \textit{Off-grid},'' X-Banner Capstone Expo DTETI UGM (kondisi alat per 10 Nov. 2026), Yogyakarta, Nov. 2026.",
    "i-2": r"Kelompok Capstone A-02, ``Analisis data DESS-monitor 1 tahun (1 Agustus 2025--31 Agustus 2026), perhitungan kurtailmen 12 bulan, dan simulasi \textit{replay} logika firmware pada rumah studi kasus,'' laporan dan skrip internal (bukti-analisis), Yogyakarta, Okt.--Nov. 2026.",
    "i-13": r"Kelompok Capstone A-02, ``Catatan uji fungsi firmware mode tes, 4 November 2026,'' dokumen internal (pengujian/catatan-uji-2026-11-04-mode-tes.md), Yogyakarta, 2026.",
    "h-H6": r"Badan Standardisasi Nasional, \textit{SNI 0225:2011 Persyaratan Umum Instalasi Listrik 2011 (PUIL 2011)} dan \textit{SNI 0225:2020 Persyaratan Umum Instalasi Listrik 2020 (PUIL 2020)}, termasuk SNI 0225-4-43:2020 tentang proteksi arus lebih, Jakarta: BSN, 2011 dan 2020.",
    "z-Z32": r"IEEE, \textit{IEEE Recommended Practice for Sizing Stand-Alone Photovoltaic (PV) Systems}, IEEE Std 1562-2021, 2021.",
    "z-Z5": r"Espressif Systems, \textit{ESP32 Series Datasheet}, Shanghai: Espressif Systems. [Daring]. Tersedia: \url{https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf} [Diakses: 18 Nov. 2026].",
    "z-Z24": r"Texas Instruments, \textit{INA226 36V, 16-Bit, Ultra-Precise I2C Output Current, Voltage, and Power Monitor With Alert}, lembar data SBOS547C, rev. Agu. 2026. [Daring]. Tersedia: \url{https://www.ti.com/lit/ds/symlink/ina226.pdf}",
    "a-A13": r"Google, ``Firebase documentation: Authentication, Realtime Database, dan Security Rules,'' Firebase. [Daring]. Tersedia: \url{https://firebase.google.com/docs}",
    "a-A15": r"Google, ``Firebase pricing plans'' dan ``Realtime Database limits,'' Firebase. [Daring]. Tersedia: \url{https://firebase.google.com/pricing}, \url{https://firebase.google.com/docs/database/usage/limits}",
    "a-A17": r"Dokumentasi resmi pustaka \textit{frontend}: React (\url{https://react.dev/learn}), TypeScript (\url{https://www.typescriptlang.org/docs/}), Vite (\url{https://vite.dev/guide/}), Tailwind CSS (\url{https://tailwindcss.com/docs}), Recharts (\url{https://recharts.org/}), dan MQTT.js (\url{https://github.com/mqttjs/MQTT.js}). [Diakses: Nov. 2026].",
    "a-A24": r"Vercel Inc., ``Deployments overview'' dan ``Hobby plan,'' Vercel documentation. [Daring]. Tersedia: \url{https://vercel.com/docs/deployments}",
    "z-Z10": r"EMQ Technologies, ``Create a Serverless Deployment,'' ``Deployment-Related Questions,'' dan ``Pricing and Billing,'' \textit{EMQX Cloud Documentation}. [Daring]. Tersedia: \url{https://docs.emqx.com/en/cloud/latest/} [Diakses: 18 Nov. 2026].",
    "a-A26": r"MathWorks, \textit{ThingSpeak IoT Platform Documentation} dan ``ThingSpeak licensing and pricing,'' Natick, MA, USA: The MathWorks Inc. [Daring]. Tersedia: \url{https://www.mathworks.com/help/thingspeak/}, \url{https://thingspeak.mathworks.com/prices}",
    "z-Z19": r"D. Arcos-Aviles, J. Pascual, F. Guinjoan, L. Marroyo, P. Sanchis, dan M. P. Marietta, ``Low complexity energy management strategy for grid profile smoothing of a residential grid-connected microgrid using generation and demand forecasting,'' \textit{Applied Energy}, vol. 205, hlm. 69--84, 2017, doi: 10.1016/j.apenergy.2017.07.123.",
    "a-A30": r"E. W. Kenali, D. Rofianto, K. Amaliah, J. Fitra, H. Fathoni, T. K. Khoerunnisa, dan H. P. Sari, ``IoT-based smart irrigation and fertilization system with realtime cloud integration,'' \textit{Jurnal Nasional Teknik Elektro dan Teknologi Informasi}, vol. 15, no. 1, hlm. 34--43, 2026, doi: 10.22146/jnteti.v15i1.23124.",
    "h-H14": r"B. P. Jatmiko (ed.), ``Konversi PLTD ke PLTS dinilai bisa hemat biaya listrik hingga Rp 64 triliun per tahun,'' \textit{Kompas.com}, 2 Apr. 2026 (mengutip analisis IEEFA). [Daring]. Tersedia: \url{https://lestari.kompas.com/read/2026/04/02/112000686/konversi-pltd-ke-plts-dinilai-bisa-hemat-biaya-listrik-hingga-rp-64-triliun}",
    "z-Z36": r"M. Duthie, J. Ankel-Peters, C. Mphasa, dan R. Bhat, ``The elusive quest for sustainable off-grid electrification: New evidence from Indonesia,'' \textit{Ruhr Economic Papers} no. 1049, Essen: RWI, 2023, doi: 10.4419/96973218.",
}

LAMPIRAN_D = r"""Pembagian tugas mengikuti dokumen \textit{Pembagian Penulisan Laporan C501 -- Kelompok A-02} (13 November 2026). Setiap anggota menulis sekitar 21--23 halaman dan memegang dua bab sebagai PIC (penanggung jawab yang menyatukan tulisan dan merapikan bab). Bagian teknis ditulis pemilik subsistemnya. Pemeriksaan silang dilakukan berpasangan: Zhafran dengan Aisya, Ivan dengan Heikmal.

\begingroup\small\renewcommand{\arraystretch}{1.2}
\begin{longtable}{|>{\raggedright\arraybackslash}p{\dimexpr 0.17\linewidth-2\tabcolsep\relax}|>{\raggedright\arraybackslash}p{\dimexpr 0.18\linewidth-2\tabcolsep\relax}|>{\raggedright\arraybackslash}p{\dimexpr 0.10\linewidth-2\tabcolsep\relax}|>{\raggedright\arraybackslash}p{\dimexpr 0.47\linewidth-2\tabcolsep\relax}|p{\dimexpr 0.08\linewidth-2\tabcolsep-1.2pt\relax}|}
\caption{Pembagian tugas dan penulisan laporan C-501}\label{tab:lamp-D-1}\\
\hline
\rowcolor[gray]{0.92} \textbf{Anggota} & \textbf{Peran di proyek} & \textbf{PIC bab} & \textbf{Bagian yang ditulis (perkiraan halaman)} & \textbf{Total} \\ \hline
\endfirsthead
\hline
\rowcolor[gray]{0.92} \textbf{Anggota} & \textbf{Peran di proyek} & \textbf{PIC bab} & \textbf{Bagian yang ditulis (perkiraan halaman)} & \textbf{Total} \\ \hline
\endhead
Zhafran Cikal Pinandito (ketua) & IoT, komunikasi, firmware CSTC & Bab 3, Bab 7 & 1.1 pembuka dan 1.1.2 kuantifikasi masalah (5); teori ESP32, histeresis, MQTT (2); Bab 3 kendali dan komunikasi (3); 4.3 firmware dan komunikasi (6); uji CSTC, histeresis, latensi, \textit{uptime} (4); \textit{before-after}: skenario dan simulasi (1); Bab 7 (2) & $\pm$23 hlm \\ \hline
Aisya Rahma Noor Haqiqoh & \textit{Dashboard} web penuh, RAB, alternatif solusi & Bab 4, Lampiran & 1.5--1.5.5 alternatif solusi dan ekonomi (7); teori Firebase dan \textit{dashboard} web (1); Bab 3 penyimpanan dan \textit{dashboard} (1); 4.3 \textit{dashboard} web (6); 4.4 RAB (2); uji fungsi \textit{dashboard} (2); \textit{before-after}: data riwayat dan grafik (1); kompilasi \LaTeX{} ($\pm$2) & $\pm$22 hlm \\ \hline
Ivan De Guru & Fisik alat (PLTS mini, baterai, box, beban), IoT bersama Zhafran & Bab 2, Bab 5 & 1.1.1 profil pengguna dan 1.1.3 mekanisme pemotongan (4); teori PLTS, SCC, aki, kurtailmen, sensor, relai, catu daya (5); Bab 3 pengukuran daya (1); 4.3 \textit{hardware} fisik dan integrasi (6); uji perangkat keras (4); \textit{before-after}: uji alat fisik (1); 5.2 \textit{Improvement} (2) & $\pm$23 hlm \\ \hline
Heikmal Imana Mutawali & PCB, diagram blok, dan \textit{flowchart} & Bab 1, Bab 6 & 1.2--1.4 (4); 1.5.6--1.5.7 kelayakan dan sasaran C-501 (1); Bab 3 alasan tanpa peramalan (1); 4.1--4.2 luaran, spesifikasi, batasan (4); 4.3 arsitektur, \textit{flowchart}, PCB (3); Bab 6 (2); Lampiran A--E (3); Intisari dan Ringkasan Eksekutif (3) & $\pm$21 hlm \\ \hline
\end{longtable}
\endgroup

Latar belakang (1.1) ditulis penuh oleh Zhafran dan Ivan; uji \textit{before-after} dikerjakan bersama oleh Aisya, Zhafran, dan Ivan. Bagian umum lain (1.2--1.4, 4.1--4.2, Bab 6, Intisari, dan Lampiran A--E) dipegang Heikmal agar beban kerja tetap rata. Heikmal menjadi PIC Bab 1 walaupun sebagian besar isinya ditulis anggota lain, supaya angka di Subbab 1.1 dan 1.5 tetap sama; Aisya menjadi PIC Lampiran karena sekaligus menyusun \LaTeX{}.
"""
