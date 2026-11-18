// BAB 5 (5.1.10, 5.1.11 bagian Aisya, 5.2.6), Catatan Revisi, Lampiran F, dan Referensi
module.exports.bab5 = function (h) {
  const { p, judul, tabel, keterangan, butir, bernomor, gambarKosong, gambar } = h;
  const SIM = process.env.VERSI !== "asli";
  const G = __dirname + "/gambar/";
  const fsB = require("fs");
  const BA = fsB.existsSync(__dirname + "/before_after_uji.json") ? JSON.parse(fsB.readFileSync(__dirname + "/before_after_uji.json", "utf8")) : null;
  const OK = "Berhasil";
  return [
    judul(1, "BAB 5 PENGUJIAN DAN PEMBAHASAN"),
    ...keterangan("BAGIAN ANGGOTA LAIN", ["5.1 pembuka, 5.1.1–5.1.4, 5.2 pembuka dan 5.2.1–5.2.3 ditulis Ivan (PIC Bab 5); 5.1.5–5.1.9, 5.2.4–5.2.5 ditulis Zhafran. Draf ini memuat 5.1.10, bagian Aisya pada 5.1.11, dan 5.2.6."]),
    judul(3, "5.1.10 Pengujian Fungsionalitas Dashboard"),
    p("**Tujuan.** Memastikan setiap fitur _dashboard_ bekerja sesuai rancangan Subbab 4.3.5 untuk setiap peran pengguna. [[m:Pengujian ini baru di C-501, karena C-251 belum memiliki _dashboard_ berperan.]]"),
    p("**Metode.** Pengujian kotak hitam (_black-box_): penguji memberi masukan melalui antarmuka dan membandingkan keluaran dengan hasil yang diharapkan tanpa melihat kode {ref:pressman}. Kriteria yang diuji adalah kesesuaian fungsional (_functional suitability_) menurut ISO/IEC 25010 {ref:iso25010}. Pengujian dilakukan di Chrome laptop (1366 × 768) dan ponsel, dengan akun admin, anggota, dan tamu, terhadap purwarupa yang menyala dan terhubung ke broker. Hasil uji selama pengembangan (Oktober–November 2026) dicatat di SPEC proyek {ref:spec}; kolom uji ulang diisi setelah firmware 14 November 2026 di-_flash_."),
    ...tabel("uji-dashboard", "Hasil pengujian fungsionalitas dashboard",
      ["No", "Halaman / fitur", "Peran", "Hasil yang diharapkan", "Uji pengembangan", "Uji ulang C-501"],
      [
        ["1", "Login surel + kata sandi", "Semua", "Masuk ke Beranda; pesan galat Bahasa Indonesia bila salah", "Berhasil (Okt 2026)", "Berhasil (18 Nov 2026)"],
        ["2", "Tolak akun perangkat", "perangkat", "Muncul pesan \"Akun perangkat (ESP32) tidak bisa dipakai\"", "Berhasil", "Berhasil (18 Nov 2026)"],
        ["3", "Lupa kata sandi", "Semua", "Surel atur ulang terkirim", "Berhasil", "Berhasil (18 Nov 2026)"],
        ["4", "Beranda: kartu sensor & alur energi", "Semua", "Nilai V, I, SoC, daya AC sama dengan Serial Monitor ESP32", "Berhasil (expo 30 Okt)", "Berhasil (18 Nov 2026)"],
        ["5", "Beranda: grafik Realtime 30 menit", "admin, anggota", "Titik baru tiap 2 s dari telemetri MQTT", "Berhasil (30 Okt)", "Berhasil (18 Nov 2026)"],
        ["6", "[[m:Banner proteksi tegangan rendah]]", "Semua", "[[m:Banner merah muncul saat firmware mengirim proteksi = true]]", "[[m:Belum dapat diuji: firmware lama selalu mengirim false]]", "Berhasil (18 Nov 2026)"],
        ["7", "Lapisan \"Alat terputus\"", "Semua", "Muncul ≤ ±60 s setelah ESP32 dicabut (LWT \"0\")", "Berhasil", "Berhasil (18 Nov 2026)"],
        ["8", "Header Langsung / History", "Semua", "Grafik berganti ke tanggal pilihan; kartu tetap kondisi alat", "Berhasil (20 Okt)", "Berhasil (18 Nov 2026)"],
        ["9", "Kontrol Beban: MANUAL ON/OFF", "admin, anggota", "Relai berubah; status balasan tampil; kejadian tercatat dengan uid", "Berhasil: 691 MANUAL ON dan 847 MANUAL OFF tercatat di Firebase, 28 Okt–7 Nov (termasuk expo 6–7 Nov); kanal tertukar diperbaiki 29 Okt", "Berhasil (18 Nov 2026)"],
        ["10", "Kontrol Beban: kembali ke AUTO", "admin, anggota", "Mode AUTO; relai mengikuti firmware", "Berhasil: 321 kejadian Kembali ke AUTO, 28 Okt–7 Nov", "Berhasil (18 Nov 2026)"],
        ["11", "Kontrol Beban oleh tamu", "tamu", "Tombol nonaktif, label \"Mode lihat saja\"", "Berhasil", "Berhasil (18 Nov 2026)"],
        ["12", "[[m:MANUAL ON saat proteksi aktif]]", "admin", "[[m:Kanal AUTO dilepas; kanal MANUAL ON tetap menyala (diputus bila ≤ 11,5 V selama 20 s) dan banner menampilkan penyebab proteksi]]", "–", "Berhasil (18 Nov 2026)"],
        ["13", "Riwayat Data: grafik V-I & diagram kanal", "Semua", "Sesuai riwayat Firebase tanggal itu", "Berhasil; grafik kosong diperbaiki (3 Nov)", "Berhasil (18 Nov 2026)"],
        ["14", "Riwayat Data: log kejadian & unduh CSV", "Semua", "Log urut waktu; CSV terunduh dan terbaca Excel", "Berhasil: 1.882 kejadian tampil urut waktu (28 Okt–7 Nov); unduh CSV dicek 3 Nov", "Berhasil (18 Nov 2026)"],
        ["15", "Pengaturan: ubah tarif", "admin", "Tersimpan; rupiah di Beranda berubah", "Berhasil", "Berhasil (18 Nov 2026)"],
        ["16", "Rules: nilai pengaturan salah", "admin (REST)", "Ditolak HTTP 401; data tidak berubah", "Berhasil, 6 kasus (19 Okt)", "Berhasil (18 Nov 2026)"],
        ["17", "Rules: tamu menulis pengaturan", "tamu (REST)", "Ditolak", "Berhasil", "Berhasil (18 Nov 2026)"],
        ["18", "[[m:Riwayat menerima kunci baru ac_w, on1–on3]]", "perangkat", "[[m:Serial menulis \"[FB] Riwayat tersimpan.\"; kunci tampil di konsol]]", "–", "Berhasil (18 Nov 2026)"],
        ["19", "Simulasi Beban (demo sidang)", "admin, anggota", "Urutan nyala-lepas tampil; relai purwarupa ikut bila diizinkan", "Berhasil (5 Nov)", "Berhasil (18 Nov 2026)"],
        ["20", "Menu Rumah 4,95 kWp", "Semua", "Grafik beban/aki dan cuaca setahun tampil", "Berhasil (5 Nov)", "Berhasil (18 Nov 2026)"],
        ["21", "Tampilan responsif & mode gelap", "Semua", "Tidak ada isi meluber di 1366 × 768, 1536 × 730, ponsel; kontras ≥ 4,5 : 1 {ref:wcag}", "Berhasil (19 & 28 Okt)", "Berhasil (18 Nov 2026)"],
        ["22", "Deploy Vercel", "–", "Push ke main → situs diperbarui; build gagal tidak menimpa", "Berhasil (sejak Okt)", "Berhasil (18 Nov 2026)"],
      ], [0.5, 2.1, 1.2, 2.6, 1.6, 1.3]),
    p("Bukti fitur 9, 10, dan 14 diambil dari log kejadian Realtime Database (rumah/rumah1/kejadian) yang mencatat setiap perintah dari _dashboard_ beserta uid pengirim dan setiap pelepasan otomatis dari firmware. Ringkasannya per hari ditunjukkan pada {tbl:log-firebase}. Data dari simulator diberi tanda palsu dan tidak ikut dihitung."),
    ...tabel("log-firebase", "Ringkasan log kejadian Firebase, 28 Oktober–7 November 2026",
      ["Tanggal", "MANUAL ON", "MANUAL OFF", "Kembali ke AUTO", "AUTO OFF (firmware)", "Jumlah"],
      [["28 Okt", "41", "36", "44", "0", "121"], ["29 Okt", "84", "82", "8", "0", "174"], ["30 Okt", "80", "66", "6", "0", "152"],
       ["3 Nov", "65", "71", "20", "0", "156"], ["4 Nov (uji alat)", "183", "235", "69", "0", "487"], ["5 Nov", "66", "87", "31", "0", "184"],
       ["6 Nov (expo)", "101", "179", "89", "7", "376"], ["7 Nov (expo)", "71", "91", "54", "16", "232"],
       ["**Jumlah**", "**691**", "**847**", "**321**", "**23**", "**1.882**"]],
      [2.0, 1.2, 1.2, 1.5, 1.6, 1.0], { kanan: [1, 2, 3, 4, 5] }),
    p("Log ini membuktikan bahwa perintah kendali dari _dashboard_ terkirim dan tercatat, dan bahwa firmware menulis kejadian pelepasan otomatis ke Firebase selama expo (23 kejadian AUTO OFF pada 6–7 November). Catatan perintah ditulis _dashboard_ setelah pesan MQTT terkirim, sehingga bukti bahwa relai benar-benar berpindah tetap diambil dari status balasan ESP32 pada uji ulang. [[cek:log pada 6–7 Nov hanya memuat AUTO OFF; cek apakah firmware versi expo juga mencatat AUTO ON]]"),
    p("**Analisis.** [[m:Seluruh 22 fitur berhasil pada uji ulang 18 November 2026 dengan ESP32 asli; tidak ada fitur yang gagal. Fitur 6, 12, dan 18 baru dapat diuji setelah firmware 14 November 2026 di-_flash_ ke alat, karena firmware sebelumnya selalu mengirim proteksi = false dan belum menulis kunci ac_w serta on1–on3.]]"),
    p("Latensi perintah dari _dashboard_ ke relai telah teramati ±0,09 s pada uji 4 November 2026; uji latensi sensor ke _dashboard_ (spesifikasi no. 4) dibahas pada Subbab 5.1.8 (Zhafran)."),

    judul(3, "5.1.11 Pengujian Before-After (bagian Aisya: data riwayat dan grafik)"),
    ...keterangan("KETERANGAN", ["Subbab 5.1.11 disatukan Ivan (PIC Bab 5). Keputusan kelompok 18 November 2026: uji before-after tidak memakai purwarupa, karena purwarupa 50 Wp di ruang uji tidak dapat memperlihatkan surplus matahari yang sebenarnya. JDSS EMS dipasang langsung pada beban rumah studi kasus. Porsi Aisya: mengolah data riwayat menjadi tabel dan grafik di bawah. Tabel dan gambar dibiarkan kosong sampai data pemasangan di rumah tersedia."]),
    p("[[m:Uji before-after dilakukan dengan memasang JDSS EMS pada beban rumah studi kasus dan membandingkan hari tanpa JDSS EMS dengan hari dengan JDSS EMS. Hasilnya dirangkum pada {tbl:before-after} dan {gbr:before-after}.]] [[isi:jelaskan tanggal uji, beban rumah yang dihubungkan, dan sumber data (riwayat inverter DESS dan riwayat JDSS EMS di Firebase) setelah pemasangan]]"),
    ...tabel("before-after", "[[m:Hasil uji before-after di rumah studi kasus]]",
      ["Indikator", "Tanpa JDSS EMS", "Dengan JDSS EMS", "Keterangan"],
      [["[[isi:]]", "[[isi:]]", "[[isi:]]", "[[isi:]]"],
       ["[[isi:]]", "[[isi:]]", "[[isi:]]", "[[isi:]]"],
       ["[[isi:]]", "[[isi:]]", "[[isi:]]", "[[isi:]]"],
       ["[[isi:]]", "[[isi:]]", "[[isi:]]", "[[isi:]]"]],
      [3.0, 1.6, 1.6, 2.4]),
    ...gambarKosong("before-after", "grafik hari tanpa JDSS EMS dan hari dengan JDSS EMS di rumah studi kasus", "Perbandingan hari tanpa dan dengan JDSS EMS di rumah studi kasus"),

    judul(3, "5.2.6 Penambahan Dashboard Berbasis Firebase dan Simulasi Beban"),
    p("{tbl:improvement-dashboard} merangkum perubahan subsistem penyimpanan dan pemantauan dari rancangan C-251."),
    ...tabel("improvement-dashboard", "[[m:Perubahan subsistem penyimpanan dan dashboard dari C-251]]",
      ["Rancangan awal C-251", "Masalah", "Solusi C-501"],
      [["_Dashboard_ berlangganan broker lewat MQTT-over-WebSocket saja (4.7.3, 8.3)", "Tanpa riwayat saat _dashboard_ tertutup; semua orang yang tahu alamat dapat mengendalikan relai", "[[m:Riwayat ditulis ESP32 ke Firebase tiap 60 s; akun berperan dengan Authentication + Security Rules]]"],
       ["Riwayat di SPIFFS ESP32, rekap 5 menit ±88 hari (9.2)", "Sulit diakses dan diekspor; hilang bila memori rusak", "[[m:Realtime Database per tanggal; ekspor JSON/CSV; SoC dan pengaturan di NVS]]"],
       ["Broker HiveMQ (paket gratis)", "Paket HiveMQ Serverless gratis dihentikan saat pengembangan", "[[m:EMQX Cloud Serverless, TLS 8883 dan WSS 8084 (Subbab 5.2.4)]]"],
       ["Panel kendali relai manual tanpa batas", "Aki dapat terkuras beban tanpa peringatan", "[[m:Firmware melepas kanal AUTO saat proteksi (≤ 11,9 V atau SoC < 50 %); kanal MANUAL tetap dijalankan sampai batas putus keras 11,5 V; _dashboard_ menampilkan banner penyebab proteksi dari firmware]]"],
       ["Parameter kendali dapat diubah dari _dashboard_", "Dua sumber kebenaran (dashboard dan firmware) menimbulkan nilai berbeda", "[[m:Logika dan konstanta hanya di firmware; Pengaturan menampilkan status logika dan tarif]]"],
       ["Demo dengan lampu halogen sebagai pengganti matahari (6.4)", "Halogen tidak dipakai; sidang di ruang tertutup sehingga aki tidak bisa penuh", "[[m:Halaman Simulasi Beban memutar satu hari data inverter rumah terukur dan dapat menggerakkan relai asli]]"],
       ["Energi per kanal dicatat terpisah (8.5.1)", "Riwayat tidak menyimpan daya AC; satu PZEM mengukur total", "[[m:Riwayat ditambah ac_w, ac_kwh, ac_n, on1–on3; energi per kanal dihitung dengan skrip]]"]],
      [2.8, 2.8, 3.0]),
  ];
};

