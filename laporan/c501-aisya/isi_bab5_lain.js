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
    ...keterangan("KETERANGAN", ["Subbab 5.1.11 disatukan Ivan (PIC Bab 5). Ivan: uji alat fisik (hari EMS mati vs aktif). Zhafran: skenario & simulasi. Aisya: ekspor riwayat Firebase, grafik, dan tabel hasil. Bagian di bawah ini adalah porsi Aisya."]),
    p("**Sumber data.** [[m:Selama dua hari uji (satu hari EMS mati: semua kanal MANUAL OFF; satu hari EMS aktif: semua kanal AUTO), ESP32 menulis satu catatan riwayat per menit ke Realtime Database. Purwarupa hanya memakai panel 50 Wp sehingga kedua hari tidak dipasangkan menurut cuaca; indikator dinyatakan sebagai porsi dari waktu surplus pada hari itu sendiri, sehingga perbedaan cuaca antarhari tidak memengaruhi perbandingan.]] [[m:Bila dua hari uji tidak memungkinkan, satu hari cerah dibagi menjadi dua sesi yang sama panjang selama aki penuh, misalnya 11.30–12.30 semua kanal MANUAL OFF lalu 12.30–13.30 semua kanal AUTO; skrip yang sama memisahkan kedua sesi dengan opsi --bagi.]] [[m:Protokol C-251 (7 hari baseline + 7 hari operasi) dipersingkat menjadi 1 + 1 hari karena waktu. Pada uji alat, semua indikator diukur langsung oleh sensor purwarupa (INA226 dan PZEM-004T).]] Data diekspor dari konsol Firebase (Export JSON per tanggal) lalu diolah dengan skrip ekspor_riwayat.py {ref:fb-readme}."),
    p("**Pengolahan.** [[m:Data per menit diambil dari tombol Unduh data rentang di halaman Riwayat Data (CSV, satu baris per menit, berisi tegangan dan arus aki, status limit, ac_w_rata, serta status dan lama nyala tiap kanal), lalu diolah skrip buat_before_after.py (dua CSV sebagai masukan; tabel dan gambar di bawah dibuat otomatis). Satu baris = satu menit (Δt = 1/60 jam). Indikator yang dihitung:]]"),
    ...butir([
      "[[m:waktu surplus T_s = jumlah menit dengan limit = true, yaitu firmware menyatakan aki penuh dan tegangan ≥ 13,5 V sehingga SCC menahan arus PV;]]",
      "[[m:waktu surplus terbuang T_b = jumlah menit dengan limit = true dan semua kanal mati;]]",
      "[[m:porsi surplus dimanfaatkan η = (T_s − T_b) ÷ T_s × 100 %; hari EMS mati bernilai 0 %;]]",
      "[[m:energi beban AUTO dipasok PV E_serap = Σ ac_w_rata × Δt pada menit ada kanal AUTO menyala dan arus aki ≥ 0, artinya aki tidak mengeluarkan arus sehingga beban dipasok surplus PV (PZEM-004T);]]",
      "[[m:energi beban AUTO dari aki E_aki = Σ |V × I| × Δt pada menit ada kanal AUTO menyala dan arus aki < 0 (INA226; arus positif = mengisi);]]",
      "[[m:jumlah pindah relai = jumlah perubahan ch1–ch3 (0 → 1 atau 1 → 0) selama kanal dalam mode AUTO.]]",
    ]),
    ...(SIM ? [
      p("[[m:Karena uji dua hari dengan alat belum dilakukan, Tabel 5.3 sementara diisi hasil simulasi satu hari contoh (29 Agustus 2026): PV dan beban rumah terukur inverter diskalakan 1 : 99 ke purwarupa 50 Wp, lalu dijalankan dua kali dengan aturan firmware yang sama, yaitu tanpa EMS (semua beban mati) dan dengan EMS. Cuaca kedua kasus identik, sehingga perbedaannya murni akibat EMS.]] [[cek:data simulasi, bukan hasil ukur alat; ganti dengan hasil uji 2 hari ESP32 asli]]"),
    ] : []),
    ...tabel("before-after", SIM ? "[[m:Hasil before-after purwarupa (simulasi hari contoh 29 Agustus 2026)]]" : "[[m:Hasil before-after purwarupa (indikator C-501)]]",
      ["Indikator", SIM ? "EMS mati" : "Hari EMS mati", SIM ? "EMS aktif" : "Hari EMS aktif", "Keterangan"],
      SIM ? [
        ["[[m:Energi masuk ke aki sebelum status penuh (Wh)]]", "96,8", "96,8", "Sama karena cuaca sama"],
        ["Durasi aki tertahan di float tanpa beban (menit)", "315", "0", "Ukuran surplus terbuang"],
        ["[[m:PV terbuang karena SCC membatasi (Wh)]]", "32,3", "2,6", "[[m:Berkurang 92 %]]"],
        ["Energi surplus terserap beban AUTO (Wh)", "0", "29,7", "Selisih PV terbuang kedua kasus"],
        ["[[m:Energi beban AUTO setelah status penuh lepas (Wh)]]", "–", "50,0", "[[m:Sebagian dari PV, sisanya dari aki: SoC turun 100 → 89,9 % (±32,7 Wh)]]"],
        ["Jumlah pindah relai", "0", "6", "pompa ON 13.15, pemanas ON 13.25, LED ON 13.35, LED OFF 13.40, pemanas OFF 13.45, pompa OFF 15.35"],
      ] : (BA ? BA.baris : [["Tanggal uji (jumlah menit data)", "[[isi:]]", "[[isi:]]", "Dari CSV Unduh data rentang"],
       ["[[m:Waktu surplus T_s (menit)]]", "[[isi:]]", "[[isi:]]", "Menit limit = true"],
       ["[[m:Waktu surplus terbuang T_b (menit)]]", "[[isi:]]", "[[isi:]]", "Limit = true, semua kanal mati"],
       ["[[m:Porsi surplus dimanfaatkan η (%)]]", "0", "[[isi:]]", "(T_s − T_b) ÷ T_s"],
       ["[[m:Energi beban AUTO dipasok PV (Wh)]]", "0", "[[isi:]]", "PZEM-004T, arus aki ≥ 0"],
       ["[[m:Energi beban AUTO dari aki (Wh)]]", "0", "[[isi:]]", "INA226, arus aki < 0"],
       ["Jumlah pindah relai", "0", "[[isi:]]", "Perubahan ch1–ch3 saat AUTO"]]),
      [3.0, 1.2, 1.2, 3.2]),
    ...(SIM ? [
      p("[[m:Tanpa EMS, aki tertahan penuh 5,2 jam dan 32,3 Wh PV terbuang. Dengan EMS, pompa menyala pukul 13.15 begitu aki penuh, disusul pemanas dan LED; setelah SoC turun di bawah 98 % LED dan pemanas dilepas, sedangkan pompa dipertahankan sampai SoC < 90 % pukul 15.35. PV terbuang turun menjadi 2,6 Wh (92 % lebih kecil). Harga yang dibayar adalah aki turun ke ±89,9 % sebelum sore, masih jauh di atas batas proteksi 50 %.]]"),
      ...gambar("before-after", G + "as_before_after_sim.png", "[[m:Perbandingan EMS mati dan EMS aktif pada hari contoh 29 Agustus 2026 (simulasi skala purwarupa)]] [[cek:data simulasi; ganti dengan grafik uji alat]]", 15.5),
    ] : [
      ...(BA ? gambar("before-after", G + "as_before_after_uji.png", "[[m:Perbandingan hari EMS mati dan hari EMS aktif pada purwarupa: tegangan aki, status limit (arsir), dan daya AC per menit]]", 15.5)
        : gambarKosong("before-after", "grafik dua panel dibuat otomatis oleh buat_before_after.py dari dua CSV Unduh data rentang (hari EMS mati dan hari EMS aktif)", "Perbandingan hari EMS mati dan hari EMS aktif pada purwarupa")),
    ]),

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
        "– Proteksi tegangan rendah untuk semua kanal termasuk manual. [[cek:hasil uji]]\n" +
        "– Urutan prioritas pompa → pemanas → EV (LED), dapat diubah dari dashboard.\n" +
        "– Perangkat keras: SCC PWM 30 A, aki 3 × 9 Ah, inverter 300 W, INA226 + shunt, PCB sendiri, LED 10 W mewakili EV, tanpa halogen, pengaman fuse tanpa MCB.\n" +
        "– Perangkat lunak: MQTT TLS (EMQX Cloud), riwayat dan log kejadian di Firebase, dashboard web berperan di Vercel, halaman Simulasi Beban untuk demo; riwayat memuat daya AC dan porsi nyala tiap kanal.\n" +
        "– RAB: realisasi Rp2.994.562 (rencana Rp2.686.000), di bawah plafon Rp3.000.000.\n" +
        "– Spesifikasi: target SCR +20 % diganti energi surplus terserap beban AUTO dan energi yang diambil dari aki (diukur purwarupa); tambah akurasi DC; indikator tagihan, intervensi manual, kepuasan penghuni ke saran.\n" +
        "– Validasi skala rumah: \"digital twin\" dilaksanakan sebagai simulasi replay data aktual.\n" +
        "– Pengujian: Bab Simulasi Pendahuluan diganti hasil pengujian purwarupa dan subbab improvement. [[cek:lengkapi setelah uji ulang]]"]],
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
  ["engerer", "N. A. Engerer dan F. P. Mills, \"KPV: A clear-sky index for photovoltaics,\" _Solar Energy_, vol. 105, pp. 679–693, 2014, doi: 10.1016/j.solener.2014.04.019. [[cek:verifikasi DOI]]", "https://doi.org/10.1016/j.solener.2014.04.019"],
  ["nasa-power", "NASA Langley Research Center, \"NASA POWER: Prediction of Worldwide Energy Resources,\" data harian CERES SYN1deg.", "https://power.larc.nasa.gov/"],
  ["open-meteo", "Open-Meteo, \"Historical Weather API (reanalisis ERA5),\" open-meteo.com.", "https://open-meteo.com/en/docs/historical-weather-api"],
  ["c251", "Kelompok Capstone A-02, \"Rancang Bangun Sistem _Load Shifting_ Otomatis Berbasis IoT untuk Mitigasi _Excess Energy_ pada PLTS Hybrida Skala Rumah Tangga,\" Dokumen C-251, Departemen Teknik Elektro dan Teknologi Informasi, Universitas Gadjah Mada, Yogyakarta, 2026."],
  ["log", "Kelompok Capstone A-02, \"Log perubahan C-251 ke C-501,\" dokumen internal, Yogyakarta, 14 Nov. 2026."],
  ["tarif-pln", "Bisnis.com, \"Jaga daya beli masyarakat, cek daftar lengkap tarif listrik PLN Juni 2026,\" 31 Mei 2026. [[cek:ganti dengan pengumuman resmi PLN/Kementerian ESDM bila tersedia]]", "https://ekonomi.bisnis.com/read/20260531/44/1977385/jaga-daya-beli-masyarakat-cek-daftar-lengkap-tarif-listrik-pln-juni-2026"],
  ["permen2-2024", "Kementerian Energi dan Sumber Daya Mineral RI, _Peraturan Menteri ESDM Nomor 2 Tahun 2024 tentang Pembangkit Listrik Tenaga Surya Atap yang Terhubung pada Jaringan Tenaga Listrik Pemegang Izin Usaha Penyediaan Tenaga Listrik untuk Kepentingan Umum_, Jakarta, 2024.", "https://peraturan.bpk.go.id/Details/288519/permen-esdm-no-2-tahun-2024"],
  ["xbanner", "Kelompok Capstone A-02, \"JDSS EMS: Manajemen Energi Sisi Beban PLTS _Off-grid_,\" X-Banner Capstone Expo DTETI, Yogyakarta, Nov. 2026."],
  ["simulasi", "Kelompok Capstone A-02, \"Simulasi _replay_ logika firmware pada data DESS rumah studi kasus,\" skrip dan laporan internal (bukti-analisis/simulasi-firmware), Yogyakarta, Nov. 2026."],
  ["fb-docs", "Google, \"Firebase documentation,\" Firebase.", "https://firebase.google.com/docs"],
  ["jwt", "M. Jones, J. Bradley, dan N. Sakimura, \"JSON Web Token (JWT),\" IETF RFC 7519, Mei 2015.", "https://www.rfc-editor.org/rfc/rfc7519"],
  ["fb-auth", "Google, \"Manage user sessions,\" Firebase Authentication documentation.", "https://firebase.google.com/docs/auth/admin/manage-sessions"],
  ["fb-rtdb", "Google, \"Firebase Realtime Database,\" Firebase documentation.", "https://firebase.google.com/docs/database"],
  ["fb-rules", "Google, \"Understand Firebase Realtime Database Security Rules,\" Firebase documentation.", "https://firebase.google.com/docs/database/security"],
  ["fb-harga", "Google, \"Firebase pricing plans,\" Firebase.", "https://firebase.google.com/pricing"],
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
  ["e3s-pv", "Mimouni, Chahet, El Amrani, El Amraoui, dan Bejjit, \"Internet of Things technology for an autonomous photovoltaic solar energy system monitoring,\" _E3S Web of Conferences_, vol. 601, art. 00056, 2025, doi: 10.1051/e3sconf/202560100056. [[cek:nama depan/inisial penulis]]", "https://doi.org/10.1051/e3sconf/202560100056"],
  ["jnteti-firebase", "D. Rofianto, E. W. Kenali, K. Amaliah, J. Fitra, H. Fathoni, T. K. Khoerunnisa, dan H. P. Sari, \"IoT-based smart irrigation and fertilization system with realtime cloud integration,\" _Jurnal Nasional Teknik Elektro dan Teknologi Informasi_, vol. 15, no. 1, pp. 34–43, 2026, doi: 10.22146/jnteti.v15i1.23124.", "https://doi.org/10.22146/jnteti.v15i1.23124"],
  ["arxiv-firebase", "Hasib dan Akib, \"Cloud-enabled IoT system for real-time environmental monitoring and remote device control using Firebase,\" arXiv:2601.17414, Jan. 2026. [[cek:nama lengkap penulis; pracetak, belum ditelaah sejawat]]", "https://arxiv.org/abs/2601.17414"],
  ["spec", "Kelompok Capstone A-02, \"SPEC.md: spesifikasi dan log pengembangan dashboard load shifting,\" repositori GitHub privat AisyaRahmaNH/dashboard-load-shifting, 2026."],
  ["pressman", "R. S. Pressman dan B. R. Maxim, _Software Engineering: A Practitioner's Approach_, 9th ed. New York, NY, USA: McGraw-Hill Education, 2020."],
  ["iso25010", "International Organization for Standardization, _ISO/IEC 25010:2023 Systems and software engineering – Systems and software Quality Requirements and Evaluation (SQuaRE) – Product quality model_, Geneva: ISO, 2023.", "https://www.iso.org/standard/78176.html"],
  ["wcag", "World Wide Web Consortium (W3C), \"Web Content Accessibility Guidelines (WCAG) 2.1,\" W3C Recommendation, 2018.", "https://www.w3.org/TR/WCAG21/"],
  ["fb-readme", "Kelompok Capstone A-02, \"Cara mengakses data Firebase JDSS EMS\" dan skrip ekspor_riwayat.py, dokumen internal (C501/Firebase), Yogyakarta, 14 Nov. 2026."],
];
