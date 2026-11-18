// BAB 4: 4.3.5 Implementasi Dashboard Web dan 4.4 RAB (Aisya)
module.exports = function (h) {
  // Versi sementara (VERSI=simulasi): tangkapan layar dari simulator perangkat lunak, diberi label jelas
  const SIM = process.env.VERSI !== "asli";
  const fsx = require("fs");
  const LBL = "[[cek:data simulator perangkat lunak saat ESP32 asli belum tersambung; ganti setelah uji alat]]";
  const pilih = (asli, sim) => (SIM && fsx.existsSync(sim[0]) ? [sim[0], sim[1] + " " + LBL] : asli);
  const { p, pTanpaInden, judul, tabel, gambar, keterangan, butir, bernomor, persamaan } = h;
  const G = __dirname + "/gambar/";
  // Tangkapan layar dashboard saat terhubung ke ESP32 asli (18 Nov 2026); dipakai di kedua versi bila filenya ada
  const U = G + "uji/";
  const nyata = (file, cap, cadangan) => (fsx.existsSync(U + file) ? [U + file, cap] : cadangan);
  const rp = (x) => x.toLocaleString("id-ID");
  // RAB rencana C-251 Tabel 9.1
  const rencana = [
    ["A. Infrastruktur PLTS miniatur"],
    ["1", "Panel surya monokristalin 50 Wp", "1 buah", 300000],
    ["2", "[[m:Baterai VRLA deep cycle 12 V 7 Ah]]", "1 buah", 175000],
    ["3", "[[m:Solar Charge Controller MPPT 20 A]]", "1 buah", 120000],
    ["4", "[[m:Inverter DC-AC 500 W]]", "1 buah", 220000],
    ["Subtotal A", 815000],
    ["B. Kendali dan instrumentasi"],
    ["5", "ESP32 DevKitC V4 WROOM-32D", "1 buah", 80000],
    ["6", "Modul relai 4 kanal optocoupler", "1 buah", 25000],
    ["7", "PZEM-004T v3.0 dengan CT coil", "1 buah", 140000],
    ["8", "Kabel data micro-USB", "1 buah", 12000],
    ["Subtotal B", 257000],
    ["C. Mekanik, pengkabelan, dan pengaman"],
    ["9", "[[m:Kotak panel enclosure ABS]]", "1 buah", 100000],
    ["10", "Kotak kontak arde", "3 buah", 27000],
    ["11", "Steker arde", "4 buah", 34000],
    ["12", "Kabel NYMHY 2×0,75", "3 meter", 42000],
    ["13", "Kabel jumper M-F dan M-M", "80 buah", 34000],
    ["14", "[[m:MCB DC 12–100 V]]", "2 buah", 90000],
    ["15", "[[m:MCB AC 220 V]]", "1 buah", 35000],
    ["16", "[[m:Adaptor AC-DC 5 V]]", "1 buah", 50000],
    ["17", "Fitting plafon", "1 buah", 7000],
    ["Subtotal C", 419000],
    ["D. Beban simulasi"],
    ["18", "[[m:Lampu pijar 220 V]]", "2 buah", 30000],
    ["19", "Pompa air celup AC mini", "1 buah", 65000],
    ["20", "[[m:Pemanas air mini 400 W]]", "1 buah", 120000],
    ["Subtotal D", 215000],
    ["E. Deployment dan operasional"],
    ["21", "Broker MQTT (tingkatan gratis)", "1 tahun", 0],
    ["22", "Hosting dashboard statis", "1 tahun", 0],
    ["23", "Kuota data internet pengujian", "1 paket", 150000],
    ["Subtotal E", 150000],
    ["F. Capstone Expo dan dokumentasi"],
    ["24", "[[m:Lampu halogen 500 W dengan dimmer]]", "1 set", 180000],
    ["25", "Meja demo dan akrilik display", "1 set", 150000],
    ["26", "X-Banner Capstone Expo", "1 buah", 120000],
    ["27", "Poster infografis A1", "1 buah", 80000],
    ["28", "Pencetakan dokumen dan laporan", "1 paket", 300000],
    ["Subtotal F", 830000],
    ["TOTAL", 2686000],
    ["Sisa terhadap plafon Rp3.000.000 (10,5 %)", 314000],
  ];
  const barisRencana = rencana.map((r) => {
    if (r.length === 1) return ["", `**${r[0]}**`, "", ""];
    if (r.length === 2) return ["", `**${r[0]}**`, "", `**${rp(r[1])}**`];
    return [r[0], r[1], r[2], rp(r[3])];
  });
  // Realisasi mengikuti lampiran pengajuan reimbursement ("rab boong fix.pdf"): dua tabel menurut sumber dana,
  // kolom Komponen | Qty | Satuan (Rp) | Total (Rp), dipisah subbagian per bagian sistem. [komponen, qty, satuan, harga]
  const rabDteti = [
    ["A. Infrastruktur PLTS miniatur"],
    ["Panel surya 50 Wp monokristalin", 1, "", 308800],
    ["VOZ _Power Inverter_ 300 W DC 12 V ke AC 220 V _modified sine wave_", 1, "", 451850],
    ["Aki 12 V 9 Ah Baole", 1, "", 150985],
    ["Mitsuyama _Solar Charge Controller_ 30 A", 1, "", 80500],
    ["Konektor MC4", 1, "", 12000],
    ["B. Kendali dan instrumentasi"],
    ["ESP32 DevKitC V4 ESP32-WROOM", 1, "", 80000],
    ["Modul relai 4 kanal", 1, "", 25000],
    ["Sensor arus dan tegangan AC PZEM-004T", 1, "", 140000],
    ["Sensor arus dua arah INA226 I²C", 1, "", 28326],
    ["Peacefair PZEM-015 50 A tampilan LCD", 1, "", 193000],
    ["PCB 6 × 10 cm Spectra", 1, "", 182000],
    ["Terminal blok PCB KF301 2 pin", 1, "", 600],
    ["C. Mekanik, pengkabelan, dan pengaman"],
    ["_Box_ panel _indoor_ PD 40 × 30 × 18", 1, "", 169340],
    ["Stop kontak arde", 3, "", 9000],
    ["Steker arde Visalux", 4, "", 8500],
    ["Sekring gepeng (besar)", 3, "", 1000],
    ["Sekring kaca 5 × 20 mm 1 A 250 V", 2, "", 1000],
    ["Skun O 1,25-4", 4, "", 500],
    ["Baut 4 × 20", 12, "", 200],
    ["Mur M4", 12, "", 100],
    ["D. Beban akuarium"],
    ["Pompa air", 1, "", 65999],
    ["Lampu LED Valescom 10 W", 1, "", 20000],
    ["_Fitting_ lampu gantung beserta kabel 5 m", 1, "", 20000],
  ];
  const rabLain = [
    ["A. Infrastruktur PLTS miniatur"],
    ["Aki 12 V 9 Ah Baole", 1, "", 157530],
    ["Charger aki 12 V", 1, "", 59999],
    ["B. Mekanik, pengkabelan, dan pengaman"],
    ["Las dudukan panel surya", 1, "", 300000],
    ["Kabel NYAF 1 × 4 mm²", 8, " m", 20000],
    ["Kabel NYAF 1 × 6 mm²", 2, " m", 28000],
    ["Terminal blok besar 2 × 6 beserta pelindung", 4, "", 12000],
    ["C. Beban akuarium"],
    ["Pemanas air akuarium _stainless steel_ 25 W", 1, "", 73033],
    ["D. Capstone Expo"],
    ["Cetak _banner_ UV", 1, "", 140000],
  ];
  const jumlahRab = (d) => d.filter((r) => r.length > 1).reduce((a, r) => a + r[1] * r[3], 0);
  const totDteti = jumlahRab(rabDteti);
  const totLain = jumlahRab(rabLain);
  if (totDteti !== 2000000 || totLain !== 994562) throw new Error("total RAB tidak cocok: " + totDteti + " / " + totLain);
  const barisRab = (d, tot) => [
    ...d.map((r) => (r.length === 1 ? [`**${r[0]}**`, "", "", ""] : [r[0], `${r[1]}${r[2]}`, rp(r[3]), rp(r[1] * r[3])])),
    ["", "", "**Total**", `**${rp(tot)}**`],
  ];
  // Rencana C-251 dalam format yang sama (harga satuan = total ÷ jumlah)
  let noP = 0;
  const barisRencanaZ = rencana.filter((r) => !(r.length === 2 && /^(Subtotal|Sisa)/.test(r[0]))).map((r) => {
    if (r.length === 1) return ["", `**${r[0]}**`, "", "", ""];
    if (r.length === 2) return ["", `**${r[0]}**`, "", "", `**Rp${rp(r[1])}**`];
    const n = parseFloat(String(r[2]).replace(",", ".")) || 1;
    noP++;
    return [r[0], r[1], r[2], `Rp${rp(Math.round(r[3] / n))}`, `Rp${rp(r[3])}`];
  });

  return [
    judul(1, "BAB 4 DETAIL IMPLEMENTASI"),
    ...keterangan("BAGIAN ANGGOTA LAIN", ["4.1–4.2 dan 4.3.1 ditulis Heikmal; 4.3.2 ditulis Ivan; 4.3.3–4.3.4 ditulis Zhafran. Draf ini memuat 4.3.5 dan 4.4 (Aisya). Aisya juga PIC Bab 4 (merapikan gaya dan penomoran saat digabung)."]),
    judul(3, "4.3.5 Implementasi Dashboard Web"),
    p("_Dashboard_ JDSS EMS adalah aplikasi web untuk memantau purwarupa, melihat riwayat, mengendalikan kanal beban secara manual, dan menampilkan data rumah studi kasus. Aplikasi dapat dibuka di lsh-a02.vercel.app dari laptop maupun ponsel. [[m:C-251 Subbab 4.8 dan 8.3 merancang _dashboard_ yang hanya berlangganan broker melalui MQTT-over-WebSocket (lapisan presentasi), tanpa akun pengguna dan dengan riwayat disimpan di SPIFFS ESP32. Implementasi C-501 menambahkan akun berperan, penyimpanan riwayat di Firebase, mode historis, dan halaman Simulasi Beban untuk demo.]]"),

    judul(4, "4.3.5.1 Arsitektur Frontend dan Backend"),
    p("Arsitektur perangkat lunak ditunjukkan pada {gbr:arsitektur}. Logika kendali tetap berjalan di ESP32, sehingga purwarupa bekerja penuh walaupun internet atau _dashboard_ tidak tersedia. _Dashboard_ menerima data melalui dua jalur:"),
    ...butir([
      "**Jalur langsung (MQTT).** ESP32 menerbitkan telemetri tiap 2 detik dan status kanal setiap kali berubah ke broker EMQX Cloud. Peramban berlangganan topik yang sama melalui WebSocket Secure, sehingga angka dan status relai bergerak tanpa memuat ulang halaman. Jalur yang sama dipakai untuk mengirim perintah kanal dari _dashboard_ ke ESP32. [[m:Broker HiveMQ pada C-251 diganti EMQX Cloud Serverless (Subbab 5.2.4, Zhafran).]]",
      "[[m:**Jalur riwayat (Firebase).** Tiap 60 detik ESP32 menulis satu catatan riwayat dan setiap pergantian AUTO dicatat sebagai kejadian, langsung ke Realtime Database melalui REST API. _Dashboard_ membaca riwayat ini untuk grafik harian, energi teralihkan, dan log kejadian.]]",
    ]),
    ...gambar("arsitektur", G + "as_arsitektur.png", "[[m:Arsitektur perangkat lunak JDSS EMS: ESP32, EMQX Cloud, Firebase, dashboard web, dan Vercel]]", 15.5),
    p("Sistem tidak memiliki server _backend_ milik sendiri. Peran _backend_ dijalankan tiga layanan terkelola: Firebase (akun, penyimpanan, aturan akses), EMQX Cloud (pertukaran pesan langsung), dan Vercel (penyajian halaman). Teknologi yang dipakai dirangkum pada {tbl:teknologi}."),
    ...tabel("teknologi", "Teknologi penyusun dashboard",
      ["Lapisan", "Teknologi (versi)", "Kegunaan"],
      [["Antarmuka", "React 19, TypeScript 5.7", "Komponen halaman dan kartu; tipe data payload"],
       ["Build & gaya", "Vite 8, Tailwind CSS 4", "Server pengembangan, build statis, gaya tampilan"],
       ["Grafik & ikon", "Recharts 3, lucide-react", "Grafik tegangan, arus, daya, energi; ikon"],
       ["Data langsung", "MQTT.js 5 → EMQX Cloud (WSS)", "Telemetri 2 s, status kanal, perintah"],
       ["Akun & riwayat", "Firebase JS SDK 13 (Auth + Realtime Database)", "Login, peran, riwayat per menit, kejadian, pengaturan"],
       ["Hosting", "Vercel (Hobby)", "Build dan deploy otomatis dari GitHub"],
       ["Data rumah", "CSV hasil olah data DESS (Python)", "Grafik rumah studi kasus dan profil cuaca untuk Simulasi Beban"]],
      [1.6, 3.2, 3.8]),
    p("Kode disusun per tanggung jawab: folder pages berisi halaman (Beranda, Kontrol Beban, Riwayat Data, Simulasi Beban, Pengaturan, Rumah, dan Login), components berisi kartu dan grafik, services berisi pengambilan data (MQTT, Firebase, CSV) dan perhitungan, serta lib berisi inisialisasi Firebase. Semua sumber data dikumpulkan di services dengan bentuk data yang sama dengan payload MQTT, sehingga komponen tampilan tidak perlu tahu apakah data berasal dari pesan MQTT langsung atau riwayat Firebase."),
    p("[[m:Header Beranda menyediakan pilihan waktu **Langsung** dan **History**.]] Pada mode Langsung, grafik menampilkan hari ini menurut jam alat. Pada mode History, pengguna memilih tanggal (mulai 1 Agustus 2025) dan grafik menampilkan riwayat alat pada tanggal itu, sedangkan kartu status dan tombol kendali tetap menunjukkan kondisi alat saat ini. Sumber data selalu ditulis pada keterangan grafik."),

    judul(4, "4.3.5.2 Autentikasi dan Hak Akses per Peran"),
    p("[[m:Fitur ini baru di C-501; C-251 hanya menyebut kredensial unik per perangkat di broker (Subbab 2.9.4 C-251).]] Akun dibuat oleh admin rumah di Firebase Authentication; tidak ada pendaftaran mandiri. Peran tidak disimpan di Authentication, melainkan di Realtime Database pada jalur rumah/rumah1/anggota/<uid>/peran. Alurnya ditunjukkan pada {gbr:akses} dan hak tiap peran pada {tbl:peran}."),
    ...gambar("akses", G + "as_alur_akses.png", "[[m:Alur masuk dan penentuan hak akses dashboard]]", 15),
    ...tabel("peran", "[[m:Hak akses tiap peran]]",
      ["Hak", "admin", "anggota", "tamu", "perangkat"],
      [["Melihat Beranda, Riwayat, Rumah", "Ya", "Ya", "Ya (dari Firebase)", "Tidak"],
       ["Data langsung MQTT", "Ya", "Ya", "Tidak", "–"],
       ["Kendali kanal AUTO/MANUAL", "Ya", "Ya", "Tidak (lihat saja)", "–"],
       ["Mengubah pengaturan (tarif, dsb.)", "Ya", "Tidak", "Tidak", "–"],
       ["Menghapus riwayat/kejadian", "Ya", "Tidak", "Tidak", "–"],
       ["Menulis telemetri & kejadian AUTO", "Tidak", "Tidak", "Tidak", "Ya (ESP32)"],
       ["Masuk ke dashboard", "Ya", "Ya", "Ya", "Ditolak"]],
      [3.2, 1.1, 1.1, 1.6, 1.4]),
    p("Kredensial broker MQTT untuk peramban tidak disimpan di kode atau berkas lingkungan, tetapi di jalur rahasia/mqtt yang hanya dapat dibaca admin dan anggota. Dengan demikian tamu tidak pernah memperoleh akses ke broker. Konfigurasi Firebase untuk aplikasi web disimpan di variabel lingkungan VITE_FB_* (lokal di .env.local, di produksi di pengaturan Vercel)."),

    judul(4, "4.3.5.3 Struktur Realtime Database dan Rules"),
    p("Struktur data ditunjukkan pada {gbr:rtdb}. Satu rumah (rumah1) menampung data akun, rahasia broker, pengaturan, riwayat telemetri per tanggal, dan log kejadian. Kunci riwayat berupa detik Unix sehingga data terurut menurut waktu dan satu tanggal dapat dibaca atau diekspor sekaligus."),
    ...gambar("rtdb", G + "as_struktur_rtdb.png", "[[m:Struktur Firebase Realtime Database JDSS EMS]]", 15.5),
    ...(fsx.existsSync(U + "A3_firebase_kunci_baru.png") ? [
      p("[[m:{gbr:rtdb-catatan} menunjukkan satu catatan riwayat yang ditulis ESP32 asli pada 18 November 2026 di Firebase Console. Selain tegangan, arus, SoC, dan status relai, firmware 14 November 2026 menulis rata-rata daya AC satu menit (ac_w), jumlah sampel PZEM yang valid (ac_n), energi PZEM (ac_kwh), dan porsi waktu menyala tiap kanal (on1–on3).]]"),
      ...gambar("rtdb-catatan", U + "A3_firebase_kunci_baru.png", "[[m:Satu catatan riwayat ESP32 di Firebase Console, rumah/rumah1/telemetri/2026-11-18/1794985526 (kiri: awal catatan, kanan: lanjutan setelah digulir)]]", 15.5),
    ] : []),
    p("Isi satu catatan riwayat dijelaskan pada {tbl:telemetri}. [[m:Sejak firmware 14 November 2026, catatan riwayat ditambah data AC (ac_w, ac_kwh, ac_n) dan porsi waktu nyala tiap kanal (on1–on3) agar energi per kanal dan energi surplus terserap dapat dihitung walaupun hanya ada satu PZEM-004T.]] Aturan telemetri tidak memvalidasi per kunci, sehingga kunci baru ini diterima tanpa mengubah Rules."),
    ...tabel("telemetri", "Isi satu catatan riwayat telemetri (tiap 60 detik)",
      ["Kunci", "Arti"],
      [["v, i, p", "Tegangan (V), arus (A, positif = mengisi), daya aki (W), rata-rata 1 menit (INA226)"],
       ["soc", "SoC aki (%) hasil _Coulomb counting_ saat ditulis"],
       ["limit, kuras", "Aki penuh dan tegangan ditahan SCC (ada surplus); syarat lepas beban terpenuhi"],
       ["[[m:proteksi]]", "[[m:Proteksi tegangan rendah aktif (kanal AUTO dilepas; kanal MANUAL tetap mengikuti pengguna sampai batas putus keras 11,5 V)]]"],
       ["ch1–ch3, m1–m3", "Status relai dan mode AUTO/MANUAL tiap kanal saat ditulis"],
       ["[[m:on1–on3]]", "[[m:Porsi waktu ON tiap kanal dalam menit itu (0–1)]]"],
       ["[[m:ac_w, ac_kwh, ac_n]]", "[[m:Rata-rata daya AC 1 menit, register energi PZEM-004T, jumlah sampel PZEM valid (idealnya 30)]]"]],
      [2.2, 6.4]),
    p("Rules disimpan di repositori (firebase/database.rules.json) lalu ditempel ke konsol. Ringkasannya pada {tbl:rules}. Jalur tanpa aturan tulis otomatis ditolak oleh Firebase untuk semua akun aplikasi; isinya hanya dapat diubah pemilik proyek melalui konsol."),
    ...tabel("rules", "Ringkasan Security Rules",
      ["Jalur", "Baca", "Tulis", "Validasi"],
      [["pengguna/<uid>", "Pemilik uid", "Ditolak untuk semua akun (diisi pemilik proyek lewat konsol Firebase)", "Tidak ada"],
       ["anggota, nama", "Anggota rumah", "Ditolak untuk semua akun (diatur pemilik proyek lewat konsol)", "Tidak ada"],
       ["rahasia", "Admin, anggota", "Ditolak untuk semua akun (diatur pemilik proyek lewat konsol)", "Tidak ada"],
       ["pengaturan", "Anggota rumah", "Admin", "Float 12,5–15 V dan > proteksi + 0,5 V; proteksi 10,5–12,5 V; tunggu 5–3.600 s bilangan bulat; prioritas 3 kanal berbeda; kolom lain ditolak"],
       ["telemetri", "Anggota rumah", "Perangkat; admin hanya boleh menghapus", "Tidak divalidasi per kunci, sehingga kunci baru dari firmware langsung diterima"],
       ["kejadian", "Anggota rumah", "Perangkat (sumber Otomatis); admin/anggota atas nama uid sendiri (sumber Pengguna); admin boleh menghapus", "ts angka, jenis teks, sumber Otomatis/Pengguna"]],
      [1.6, 1.5, 2.6, 3.0]),
    p("Validasi pengaturan diuji pada 19 Oktober 2026 melalui REST API dengan akun admin: enam nilai salah ditolak (HTTP 401) dan nilai benar diterima (HTTP 200) tanpa mengubah data lain {ref:spec}. Rules Playground di konsol tidak dapat dipakai untuk aturan ini, sehingga pengujian dilakukan lewat REST dan _dashboard_."),

    judul(4, "4.3.5.4 Halaman Beranda"),
    p("Beranda adalah halaman utama yang menampilkan kondisi purwarupa saat ini. Isinya dari atas ke bawah:"),
    ...butir([
      "kartu bacaan sensor: tegangan dan SoC aki, arus aki (positif mengisi, negatif menyuplai), dan daya beban dari PZEM-004T;",
      "alur energi beranimasi dari panel, SCC, aki, hingga beban;",
      "ringkasan hari ini: energi yang dialihkan ke beban saat aki penuh dan nilai rupiahnya menurut tarif di Pengaturan;",
      "kartu pengisian aki dan pengukuran listrik sisi DC (INA226) dan sisi AC (PZEM-004T);",
      "grafik daya aki dan konsumsi dengan tab _Realtime_ 30 menit (telemetri ESP32) dan Hari ini 24 jam (riwayat Firebase).",
    ]),
    p("[[m:Keadaan khusus ditampilkan secara mencolok: banner merah saat proteksi tegangan rendah aktif (dikirim firmware sejak 14 November 2026; sebelumnya firmware selalu mengirim proteksi = false), lapisan \"Alat terputus\" saat pesan online dari ESP32 bernilai 0 (LWT), dan kerangka pemuatan saat data belum tiba.]]"),
    p("[[m:{gbr:beranda} dan {gbr:beranda-bawah} memperlihatkan Beranda saat terhubung ke ESP32 asli pada 18 November 2026 pukul 14.09 WIB. Aki tidak sedang diisi panel (ruang tertutup), sehingga arus aki negatif dan kartu Pengisian Aki menunjukkan \"Mengosongkan\". PZEM-004T membaca 230 V; dua lonjakan daya pada grafik pukul 14.02–14.03 berasal dari uji MANUAL beban.]]"),
    ...gambar("beranda", ...nyata("B1_beranda_atas.png", "[[m:Tampilan Beranda saat terhubung ke ESP32 asli: kartu SoC, arus aki, beban, alur energi, ringkasan hari ini, dan pengisian aki (18 November 2026)]]", pilih([G + "as_beranda.png", "[[m:Tampilan Beranda versi akhir dengan navigasi atas, saat alat tidak tersambung (17 November 2026)]] [[isi:tambahkan tangkapan saat alat online setelah uji ulang]]"], [G + "sim/as_beranda.png", "Tampilan Beranda saat menerima data langsung: aki penuh, SCC membatasi, dan pompa menyala sebagai beban AUTO pertama (kartu Panel Surya memakai sensor kedua yang hanya ada di simulator)"]), 15.5), 15.5),

    ...(fsx.existsSync(U + "B2_beranda_bawah.png") ? gambar("beranda-bawah", U + "B2_beranda_bawah.png", "[[m:Kartu Pengukuran Listrik (sisi DC INA226 dan sisi AC PZEM-004T) dan grafik daya aki & konsumsi realtime dari ESP32 asli (18 November 2026)]]", 15.5)
      : SIM && fsx.existsSync(G + "sim/as_beranda_bawah.png") ? gambar("beranda-bawah", G + "sim/as_beranda_bawah.png", "Kartu Pengukuran Listrik (sisi DC INA226 dan sisi AC PZEM-004T) dan grafik daya aki & konsumsi realtime " + LBL, 15.5) : []),
    judul(4, "4.3.5.5 Halaman Riwayat Data dan Rumah Studi Kasus"),
    p("Halaman Riwayat Data menampilkan data purwarupa untuk tanggal yang dipilih: grafik tegangan dan arus aki, diagram nyala tiap kanal, energi teralihkan per hari, dan log kejadian AUTO/MANUAL. Lama menyala tiap beban dihitung sampai detik dari log kejadian. Log kejadian dan data sensor dapat diunduh sebagai CSV untuk pengolahan di Excel. Grafik riwayat hanya memakai data ESP32 alat asli."),
    p("[[m:Data rumah studi kasus (PLTS 4,95 kWp, inverter 48 V) dipisah ke menu Rumah agar tidak tercampur dengan data purwarupa.]] Menu ini menampilkan identitas rumah, rata-rata beban dan aki per bulan dan per jam dari data DESS 12 bulan, serta kartu Cuaca Setahun yang membandingkan indeks langit data inverter dengan NASA POWER dan Open-Meteo (ERA5)."),
    ...gambar("riwayat", ...nyata("B4_riwayat_berisi.png", "[[m:Halaman Riwayat Data, rentang Hari ini (18 November 2026): grafik tegangan dan arus aki dari riwayat Firebase per menit, diagram nyala kanal, energi teralihkan, dan rincian per hari]]", [G + "as_riwayat.png", "Tampilan halaman Riwayat Data (17 November 2026). [[isi:ganti dengan tangkapan berisi data hari uji ulang]]"]), 15.5),

    judul(4, "4.3.5.6 Halaman Pengaturan dan Kendali Manual"),
    p("Kendali manual dijanjikan pada C-251 Subbab 8.5.1. Halaman **Kontrol Beban** menyediakan tiga tombol untuk setiap kanal (CH1 pompa, CH2 pemanas, CH3 LED): AUTO, MANUAL ON, dan MANUAL OFF. Saat tombol ditekan, _dashboard_ mengirim perintah ke topik cmd/ch1–ch3, menunggu status balasan dari ESP32, lalu mencatat kejadian MANUAL ON, MANUAL OFF, atau Kembali ke AUTO beserta uid pengirim di Realtime Database. Status yang ditampilkan adalah status relai aktual dari ESP32, bukan sekadar tombol yang terakhir ditekan."),
    p("[[m:C-251 menjanjikan pemutusan saat SoC rendah juga pada moda manual. Setelah diuji, aturan ini diubah pada 18 November 2026 menjadi dua lapis. Lapis pertama adalah proteksi tegangan rendah: bila tegangan aki ≤ 11,9 V (bacaan mentah dan terfilter sama-sama rendah) atau SoC < 50 % selama 6 detik, semua kanal AUTO dilepas dan penambahan beban otomatis dihentikan; kanal pulih bila tegangan ≥ 12,2 V dan SoC ≥ 55 % selama 60 detik. Kanal MANUAL tidak dikunci oleh lapis ini, karena pengguna sengaja menyalakannya dan lonjakan bacaan sesaat sempat mengunci kendali manual saat uji. Lapis kedua adalah batas putus keras: kanal MANUAL dimatikan bila tegangan ≤ 11,5 V selama 20 detik, di atas LVD inverter (±10,5 V) yang terlalu dalam untuk aki VRLA. Bacaan INA226 di luar 9–16,5 V dibuang agar glitch tidak memicu proteksi. Saat proteksi aktif, firmware mengirim penyebab (tegangan atau SoC) dan syarat pulihnya di pesan status, dan _dashboard_ menampilkannya pada banner merah.]]"),
    p("[[m:Halaman **Pengaturan** dirombak pada 5 November 2026 karena logika kendali sepenuhnya dipindah ke firmware.]] Isinya: urutan prioritas kanal (hanya ditampilkan, milik firmware), tarif listrik untuk perhitungan rupiah, status logika SoC empat langkah sesuai firmware, serta rumus dan perhitungan SoC. Parameter kendali yang dulu dapat diubah dari _dashboard_ (ambang, jendela waktu) dihapus agar tidak ada dua sumber kebenaran. [[m:Dashboard tidak lagi mengirim pesan ke topik config; perintah yang dikirim hanya cmd/ch1–ch3, cmd/soc, dan cmd/uji. Dengan demikian ambang proteksi (protV = 11,9 V) hanya ditentukan firmware.]]"),
    ...gambar("kontrol", ...nyata("B3_kontrol_online.png", "[[m:Halaman Kontrol Beban saat terhubung ke ESP32 asli: tiga kanal dalam mode AUTO, status relai dari balasan ESP32, lama menyala hari ini, dan waktu perubahan terakhir (18 November 2026)]]", pilih([G + "as_kontrol.png", "Tampilan halaman Kontrol Beban: tiga kanal dengan tombol AUTO, MANUAL ON, dan MANUAL OFF (alat sedang tidak tersambung, 17 November 2026)"], [G + "sim/as_kontrol.png", "Tampilan halaman Kontrol Beban saat alat tersambung: CH1 pompa menyala dalam mode AUTO"])), 15.5),
    ...gambar("pengaturan", ...nyata("B5_pengaturan_status.png", "[[m:Kartu Status Logika (SoC) di halaman Pengaturan saat terhubung ke ESP32 asli: langkah 3 aktif karena tegangan aki turun ke 11,69 V ketika beban MANUAL menyala (18 November 2026)]]", pilih([G + "as_pengaturan.png", "Tampilan halaman Pengaturan: prioritas kanal, tarif listrik, dan status logika SoC [[m:dengan ambang lepas bertahap 98 % dan 90 %]] (17 November 2026)"], [G + "sim/as_pengaturan.png", "Kartu Status Logika (SoC) di halaman Pengaturan saat langkah 1 aktif (aki penuh dan tegangan tertahan)"])), 15.5),

    judul(4, "4.3.5.7 Simulasi Beban untuk Demo Sidang"),
    p("[[m:Sidang dan pameran dilakukan di ruang tertutup tanpa sinar matahari, sehingga aki purwarupa tidak dapat mencapai status penuh dan mode otomatis tidak dapat diperlihatkan secara langsung. Halaman Simulasi Beban dibuat untuk keperluan ini dan tidak ada di C-251.]] Halaman ini memutar **satu hari data inverter rumah studi kasus yang terukur** (tiap 5 menit, 29 Agustus 2026), diskalakan 1 : 99 ke purwarupa 50 Wp, lalu menjalankan aturan simulasi: beban dinyalakan bertahap (pompa → pemanas → LED) saat aki penuh; begitu SoC < 98 % beban dilepas mulai LED lalu pemanas, dan pompa sebagai beban yang paling sering dipakai dipertahankan sampai SoC < 90 %. Bila diizinkan, relai purwarupa ikut digerakkan lewat MQTT sehingga penguji dapat melihat beban asli menyala dan mati sesuai simulasi. Grafik simulasi selalu diberi label \"simulasi\" dan tidak dipakai sebagai hasil uji pada Bab 5. [[m:Sejak 17 November 2026 aturan lepas ini juga dipakai firmware alat.]]"),
    ...(fsx.existsSync(U + "B7_simulasi_cara_kerja.png") ? gambar("simulasi-beban", U + "B7_simulasi_cara_kerja.png", "[[m:Halaman Simulasi Beban pada jam simulasi 14.30: relai nyata, grafik PV, beban rumah, dan load shifting skala purwarupa, SoC aki purwarupa, serta keputusan relai sesuai logika firmware]]", 15.5) : []),
    judul(4, "Alasan pompa sebagai prioritas 1"),
    p("[[m:Pada simulasi maupun firmware, beban dinyalakan berurutan pompa → pemanas → LED dan dilepas dengan urutan terbalik; kanal yang disisakan sampai SoC < 90 % adalah kanal prioritas 1.]] Urutan ini dapat diubah (disimpan di memori NVS ESP32), tetapi pompa ditetapkan sebagai prioritas 1 karena alasan berikut {ref:c251}, {ref:log}."),
    ...bernomor([
      "**Paling hemat aki saat surplus hilang.** Di rentang SoC 98 → 90 % beban mulai memakai isi aki, yaitu 8 % × 27 Ah ≈ 2,2 Ah. Dengan pompa saja jatah ini habis dalam ±2 jam, sedangkan bila pemanas ikut menyala hanya ±17 menit ({tbl:arus-pompa}). Energi pinjaman dipakai perlahan, sehingga bila awan lewat sebentar aki masih sempat penuh kembali tanpa beban dimatikan-dinyalakan.",
      "**Paling muat di surplus kecil.** Surplus pada purwarupa 50 Wp umumnya hanya puluhan watt. Pompa (label 25 W) paling mungkin tertutup surplus, sedangkan pemanas (terukur ±70 W saat uji) hampir selalu ikut menarik energi aki.",
      "**Hasilnya tersimpan dan produktif.** Air yang dipompa ke tandon atau untuk menyiram tetap bernilai setelah listriknya habis, sesuai saran narasumber agar surplus dialihkan ke beban produktif {ref:xbanner}.",
      "**Waktu kebutuhan bersamaan dengan surplus.** Penyiraman dilakukan pada siang hari dan tidak memerlukan operator, berbeda dengan setrika atau mesin cuci yang bergantung pada kehadiran penghuni (C-251 Subbab 1.5.7).",
      "**Melindungi relai dan motor.** Pompa adalah beban motor dengan arus asut besar; mempertahankannya tetap menyala lebih baik daripada menyalakan dan mematikannya berulang kali.",
    ]),
    p("[[m:Urutan berikutnya, pemanas sebelum LED, mengikuti beban rumah yang diwakilinya, bukan daya beban akuarium. LED 10 W mewakili pengisi daya kendaraan listrik, sedangkan pemanas mewakili pemanas air. Pemanas air selalu tersedia dan menyimpan surplus sebagai panas (probabilitas ketersediaan 1,00 pada Tabel 1.10 C-251), sedangkan kendaraan belum tentu sedang di rumah pada siang hari (0,70), sehingga pengisi daya kendaraan ditempatkan paling akhir dan dilepas paling dulu.]] [[cek:urutan dapat diubah lewat pesan config priority bila tim ingin mendahulukan beban terkecil pada purwarupa]]"),
    ...tabel("arus-pompa", "Arus aki terukur dan lama jatah SoC 98 → 90 % (aki 27 Ah)",
      ["Beban AUTO yang menyala", "Arus aki terukur", "Jatah 2,2 Ah habis dalam"],
      [["Pompa saja", "±1,1 A", "±2 jam"], ["Pompa + pemanas", "±7,6 A", "±17 menit"], ["[[m:Pompa + pemanas + LED]]", "[[m:±8,6 A (taksiran)]]", "[[m:±15 menit]]"]],
      [3.2, 2.2, 2.6], { kanan: [1, 2] }),
    p("Arus pada tabel berasal dari uji fungsi 4 November 2026 {ref:catatan-uji}. [[m:Baris ketiga adalah taksiran: arus pompa + pemanas ditambah arus LED 10 W di sisi DC (10 W ÷ 12 V ÷ efisiensi inverter ±0,85 ≈ 1,0 A). Kombinasi lain, seperti pompa + LED atau pemanas saja, tidak muncul pada mode AUTO karena firmware menyalakan beban bertingkat menurut prioritas (pompa → pemanas → LED) dan melepasnya dalam urutan terbalik, sehingga kanal prioritas lebih rendah tidak pernah menyala tanpa kanal di atasnya. Kombinasi seperti itu hanya terjadi bila pengguna menyalakan kanal secara MANUAL. Urutan prioritas disimpan di firmware; dashboard hanya menampilkannya.]] Kekurangannya perlu dinyatakan terbuka: di rentang 98–90 % pompa sebagian memakai isi aki, bukan murni surplus. Batas 90 % membatasi pinjaman itu paling banyak 10 % kapasitas aki (±32 Wh) per kejadian."),
    p("Kesulitannya terletak pada jam-jam saat aki rumah sudah penuh. Pada saat itu inverter memotong daya PV, sehingga daya yang terekam lebih kecil daripada yang sebenarnya dapat dihasilkan panel. Energi yang terbuang adalah selisih antara **potensi PV** dan PV terukur, padahal potensi tidak terukur. Potensi ditaksir dari profil langit cerah dan indeks awan berikut {ref:analisis-dess}."),
    judul(4, "Perhitungan indeks awan (ketebalan awan)"),
    p("Indeks awan yang dipakai adalah **indeks langit cerah** (_clear-sky index_), yaitu perbandingan daya PV terukur terhadap daya PV pada langit cerah di jam dan bulan yang sama {ref:engerer}. Perhitungannya bukan regresi linear maupun EMA, melainkan rasio terhadap selubung atas data inverter sendiri, dengan langkah berikut."),
    ...bernomor([
      "**Bersihkan data.** Data inverter 1 Agustus 2025–31 Agustus 2026 (±97 ribu sampel, ±5 menit) dikelompokkan per slot 15 menit. Sampel saat aki penuh (tegangan aki ≥ 52,3 V dan PV > 0) dibuang dari perhitungan langit cerah karena dayanya sedang dipotong inverter.",
      "**Profil langit cerah per bulan.** Untuk setiap bulan b dan slot s, daya langit cerah P_cerah(b, s) adalah **persentil ke-90** daya PV semua hari pada slot itu (minimal 10 hari). Persentil 90 dipakai, bukan nilai maksimum, agar lonjakan sesaat dan derau sensor tidak ikut menjadi acuan; dihitung per bulan karena tinggi matahari berubah sepanjang tahun.",
      "**Indeks per slot.** k(t) = P_PV(t) ÷ P_cerah(b, s), dibatasi 0–1,5 dan hanya dihitung saat siang (P_cerah ≥ 20 W/kWp) dan aki tidak penuh. Nilai k ≈ 1 berarti cerah, k < 0,5 berarti berawan tebal. Hasilnya dirata-rata per slot 15 menit per hari.",
      "**Slot saat aki penuh.** Pada slot yang dipotong inverter, k diisi dengan **interpolasi linear** dari slot tak terpotong sebelum dan sesudahnya. Potensi PV = P_cerah(b, s) × k.",
      "**Indeks harian.** k_hari = Σ P_PV·Δt ÷ Σ P_cerah·Δt (hanya sampel tak terpotong). Kategori: cerah k_hari ≥ 0,8; berawan 0,5–0,8; mendung < 0,5.",
    ]),
    persamaan("indeks-awan", "k(t) = P_PV(t) ÷ P_cerah(b, s);   P_potensi(t) = P_cerah(b, s) × k_isi(t)"),
    p("Dari 299 hari data lengkap diperoleh 78 hari cerah, 172 hari berawan, dan 49 hari mendung. Pola musimnya masuk akal: rata-rata k bulan Juni–Agustus 0,79–0,83 (kemarau), sedangkan November–Februari 0,57–0,62 (musim hujan). {gbr:indeks-contoh} memperlihatkan hasilnya pada hari yang dipakai Simulasi Beban: garis putus-putus mengikuti PV terukur saat aki belum penuh, lalu menunjukkan PV yang terpotong setelah aki penuh pukul ±13.15."),
    ...gambar("indeks-contoh", G + "as_indeks_awan_contoh.png", "Potensi PV hasil profil langit cerah × indeks awan dibandingkan PV terukur inverter rumah, 29 Agustus 2026 (data rumah, bukan uji alat)", 15),
    p("Indeks ini divalidasi terhadap data satelit yang independen dari inverter. Regresi linear dan korelasi Pearson **hanya dipakai untuk validasi**, bukan untuk menghitung k. Terhadap rasio langit cerah NASA POWER (CERES) {ref:nasa-power}, korelasinya r = 0,82 dengan garis k = 0,04 + 0,85·x pada 267 hari ({gbr:indeks-validasi}); terhadap tutupan awan siang ERA5 dari Open-Meteo {ref:open-meteo}, korelasinya r = −0,61 (semakin banyak awan, semakin kecil k). Kedua hasil menunjukkan k benar-benar mengikuti kondisi awan, sehingga potensi PV yang dipakai simulasi dapat dipertanggungjawabkan."),
    ...gambar("indeks-validasi", G + "as_indeks_awan_validasi.png", "Validasi indeks langit harian terhadap rasio langit cerah satelit NASA POWER (299 hari lengkap, 267 hari dengan data satelit)", 11),
    judul(4, "4.3.5.8 Deployment di Vercel"),
    p("Proyek Vercel lsh-a02 diimpor dari repositori GitHub cabang main dengan preset Vite (perintah build npm run build, keluaran dist). Lima variabel VITE_FB_* diisi di pengaturan Environment Variables, dan domain lsh-a02.vercel.app ditambahkan ke daftar _authorized domains_ Firebase Authentication agar login diizinkan. Setiap _push_ ke main membangun versi baru; bila _build_ gagal, situs tetap memakai versi terakhir yang berhasil. Berkas robots.txt melarang mesin pencari mengindeks situs. Seluruh layanan memakai paket gratis, sesuai rencana C-251 Subbab 9.2 (broker dan _hosting_ Rp0)."),

    judul(2, "4.4 Rancangan Anggaran Biaya (RAB)"),
    p("[[m:Template C-501 tidak memuat bab RAB; subbab ini ditambahkan mengikuti laporan referensi (ZEPHIRUS 4.4) dan sekaligus menjadi bukti spesifikasi biaya ≤ Rp3.000.000 (spesifikasi no. 10 C-251).]] Plafon anggaran tetap Rp3.000.000."),
    judul(3, "4.4.1 Rencana Estimasi RAB"),
    p("Berikut adalah RAB yang sebelumnya telah dibuat pada dokumen C-251 (Tabel 9.1 C-251). Baris berwarna merah adalah komponen yang pada akhirnya diganti atau tidak dibeli."),
    ...tabel("rab-rencana", "Rencana estimasi RAB pada C-251",
      ["No", "Barang", "Jumlah", "Harga Satuan", "Total Harga"], barisRencanaZ, [0.6, 4.4, 1.1, 1.5, 1.6],
      { kanan: [3, 4], barisTebal: (b) => /^\*\*(TOTAL)/.test(b[1]) }),
    judul(3, "4.4.2 Realisasi RAB"),
    p("[[m:Realisasi RAB disusun sesuai lampiran pengajuan _reimbursement_ dan dipisah menurut sumber dana: dana DTETI FT UGM ({tbl:rab-realisasi}) dan dana lainnya dari anggota kelompok ({tbl:rab-lain}). Setiap tabel dikelompokkan menurut bagian sistem.]]"),
    ...tabel("rab-realisasi", "[[m:Rincian anggaran sumber dana DTETI FT UGM]]",
      ["Komponen", "Qty", "Satuan (Rp)", "Total (Rp)"], barisRab(rabDteti, totDteti),
      [5.0, 0.9, 1.5, 1.6], { kanan: [2, 3], barisTebal: (b) => /^\*\*/.test(b[0]) || /Total/.test(b[2]) }),
    ...tabel("rab-lain", "[[m:Rincian anggaran sumber dana lainnya]]",
      ["Komponen", "Qty", "Satuan (Rp)", "Total (Rp)"], barisRab(rabLain, totLain),
      [5.0, 0.9, 1.5, 1.6], { kanan: [2, 3], barisTebal: (b) => /^\*\*/.test(b[0]) || /Total/.test(b[2]) }),
    p(`Total realisasi **Rp${rp(totDteti + totLain)}** terdiri atas dana DTETI FT UGM Rp${rp(totDteti)} (diajukan sebagai _reimbursement_) dan dana lainnya Rp${rp(totLain)}, [[m:atau Rp${rp(totDteti + totLain - 2686000)} (11,5 %) di atas rencana C-251, tetapi masih Rp${rp(3000000 - totDteti - totLain)} di bawah plafon Rp3.000.000]]. Aki ketiga adalah milik anggota yang dipinjamkan, sedangkan broker EMQX Cloud, Firebase, dan Vercel dipakai pada paket gratis, sehingga ketiganya tidak menambah biaya. Perbandingan per kelompok ditunjukkan pada {gbr:rab}.`),
    ...gambar("rab", G + "as_rab.png", "[[m:Rencana C-251 dan realisasi C-501 per kelompok biaya]]", 15),
    p("Selisih terbesar dan alasannya dirangkum pada {tbl:rab-selisih}."),
    ...tabel("rab-selisih", "[[m:Penyebab selisih rencana dan realisasi]]",
      ["Pos", "Rencana", "Realisasi", "Alasan"],
      [["Aki", "7 Ah: 175.000", "2 × 9 Ah: 308.515 (+1 aki pribadi)", "[[m:Aki 7 Ah diganti aki 9 Ah agar beban dapat menyala lebih lama sebelum batas DoD 50 % (Subbab 5.2.2, Ivan)]]"],
       ["Inverter", "500 W: 220.000", "300 W: 451.850", "[[m:Harga pasar inverter yang tersedia lebih tinggi daripada estimasi]] [[cek:alasan pemilihan VOZ 300 W]]"],
       ["SCC", "MPPT 20 A: 120.000", "PWM 30 A: 80.500", "[[m:SCC PWM; justru menjadi mekanisme kurtailmen yang dideteksi alat (log C1)]]"],
       ["Sensor & PCB", "–", "INA226 28.326; PZEM-015 193.000; PCB 182.000", "[[m:Keputusan kendali pindah ke sisi DC (INA226); PZEM-015 sebagai meter tampilan; PCB buatan sendiri]]"],
       ["Box & dudukan", "ABS: 100.000", "Box besi 169.340; las dudukan 300.000", "[[m:Panel 50 Wp dipasang di atas rangka las bersama box]]"],
       ["Pengaman", "MCB DC & AC: 125.000; adaptor 50.000", "Sekring 5.000; charger aki 59.999", "[[m:Tanpa MCB, hanya fuse (log E9); catu 5 V dari aki lewat regulator di PCB (log E10)]]"],
       ["Beban & expo", "Lampu pijar, pemanas 400 W, halogen 180.000", "Pemanas akuarium 25 W, LED 10 W; banner 140.000", "[[m:Beban akuarium; halogen tidak dipakai (log E8)]]"],
       ["Internet", "Kuota 150.000", "–", "[[m:Memakai hotspot pribadi; tidak diajukan]] [[cek:konfirmasi ke tim]]"]],
      [1.3, 1.9, 2.2, 3.2]),
  ];
};