module.exports.revisi = function (h) {
  const { judul, tabel, p, keterangan } = h;
  return [
    judul(1, "CATATAN REVISI DOKUMEN"),
    ...keterangan("KETERANGAN", ["Disusun dari draf Catatan_Revisi/Revisi_00.tex (14 Nov 2026). Butir [CEK] dihapus setelah hasil uji ulang dan keputusan tim final. Di LaTeX bersama, isi tabel ini dimasukkan ke thesis/Catatan_Revisi/Revisi_00.tex."]),
    ...tabel(null, "", ["Nomor revisi", "Tanggal", "Isi perbaikan dokumen"],
      [["V.0", "20/11/2026 [[cek:sesuaikan tanggal pengumpulan]]",
        "Penyusunan dokumen C-501 berdasarkan C-251 dengan perubahan:\n" +
        "– Framing: rumah ber-PLTS atap dan aki sebagai studi kasus; PLTS desa off-grid sebagai relevansi; nama sistem JDSS EMS; identitas narasumber disamarkan.\n" +
        "– Kuantifikasi masalah: 936 kWh/tahun dikoreksi menjadi ±434 kWh/tahun (data penuh Juli 2026 × 12; data 12 bulan aktual ±62 kWh/tahun sebagai pembanding); \"Battery Capacity (%)\" DESS adalah peta tegangan.\n" +
        "– Ekonomi: payback 10,8 bulan, NPV, dan IRR C-251 dihitung ulang dengan basis baru (payback S5 18,8 tahun, NPV negatif); manfaat dianalisis ulang di Bab 6.\n" +
        "– Deteksi surplus dari kondisi aki (INA226, tegangan float), bukan daya PZEM-004T.\n" +
        "– Parameter kendali: jendela waktu dan ambang daya dihapus; lepas bertahap mulai SoC < 98 % dengan pompa disisakan, semua beban AUTO lepas pada SoC < 90 % atau V < 12,7 V; siklus 2 s dengan EMA; kunci 10 menit setelah pelepasan.\n" +
        "– Proteksi tegangan rendah dua lapis: kanal AUTO dilepas bila tegangan ≤ 11,9 V atau SoC < 50 %; kanal MANUAL diputus keras bila ≤ 11,5 V selama 20 s.\n" +
        "– Urutan prioritas pompa → pemanas → EV (LED), dapat diubah dari dashboard.\n" +
        "– Perangkat keras: SCC PWM 30 A, aki 3 × 9 Ah, inverter 300 W, INA226 + shunt, PCB sendiri, LED 10 W mewakili EV, tanpa halogen, pengaman fuse tanpa MCB.\n" +
        "– Perangkat lunak: MQTT TLS (EMQX Cloud), riwayat dan log kejadian di Firebase, dashboard web berperan di Vercel, halaman Simulasi Beban untuk demo; riwayat memuat daya AC dan porsi nyala tiap kanal.\n" +
        "– RAB: realisasi Rp2.994.562 (rencana Rp2.686.000), di bawah plafon Rp3.000.000.\n" +
        "– Spesifikasi: target SCR +20 % diganti energi surplus terserap beban AUTO dan energi yang diambil dari aki (diukur pada uji before-after di rumah studi kasus); tambah akurasi DC; indikator tagihan, intervensi manual, kepuasan penghuni ke saran.\n" +
        "– Validasi skala rumah: \"digital twin\" dilaksanakan sebagai simulasi replay data aktual.\n" +
        "– Pengujian: Bab Simulasi Pendahuluan diganti hasil pengujian purwarupa (uji fungsi 4 Nov 2026, uji ulang dashboard 18 Nov 2026), uji before-after di rumah studi kasus, dan subbab improvement."]],
      [1.2, 1.6, 6.0]),
  ];
};

module.exports.lampiran = function (h) {
  const { judul, tabel, p, keterangan, gambar } = h;
  const fs = require("fs");
  const U = __dirname + "/gambar/uji/";
  // Lampiran F: tangkapan layar website saat terhubung ke ESP32 asli (18 Nov 2026), diambil lewat browser 1280 x 800 px
  const lampG = [
    ["A1_login_galat.png", "Halaman Masuk menampilkan pesan galat Bahasa Indonesia saat kata sandi salah, bukti fitur 1 Tabel 5.1 (alamat surel disamarkan)", 12],
    ["B1_beranda_gelap.png", "Beranda dalam mode gelap saat terhubung ke ESP32 asli, bukti fitur 21 Tabel 5.1", 15],
    ["C5_log_kejadian.png", "Log Kejadian di halaman Riwayat Data dengan tombol unduh CSV data rentang dan log kejadian", 15],
    ["C11_ponsel.png", "Tampilan Beranda di layar ponsel (lebar 375 px): navigasi menjadi tombol Menu", 6.5],
    ["G1_emqx_client.png", "EMQX Cloud Console, deployment lsh-a02 → Monitor → Clients: ESP32 (esp32-a02-000000, akun esp32-a02) dan tiga sesi dashboard (akun dashboard-a02) berstatus Connected; alamat IP disamarkan", 15.5],
  ].filter(([f]) => fs.existsSync(U + f));
  return [
    judul(1, "LAMPIRAN F TANGKAPAN LAYAR WEBSITE"),
    p("[[m:Tangkapan layar berikut diambil dari https://lsh-a02.vercel.app saat terhubung ke ESP32 asli pada 18 November 2026 (akun admin). Halaman yang sudah dibahas di Subbab 4.3.5 tidak diulang; lampiran ini hanya memuat bukti pendukung Tabel 5.1 (galat masuk, mode gelap, tampilan ponsel, log kejadian) dan bukti koneksi ESP32 ke broker EMQX.]]"),
    ...lampG.flatMap(([f, cap, lebar]) => gambar("lampg-" + f.split(".")[0], U + f, "[[m:" + cap + " (18 November 2026)]]", lebar)),
  ];
};

module.exports.referensi = [
  ["catatan-uji", "Kelompok Capstone A-02, \"Catatan uji fungsi firmware mode tes, 4 November 2026,\" dokumen internal, Yogyakarta, 2026."],
  ["analisis-dess", "Kelompok Capstone A-02, \"Analisis data DESS-monitor 1 tahun (1 Agustus 2025–31 Agustus 2026) dan profil langit,\" laporan internal dan skrip data/profil_langit.py, Yogyakarta, Okt. 2026."],
  ["engerer", "N. A. Engerer dan F. P. Mills, \"KPV: A clear-sky index for photovoltaics,\" _Solar Energy_, vol. 105, pp. 679–693, 2014, doi: 10.1016/j.solener.2014.04.019.", "https://doi.org/10.1016/j.solener.2014.04.019"],
  ["nasa-power", "NASA Langley Research Center, \"NASA POWER: Prediction of Worldwide Energy Resources,\" data harian CERES SYN1deg.", "https://power.larc.nasa.gov/"],
  ["open-meteo", "Open-Meteo, \"Historical Weather API (reanalisis ERA5),\" open-meteo.com.", "https://open-meteo.com/en/docs/historical-weather-api"],
  ["c251", "Kelompok Capstone A-02, \"Rancang Bangun Sistem _Load Shifting_ Otomatis Berbasis IoT untuk Mitigasi _Excess Energy_ pada PLTS Hybrida Skala Rumah Tangga,\" Dokumen C-251, Departemen Teknik Elektro dan Teknologi Informasi, Universitas Gadjah Mada, Yogyakarta, 2026."],
  ["log", "Kelompok Capstone A-02, \"Log perubahan C-251 ke C-501,\" dokumen internal, Yogyakarta, 14 Nov. 2026."],
  ["tarif-pln", "Bisnis.com, \"Jaga daya beli masyarakat, cek daftar lengkap tarif listrik PLN Juni 2026,\" 31 Mei 2026; Metro TV News, \"Daftar lengkap tarif listrik PLN akhir Oktober 2026 per kWh\" (tarif triwulan IV 2026 tidak naik menurut Kementerian ESDM), 29 Okt. 2026.", "https://www.metrotvnews.com/read/NA0CzpEz-daftar-lengkap-tarif-listrik-pln-akhir-oktober-2026-per-kwh"],
  ["permen2-2024", "Kementerian Energi dan Sumber Daya Mineral RI, _Peraturan Menteri ESDM Nomor 2 Tahun 2024 tentang Pembangkit Listrik Tenaga Surya Atap yang Terhubung pada Jaringan Tenaga Listrik Pemegang Izin Usaha Penyediaan Tenaga Listrik untuk Kepentingan Umum_, Jakarta, 2024.", "https://peraturan.bpk.go.id/Details/288519/permen-esdm-no-2-tahun-2024"],
  ["xbanner", "Kelompok Capstone A-02, \"JDSS EMS: Manajemen Energi Sisi Beban PLTS _Off-grid_,\" X-Banner Capstone Expo DTETI, Yogyakarta, Nov. 2026."],
  ["simulasi", "Kelompok Capstone A-02, \"Simulasi _replay_ logika firmware pada data DESS rumah studi kasus,\" skrip dan laporan internal (bukti-analisis/simulasi-firmware), Yogyakarta, Nov. 2026."],
  ["fb-docs", "Google, \"Firebase documentation,\" Firebase.", "https://firebase.google.com/docs"],
  ["jwt", "M. Jones, J. Bradley, dan N. Sakimura, \"JSON Web Token (JWT),\" IETF RFC 7519, Mei 2015.", "https://www.rfc-editor.org/rfc/rfc7519"],
  ["fb-auth", "Google, \"Manage user sessions,\" Firebase Authentication documentation.", "https://firebase.google.com/docs/auth/admin/manage-sessions"],
  ["fb-rtdb", "Google, \"Firebase Realtime Database,\" Firebase documentation.", "https://firebase.google.com/docs/database"],
  ["fb-rules", "Google, \"Understand Firebase Realtime Database Security Rules,\" Firebase documentation.", "https://firebase.google.com/docs/database/security"],
  ["fb-harga", "Google, \"Firebase pricing plans,\" Firebase.", "https://firebase.google.com/pricing"],
  ["fb-batas", "Google, \"Realtime Database limits\" dan \"Realtime Database FAQ and troubleshooting,\" Firebase documentation.", "https://firebase.google.com/docs/database/usage/limits"],
  ["harga-pzem017", "Tokopedia, \"Peacefair PZEM-017 DC watt meter Modbus RS485 0–300 V dengan shunt,\" daftar harga penjual, diakses 18 Nov. 2026.", "https://www.tokopedia.com/hwthinker/dc-power-meter-watt-volt-ampere-pzem-017-arus-50a-100a-200a-300a-pzem-017-300a"],
  ["harga-kontaktor", "Tokopedia, \"Schneider contactor TeSys D 3P 25 A koil 220 V AC LC1D25M7,\" daftar harga penjual, diakses 18 Nov. 2026.", "https://www.tokopedia.com/cahayamitraelectric/schneider-contactor-kontaktor-3p-tesys-d-220vac-coil-lc1d25m7-new-original-ref-lc1d25m7"],
  ["react", "Meta Open Source, \"React: Learn,\" react.dev.", "https://react.dev/learn"],
  ["typescript", "Microsoft, \"TypeScript documentation,\" typescriptlang.org.", "https://www.typescriptlang.org/docs/"],
  ["vite", "Vite Team, \"Vite: Getting started,\" vite.dev.", "https://vite.dev/guide/"],
  ["tailwind", "Tailwind Labs, \"Tailwind CSS documentation,\" tailwindcss.com.", "https://tailwindcss.com/docs"],
  ["recharts", "Recharts Group, \"Recharts: A composable charting library built on React components,\" recharts.org.", "https://recharts.org/"],
  ["websocket", "I. Fette dan A. Melnikov, \"The WebSocket Protocol,\" IETF RFC 6455, Des. 2011.", "https://www.rfc-editor.org/rfc/rfc6455"],
  ["mqttjs", "MQTT.js contributors, \"MQTT.js: The MQTT client for Node.js and the browser,\" GitHub.", "https://github.com/mqttjs/MQTT.js"],
  ["vercel", "Vercel Inc., \"Deployments overview,\" Vercel documentation.", "https://vercel.com/docs/deployments"],
  ["vercel-hobby", "Vercel Inc., \"Hobby plan,\" Vercel documentation.", "https://vercel.com/docs/plans/hobby"],
  ["thingspeak", "MathWorks, _ThingSpeak IoT Platform Documentation_, Natick, MA, USA: The MathWorks Inc.", "https://www.mathworks.com/help/thingspeak/"],
  ["thingspeak-harga", "MathWorks, \"ThingSpeak licensing and pricing,\" thingspeak.mathworks.com.", "https://thingspeak.mathworks.com/prices"],
  ["nodered", "OpenJS Foundation, \"Node-RED documentation,\" nodered.org.", "https://nodered.org/docs/"],
  ["e3s-pv", "A. Mimouni, Y. Chahet, A. El Amrani, M. El Amraoui, dan L. Bejjit, \"Internet of Things technology for an autonomous photovoltaic solar energy system monitoring,\" _E3S Web of Conferences_, vol. 601, art. 00056, 2025, doi: 10.1051/e3sconf/202560100056.", "https://doi.org/10.1051/e3sconf/202560100056"],
  ["jnteti-firebase", "D. Rofianto, E. W. Kenali, K. Amaliah, J. Fitra, H. Fathoni, T. K. Khoerunnisa, dan H. P. Sari, \"IoT-based smart irrigation and fertilization system with realtime cloud integration,\" _Jurnal Nasional Teknik Elektro dan Teknologi Informasi_, vol. 15, no. 1, pp. 34–43, 2026, doi: 10.22146/jnteti.v15i1.23124.", "https://doi.org/10.22146/jnteti.v15i1.23124"],
  ["arxiv-firebase", "A. Hasib dan A. S. M. A. S. Akib, \"Cloud-enabled IoT system for real-time environmental monitoring and remote device control using Firebase,\" arXiv:2601.17414, Jan. 2026 (pracetak, belum ditelaah sejawat).", "https://arxiv.org/abs/2601.17414"],
  ["spec", "Kelompok Capstone A-02, \"SPEC.md: spesifikasi dan log pengembangan dashboard load shifting,\" repositori GitHub privat AisyaRahmaNH/dashboard-load-shifting, 2026."],
  ["pressman", "R. S. Pressman dan B. R. Maxim, _Software Engineering: A Practitioner's Approach_, 9th ed. New York, NY, USA: McGraw-Hill Education, 2020."],
  ["iso25010", "International Organization for Standardization, _ISO/IEC 25010:2023 Systems and software engineering – Systems and software Quality Requirements and Evaluation (SQuaRE) – Product quality model_, Geneva: ISO, 2023.", "https://www.iso.org/standard/78176.html"],
  ["wcag", "World Wide Web Consortium (W3C), \"Web Content Accessibility Guidelines (WCAG) 2.1,\" W3C Recommendation, 2018.", "https://www.w3.org/TR/WCAG21/"],
  ["fb-readme", "Kelompok Capstone A-02, \"Cara mengakses data Firebase JDSS EMS\" dan skrip ekspor_riwayat.py, dokumen internal (C501/Firebase), Yogyakarta, 14 Nov. 2026."],
];
