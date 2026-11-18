// BAB 1: 1.5 Usulan Solusi Potensial dan Analisis Alternatif (Aisya)
const fs = require("fs");
module.exports = function (h) {
  const E = JSON.parse(fs.readFileSync(__dirname + "/ekonomi.json", "utf8"));
  const rp = (x) => "Rp" + Math.round(x).toLocaleString("id-ID");
  const th = (x) => x.toFixed(1).replace(".", ",");
  const G = __dirname + "/gambar/";
  const { p, judul, tabel, persamaan, gambar, keterangan, butir, bernomor } = h;
  const npv = E.S5_npv;
  const JL = E.juli;
  const EK = Math.round(E.e_kurtail);
  const k1 = (x) => x.toFixed(1).replace(".", ",");
  const J = E.S5_juli.pdf, J2 = E.S5_juli.interp;
  const NB = { "01": "Januari", "02": "Februari", "03": "Maret", "04": "April", "05": "Mei", "06": "Juni", "07": "Juli", "08": "Agustus", "09": "September", "10": "Oktober", "11": "November", "12": "Desember" };
  const pr = (x) => (x * 100).toFixed(0) + " %";
  return [
    judul(1, "BAB 1 PENGANTAR"),
    ...keterangan("BAGIAN ANGGOTA LAIN", ["1.1–1.4 ditulis Zhafran, Ivan, dan Heikmal; 1.5.6–1.5.7 ditulis Heikmal. Draf ini hanya memuat 1.5–1.5.5 (Aisya). Angka kurtailmen mengikuti Subbab 1.1.2 (Zhafran)."]),
    judul(2, "1.5 Usulan Solusi Potensial dan Analisis Alternatif"),
    p(`Kriteria IABEE 2 menuntut alternatif solusi disebutkan dan dievaluasi menurut parameter ukur yang sama dengan yang dipakai untuk mendefinisikan masalah. Enam alternatif dievaluasi, sama seperti pada dokumen C-251 {ref:c251}. Yang berubah adalah basis pembandingnya. C-251 memakai [[m:7,8 kWh/hari selama 120 hari, yaitu 936 kWh/tahun senilai Rp1.352.239/tahun]], hasil ekstrapolasi data logger 10 hari Juli 2026. [[m:C-501 memakai data DESS satu bulan penuh, Juli 2026, yaitu bulan dengan kurtailmen terbesar dalam data 13 bulan: aki penuh pada ${JL.hari} hari dan energi PV yang terbuang ±${k1(JL.e)} kWh menurut Metode B (profil hari referensi 8 Juli 2026), sama dengan Subbab 1.1.2; Metode A memberi ${k1(JL.a)} kWh. Angka ini setara ${(100 * JL.e / (JL.produksi + JL.e)).toFixed(1).replace(".", ",")} % dari potensi PV bulan itu. Angka bulanan ini diproyeksikan ke satu tahun dengan menganggap pola Juli berulang setiap bulan.]] {ref:log}. Dengan tarif R-1/TR 1.300 VA sebesar Rp1.444,70/kWh {ref:tarif-pln}, nilai masalah tersebut adalah`),
    persamaan("nilai-kurtail", `[[m:E_kurtail = ${k1(JL.e)} kWh × 12 = ${EK} kWh/tahun;  E_kurtail × tarif = ${EK} × 1.444,70 = ${rp(E.nilai_kurtail)}/tahun]]`),
    p(`[[m:Angka ini ±${(936 / E.e_kurtail).toFixed(1).replace(".", ",")} kali lebih kecil daripada nilai di C-251. Proyeksi Juli × 12 adalah batas atas, karena bulan lain jauh lebih jarang mencapai aki penuh: data 12 bulan aktual (September 2025–Agustus 2026) memberi ±${E.e_aktual} kWh/tahun. Seluruh alternatif pada subbab ini dihitung dengan basis Juli × 12, dan angka 12 bulan dipakai sebagai pembanding pada analisis sensitivitas Subbab 1.5.5.]] [[cek:Zhafran (1.1.2) menyebut ±434 kWh/tahun (× 12) hanya sebagai proyeksi kasar yang perlu disepakati; konfirmasi ke Zhafran dan Heikmal (Bab 6) bahwa 1.5 memakai Juli × 12]]`),

    judul(3, "1.5.1 Perbandingan Investasi Awal, Biaya Operasional, dan Umur Pakai"),
    p("{tbl:alternatif} merangkum hasil perbandingan. Kolom energi diselamatkan adalah energi yang benar-benar dapat dimanfaatkan per tahun, dibatasi oleh jumlah kurtailmen yang tersedia; tidak ada alternatif yang dapat menyelamatkan energi melebihi energi yang memang terbuang."),
    ...tabel("alternatif", `[[m:Perbandingan ekonomi enam alternatif solusi (basis Juli 2026 × 12 = ${EK} kWh/tahun)]]`,
      ["Alternatif", "Investasi awal", "Biaya oper./th", "Umur pakai", "Energi diselamatkan/th", "Payback"],
      [
        ["S0 Status quo", "Rp0", "Rp0", "–", "0 kWh", "–"],
        ["S1 Tambah baterai 4,8 kWh", "Rp12.000.000", "Rp0", "10 th (kalender)", `[[m:≤ ${EK} kWh]]`, `[[m:${th(E.S1.payback)} th]]`],
        ["S2 Kurangi 3 modul PV", "−Rp1.050.000", "Rp0", "–", `[[m:−${Math.round(-E.S2.e).toLocaleString("id-ID")} kWh (rugi netto)]]`, "negatif"],
        ["S3 Ekspor ke jaringan", "Rp3–6 juta", "Rp0", "20 th", "0 kWh (Rp0)", "tak berlaku"],
        ["S4 Timer statis", "Rp225.000", "Rp182.500", "3 th", `[[m:≤ ${EK} kWh]]`, "[[m:tidak kembali]]"],
        ["S5 Load shifting IoT (JDSS EMS)", "Rp1.050.000", rp(E.S5.op), "5–8 th", `[[m:${k1(E.S5.serap)} kWh terserap (simulasi)]]`, `[[m:${th(E.S5.payback)} th]]`],
        ["S6 Diverter komersial", "Rp7.500.000", "Rp20.000", "10 th", `[[m:≤ ${EK} kWh]]`, `[[m:${th(E.S6.payback)} th]]`],
      ], [2.6, 1.7, 1.3, 1.2, 2.0, 1.1], { kanan: [1, 2] }),
    p("[[m:Berbeda dengan C-251, tidak ada lagi alternatif yang modalnya kembali sebelum umur pakainya habis bila manfaat diukur hanya dari tagihan listrik rumah.]] Penyebabnya bukan perubahan harga perangkat, melainkan masalah yang ternyata jauh lebih kecil: aki rumah studi kasus hanya penuh pada 44 dari 299 hari data lengkap, karena produksi PV harian (21,3 kWh) hampir sama dengan konsumsi (21,6 kWh) {ref:log}. Konsekuensi temuan ini terhadap arah solusi dibahas pada akhir Subbab 1.5.5."),

    judul(3, "1.5.2 Turunan Perhitungan Tiap Alternatif"),
    judul(4, "S1 – Ekspansi kapasitas baterai"),
    p("Penambahan satu modul 48 V 100 Ah (4,8 kWh) seharga Rp12.000.000 menurut keterangan pemilik sistem. Modul tambahan hanya terisi pada saat kurtailmen, sehingga energi yang dapat disimpannya paling banyak sama dengan seluruh energi terkurtailmen:"),
    persamaan("s1-hemat", `[[m:Penghematan ≤ ${EK} × 1.444,70 = ${rp(E.S1.manfaat)}/tahun]]`),
    persamaan("s1-payback", `[[m:Payback ≥ 12.000.000 ÷ ${E.S1.manfaat.toLocaleString("id-ID")} = ${th(E.S1.payback)} tahun]]`),
    p("Umur kalender baterai LiFePO4 sekitar 10 tahun, sehingga modul habis umur jauh sebelum modalnya kembali. [[m:Asumsi optimistis C-251 (4,8 kWh × 365 hari) tidak relevan karena bahkan pada bulan puncak aki hanya penuh 13 dari 31 hari, dengan rata-rata ±2,5 kWh per hari penuh.]]"),
    judul(4, "S2 – Mengurangi jumlah modul surya"),
    p("Melepas 3 dari 9 modul menghilangkan sepertiga produksi sepanjang hari, bukan hanya pada jam surplus:"),
    persamaan("s2-hilang", `[[m:Produksi hilang = 7.775 × 3/9 = ${Math.round(E.S2.hilang).toLocaleString("id-ID")} kWh/tahun]]`),
    persamaan("s2-rasio", `[[m:(${Math.round(E.S2.hilang).toLocaleString("id-ID")} − ${EK}) ÷ ${EK} = ${th(E.S2.rasio)} kali nilai masalah]]`),
    p("[[m:Kerugian bersihnya ±Rp3,65 juta/tahun.]] Karena produksi dan konsumsi rumah hampir seimbang, setiap kWh produksi yang hilang langsung digantikan impor PLN. Alternatif ini menyelesaikan gejala dengan merusak aset dan menurunkan ketahanan sistem pada hari mendung."),
    judul(4, "S3 – Ekspor kelebihan energi ke jaringan"),
    p("Gugur secara regulasi. Peraturan Menteri ESDM Nomor 2 Tahun 2024 {ref:permen2-2024} menetapkan bahwa kelebihan energi listrik dari PLTS Atap yang masuk ke jaringan pemegang IUPTLU tidak diperhitungkan dalam penentuan jumlah tagihan pelanggan (Pasal 13). Nilai ekonomi ekspor adalah Rp0, sementara biaya konversi ke konfigurasi _on-grid_ dan perizinannya tetap harus dikeluarkan."),
    judul(4, "S4 – Timer statis atau mekanik"),
    p("Tiga timer mekanik seharga Rp75.000 per unit. Timer buta terhadap cuaca dan kondisi aki: pada hari berawan beban tetap menyala dan mengambil energi dari baterai. Dengan biaya siklus baterai yang sama dengan C-251,"),
    persamaan("s4-siklus", "c_siklus = 12.000.000 ÷ (6.000 × 4,8) = Rp416,67 per kWh throughput"),
    p("dan asumsi 146 hari berawan dengan 3 kWh/hari ditarik dari baterai, biaya degradasinya Rp182.500/tahun. [[m:Manfaat brutonya paling banyak Rp89.571/tahun, sehingga manfaat bersihnya negatif (−Rp92.929/tahun).]]"),
    judul(4, "S5 – Pengalihan beban otomatis berbasis IoT (JDSS EMS)"),
    p("Biaya operasional adalah konsumsi daya modul kendali sendiri:"),
    persamaan("s5-parasit", `E_parasit = 2,5 W × 24 × 365 ÷ 1.000 = 21,9 kWh/tahun → ${rp(E.S5.op)}/tahun`),
    p(`[[m:Energi yang dipulihkan diambil dari simulasi _replay_ logika firmware pada data DESS 12 bulan (Subbab 1.5.4): tiga beban menyerap ${k1(E.S5.serap)} kWh/tahun surplus]] {ref:log}. Angka ini estimasi untuk rumah studi kasus, bukan hasil pengukuran purwarupa. Manfaat bersihnya:`),
    persamaan("s5-manfaat", `[[m:${k1(E.S5.serap)} × 1.444,70 − ${E.S5.op.toLocaleString("id-ID")} = ${rp(E.S5.bersih)}/tahun]]`),
    persamaan("s5-payback", `[[m:Payback = 1.050.000 ÷ ${E.S5.bersih.toLocaleString("id-ID")} = ${th(E.S5.payback)} tahun]]`),
    p("[[m:Angka ini menggantikan payback 0,90 tahun (10,8 bulan) pada C-251.]] Biaya modul Rp1.050.000 mengikuti Tabel 1.8 C-251 (ESP32, relai, PZEM-004T, kontaktor, MCB, _enclosure_). [[m:Angka ini dicek ulang dengan harga November 2026. ESP32 (Rp80.000), modul relai (Rp25.000), dan PZEM-004T (Rp140.000) memakai harga realisasi purwarupa (Subbab 4.4.2). Rumah 48 V membutuhkan sensor DC yang tahan tegangan bus 52,5 V, karena INA226 hanya sampai 36 V; PZEM-017 (0–300 V) dengan shunt dijual ±Rp290.000 {ref:harga-pzem017}. Kontaktor 25 A koil 220 V ±Rp387.000 {ref:harga-kontaktor}. Untuk satu kanal kontaktor, komponen inti berjumlah ±Rp922.000, sehingga Rp1.050.000 masih mencukupi bila MCB dan _enclosure_ ±Rp130.000; setiap kanal kontaktor tambahan menambah ±Rp387.000.]]"),
    judul(4, "S6 – Diverter PV komersial"),
    p(`Perangkat _PV power diverter_ impor seharga ±Rp7,5 juta hanya melayani satu beban resistif. Walaupun diverter dapat mengatur daya secara kontinu sehingga mampu menyerap seluruh kurtailmen, [[m:manfaat bersihnya hanya ${rp(E.S6.bersih)}/tahun sehingga payback-nya ${th(E.S6.payback)} tahun]]. Perangkat bersifat tertutup sehingga tidak dapat dipakai untuk beban jamak maupun diintegrasikan dengan pemantauan kustom.`),
    ...gambar("payback", G + "as_alternatif_payback.png", `[[m:Waktu pengembalian modal alternatif S1, S4, S5, dan S6 terhadap umur pakainya (basis Juli 2026 × 12 = ${EK} kWh/tahun)]]`, 14.5),

    judul(3, "1.5.3 Matriks Kelebihan dan Kekurangan per Parameter Ukur"),
    p("{tbl:matriks} menilai keenam alternatif pada empat parameter ukur yang sama dengan C-251. [[m:Kolom ekonomi diperbarui; kolom efektivitas teknis kini memakai hasil simulasi _replay_ alih-alih estimasi kapasitas serap.]]"),
    ...tabel("matriks", "Matriks alternatif solusi menurut parameter ukur (penilaian kualitatif)",
      ["Alternatif", "Efektivitas teknis", "Ekonomi", "Sosial / kepraktisan", "Keselamatan"],
      [
        ["S1 Baterai", "Baik: dapat menyimpan seluruh kurtailmen", "[[m:Buruk/mahal: modal tidak kembali dalam umur pakai]]", "Baik: tanpa perubahan perilaku", "Baik: tanpa sirkuit AC baru"],
        ["S2 Kurangi PV", "Sedang: puncak turun, produksi ikut turun", "[[m:Buruk: kerugian jauh lebih besar daripada masalah]]", "Sedang", "Baik"],
        ["S3 Ekspor", "Baik bila legal", "Buruk: tidak diperhitungkan dalam tagihan", "Baik", "Sedang: perlu izin dan proteksi _anti-islanding_"],
        ["S4 Timer", "Buruk: buta cuaca dan kondisi aki", "[[m:Buruk: biaya pemburukan aki lebih besar daripada manfaat]]", "Buruk: perlu setel ulang manual", "Sedang: tanpa proteksi"],
        ["S5 IoT", "[[m:Baik: hampir seluruh surplus terserap (simulasi)]]", "[[m:Sedang: murah, tetapi dari sisi tarif belum kembali modal pada kurtailmen kecil]]", "Baik: ada kendali manual dan pemantauan", "[[m:Baik: proteksi tegangan rendah semua kanal; fuse; PUIL 2011]]"],
        ["S6 Diverter", "Sedang: satu beban saja", "[[m:Buruk/mahal]]", "Baik: _plug and play_", "Baik: bersertifikat"],
        ["**Kesimpulan**", "", "", "", "**S5 paling dipilih**"],
      ], [1.4, 2.4, 2.2, 2.1, 2.0]),
    p("S5 tetap menjadi alternatif terbaik secara teknis dan merupakan satu-satunya yang dapat dikembangkan untuk beban jamak serta dipantau dari jarak jauh. [[m:Namun keunggulannya tidak lagi bersandar pada penghematan tagihan; alasannya dirinci pada Subbab 1.5.5.]]"),

    judul(3, "1.5.4 Beban Fleksibel dan Energi yang Dapat Diserap"),
    p("Arah penyelesaian dikonfirmasi melalui wawancara dengan narasumber ahli, [[m:yaitu Narasumber 2, praktisi PLTS industri (wawancara Oktober 2026)]] {ref:xbanner}. [[m:Identitas narasumber tidak dicantumkan sesuai keputusan tim 14 November 2026.]] Menurut narasumber, ketika kapasitas sistem sudah terlanjur ditetapkan, membongkar pemasangan bukan jalan keluar yang masuk akal secara ekonomi. Energi yang terbuang sebaiknya dialihkan ke perangkat produktif, yaitu perangkat yang mengubah listrik menjadi simpanan bentuk lain yang tetap bernilai: panas, air terangkat, dingin, atau muatan baterai kendaraan."),
    p("C-251 menghitung energi yang dapat dipulihkan sebagai nilai terkecil antara surplus dan kapasitas serap beban, yaitu min(7,76 ; 6,93) = 6,93 kWh/hari. Kapasitas serap beban rumah (6,93 kWh/hari, Tabel 1.10 C-251) tidak berubah. [[m:Yang berubah adalah surplusnya: pada Juli 2026 energi terbuang ±32,4 kWh tersebar di 13 hari aki penuh, sehingga rata-rata kurtailmen pada hari kejadian hanya ±2,5 kWh dan pembatasnya kini surplus, bukan kapasitas beban.]]"),
    persamaan("pulih", "[[m:E_pulih,hari = min(E_kurtail ; Σ p_i·E_i) = min(±2,5 ; 6,93) = ±2,5 kWh pada hari kurtailmen]]"),
    p("[[m:Karena surplus muncul dan hilang dalam hitungan menit, estimasi harian di atas tidak cukup. Tim menjalankan simulasi _replay_ data aktual: logika firmware JDSS EMS versi 14 November 2026 (semua beban lepas di SoC < 98 %) dijalankan pada data DESS 12 bulan dengan tiga beban asumsi C-251]] {ref:simulasi}. [[m:Hasilnya, 97,7 % surplus terserap (60,6 dari 62 kWh pada data 12 bulan); bila hanya pompa yang tersedia, serapannya ±25 %. Rasio 97,7 % ini dipakai untuk basis Juli × 12.]] {ref:log}. Angka ini estimasi skala rumah dari data inverter, bukan hasil uji purwarupa; penetapan ambang dibahas pada Subbab 4.3.3.2 (Zhafran). [[cek:firmware 17 Nov 2026 menyisakan pompa sampai SoC < 90 %; simulasi replay perlu dijalankan ulang dengan aturan ini bila angkanya mau diperbarui]]"),
    p("Pada purwarupa, beban fleksibel diwakili tiga beban akuarium dengan urutan prioritas [[m:pompa (CH1) → pemanas (CH2) → LED 10 W yang mewakili pengisi daya kendaraan listrik (CH3)]], dapat diubah dari _dashboard_. [[m:Urutan ini kebalikan dari C-251 (EV → pemanas → pompa): beban terkecil dan produktif didahulukan supaya muat di surplus kecil; alasan lengkapnya pada Subbab 4.3.5.7.]] [[cek:daya terukur pemanas (tercatat ±70–76 W DC, label 25 W)]]"),
    judul(4, "Koreksi indikator self-consumption ratio"),
    p(`C-251 menargetkan kenaikan SCR dari 58,1 % menjadi 95,5 % pada hari kurtailmen dan dari 86,2 % menjadi 98,5 % per tahun. [[m:Pada bulan puncak Juli 2026, kurtailmen ±${(100 * JL.e / (JL.produksi + JL.e)).toFixed(1).replace(".", ",")} % dari potensi PV, sehingga SCR naik dari ${(100 * JL.scr_awal).toFixed(1).replace(".", ",")} % menjadi ±${(100 * JL.scr_akhir).toFixed(1).replace(".", ",")} % dengan sistem]]:`),
    persamaan("scr", `[[m:SCR_sebelum = ${k1(JL.produksi)} ÷ (${k1(JL.produksi)} + ${k1(JL.e)}) = ${(100 * JL.scr_awal).toFixed(1).replace(".", ",")} %;  SCR_sesudah = (${k1(JL.produksi)} + 0,977 × ${k1(JL.e)}) ÷ ${k1(JL.produksi + JL.e)} = ${(100 * JL.scr_akhir).toFixed(1).replace(".", ",")} %]]`),
    p("[[m:Kenaikan ±4,6 poin persen ini hanya terjadi pada bulan puncak dan tidak dapat diukur purwarupa 50 Wp di ruang uji. Karena itu uji before-after C-501 dilakukan dengan memasang JDSS EMS langsung pada beban rumah studi kasus dan membandingkan hari tanpa dan dengan JDSS EMS (Subbab 5.1.11).]]"),

    judul(3, "1.5.5 Rincian Perhitungan Waktu Pengembalian Modal"),
    p("[[m:Sesuai pembagian penulisan, subbab ini diringkas karena payback dengan angka baru tidak lagi menonjol.]] Langkah perhitungannya tetap dibuka agar setiap rupiah dapat ditelusuri dan agar terlihat pada kondisi apa S5 menjadi layak."),
    judul(4, "Langkah 1 – Komponen arus kas"),
    ...tabel("aruskas", "Komponen arus kas modul kendali load shifting (S5)",
      ["Kode", "Komponen", "Nilai", "Sumber"],
      [["C₀", "Investasi awal (CAPEX)", "Rp1.050.000", "Tabel 1.8 C-251, dicek harga November 2026 (S5, Subbab 1.5.2)"],
       ["E_s", "Surplus terserap per tahun", `[[m:${k1(E.S5.serap)} kWh]]`, "[[m:Simulasi replay, ambang 98 %]]"],
       ["B", "Manfaat bruto tahunan", `[[m:${rp(E.S5.bruto)}]]`, "E_s × Rp1.444,70"],
       ["O", "Biaya operasional tahunan", rp(E.S5.op), "Daya parasit 2,5 W"],
       ["A", "Manfaat bersih tahunan", `[[m:${rp(E.S5.bersih)}]]`, "B − O"]],
      [0.8, 3.0, 1.8, 3.0], { kanan: [2] }),
    judul(4, "Langkah 2 – Payback sederhana dan terdiskonto"),
    persamaan("payback-sederhana", `[[m:T = C₀ ÷ A = 1.050.000 ÷ ${E.S5.bersih.toLocaleString("id-ID")} = ${th(E.S5.payback)} tahun]]`),
    p("Dengan asumsi yang sama dengan C-251, yaitu tingkat diskonto r = 6 %/tahun, eskalasi tarif g = 3 %/tahun, dan degradasi modul d = 0,5 %/tahun, arus kas tahun ke-t adalah C_t = A·(1+g)^t·(1−d)^t. Hasil selama umur modul 8 tahun ditampilkan pada {tbl:npv}."),
    ...tabel("npv", "[[m:Arus kas terdiskonto S5 selama umur pakai modul kendali]]",
      ["Tahun", "Arus kas C_t (Rp)", "Faktor diskonto", "Nilai kini (Rp)", "Kumulatif (Rp)"],
      [["0", "−1.050.000", "1,0000", "−1.050.000", "−1.050.000"],
       ...npv.rows.map((r) => [String(r[0]), r[1].toLocaleString("id-ID"), r[2].toFixed(4).replace(".", ","), r[3].toLocaleString("id-ID"), r[4].toLocaleString("id-ID").replace("-", "−")])],
      [1, 2, 1.6, 2, 2], { kanan: [1, 2, 3, 4] }),
    p(`[[m:Dengan basis Juli × 12, kumulatif nilai kini menjadi positif pada tahun ke-${npv.rows.find((r) => r[4] > 0)[0]}: NPV₈ = ${rp(npv.npv)}, IRR ${(100 * npv.irr).toFixed(1).replace(".", ",")} %, dan rasio B/C = (NPV + C₀) ÷ C₀ = ${npv.bc.toFixed(2).replace(".", ",")}. S5 layak secara ekonomi pada pola kurtailmen seperti Juli; pada data 12 bulan aktual (${E.e_aktual} kWh/tahun) payback menjadi ${th(E.S5_sens["62"].payback)} tahun dan NPV negatif (lihat Langkah 3). Hasil ini menggantikan NPV Rp7,01 juta, IRR 116,4 %, dan B/C 7,68 pada C-251.]]`),
    judul(4, "Langkah 3 – Analisis sensitivitas"),
    p("{tbl:sensitivitas} dan {gbr:sensitivitas} menunjukkan pengaruh angka kurtailmen terhadap payback. Rasio serapan (97,7 %) diambil dari simulasi ambang 98 %. [[m:Payback hanya di bawah umur modul (8 tahun) bila kurtailmen tahunan ≥ ±115 kWh, sehingga kelayakan S5 bergantung pada seberapa sering pola seperti Juli terjadi.]]"),
    ...tabel("sensitivitas", "[[m:Sensitivitas payback S5 terhadap angka kurtailmen]]",
      ["Skenario", "Kurtailmen (kWh/th)", "Surplus terserap (kWh/th)", "Manfaat bersih (Rp/th)", "Payback"],
      [["62", "Data 12 bulan aktual (Sep 2025–Agu 2026)"], ["180", "Batas atas metode selubung 12 bulan"], ["A", "Juli 2026 × 12, Metode A (pembanding)"],
       ["B", "**Juli 2026 × 12, Metode B (dasar)**"]].map(([k, nama]) => {
        const v = E.S5_sens[k];
        const e = v.serap / 0.9774;
        return [`[[m:${nama}]]`, String(Math.round(e)), v.serap.toFixed(1).replace(".", ","), v.bersih.toLocaleString("id-ID"), th(v.payback) + " th"];
      }),
      [2.6, 1.5, 1.8, 1.8, 1.2], { kanan: [1, 2, 3, 4] }),
    ...gambar("sensitivitas", G + "as_sensitivitas_s5.png", "[[m:Payback S5 sebagai fungsi energi terkurtailmen rumah studi kasus]]", 13),
    p(`[[m:Batas kritisnya dapat dihitung balik. Agar modal kembali dalam umur modul (8 tahun), manfaat bersih minimum adalah 1.050.000 ÷ 8 = Rp131.250/tahun, setara kurtailmen ±${E.S5_kritis["8"]} kWh/tahun. Agar memenuhi kriteria ekonomi C-251 (payback ≤ 2 tahun), kurtailmen harus ±${E.S5_kritis["2"]} kWh/tahun, ${E.S5_kritis["2"] <= E.e_kurtail ? "di bawah" : "di atas"} basis Juli × 12 (${EK} kWh/tahun), sehingga basis ini ${E.S5_kritis["2"] <= E.e_kurtail ? "memenuhi" : "belum memenuhi"} kriteria C-251, tetapi data 12 bulan aktual tidak.]]`),
    judul(4, "[[m:Langkah 3b – Alasan memakai bulan Juli 2026]]"),
    p("[[m:Kurtailmen tidak tersebar rata sepanjang tahun. Dari data DESS 12 bulan, Juli 2026 adalah bulan dengan kurtailmen tertinggi, sehingga bulan ini dipakai sebagai basis. {tbl:bulanan} merangkum data rumah studi kasus pada bulan tersebut.]] {ref:analisis-dess}"),
    ...tabel("bulanan", "[[m:Ringkasan kurtailmen rumah studi kasus pada bulan kurtailmen tertinggi, Juli 2026 (data DESS)]]",
      ["Parameter", "Nilai", "Keterangan"],
      [
        ["Hari data lengkap", `${E.bulanan["2026-07"].hari_lengkap} dari 31 hari`, "Hari dengan data siang utuh"],
        ["Hari aki penuh", `${E.bulanan["2026-07"].hari_penuh} hari`, "Tertinggi dalam 12 bulan data"],
        ["Lama aki penuh", `${th(E.bulanan["2026-07"].jam_penuh)} jam`, "Jumlah seluruh hari aki penuh"],
        ["Produksi PV terukur", `${k1(JL.produksi)} kWh`, "Inverter"],
        ["Energi PV terbuang, Metode B (dasar)", `**${k1(JL.b)} kWh**`, "Profil hari referensi 8 Juli 2026 (Subbab 1.1.2)"],
        ["Energi PV terbuang, Metode A (pembanding)", `${k1(JL.a)} kWh`, "Rata-rata jam tidak penuh"],
        ["Porsi terhadap potensi PV", `${(100 * JL.e / (JL.produksi + JL.e)).toFixed(1).replace(".", ",")} %`, "E_terbuang ÷ (produksi + E_terbuang)"],
        ["Nilai energi terbuang", `${rp(JL.e * 1444.7)}/bulan`, "Tarif Rp1.444,70/kWh"],
        ["Proyeksi setahun (× 12)", `${EK} kWh/tahun`, "Basis alternatif S1–S6"],
      ],
      [4.4, 2.6, 4.6], { kanan: [1] }),
    p("[[m:Proyeksi × 12 menganggap setiap bulan seperti Juli, padahal pada data 12 bulan hanya Juli yang mencapai 13 hari aki penuh. Juli 2026 juga bulan yang tidak biasa: 99 % sampelnya tanpa tegangan PLN (anomali A6 pada analisis data DESS), sehingga seluruh beban malam ditanggung aki dan PV. Karena itu angka Juli × 12 dibaca sebagai potensi pada rumah dengan pola surplus seperti Juli, misalnya rumah dengan rasio PV terhadap beban lebih besar atau PLTS _off-grid_, dan angka 12 bulan tetap dilaporkan sebagai pembanding.]] [[cek:samakan penjelasan ini dengan Bab 6 (Heikmal)]]"),
    judul(4, "Langkah 4 – Kedudukan alternatif S5 setelah koreksi angka"),
    p("[[m:Hasil di atas tidak membatalkan pilihan S5, tetapi mengubah alasannya]] {ref:log}:"),
    ...bernomor([
      "[[m:**Bukti konsep deteksi dan pengalihan.** Purwarupa membuktikan bahwa kondisi aki penuh dapat dideteksi tanpa mengukur daya PV dan bahwa beban dapat dialihkan otomatis. Kemampuan ini tidak dimiliki S1, S4, maupun S6.]]",
      "[[m:**Menjaga aki.** Beban AUTO mulai dilepas begitu aki tidak penuh lagi (SoC < 98 %) dan hanya pompa yang dipertahankan sampai SoC < 90 %, sehingga beban AUTO paling banyak meminjam 10 % kapasitas aki per kejadian, berbeda dengan timer statis yang terus menarik energi aki. Perilaku ini dapat diamati pada uji logika purwarupa (Subbab 5.1.6–5.1.7).]]",
      "[[m:**Pemanfaatan produktif.** Surplus diubah menjadi kerja yang bernilai (air terpompa, air hangat), bukan sekadar dihemat dalam rupiah.]]",
      "[[m:**Relevansi sistem dengan surplus lebih besar.** Sistem PLTS _off-grid_ seperti PLTS komunal desa tidak dapat membuang kelebihan ke jaringan, sehingga kurtailmen lebih besar dan setiap kWh lebih mahal. Pada kurtailmen ≥ ±115 kWh/tahun, S5 sudah kembali modal dalam umurnya.]] [[isi:angka kurtailmen atau biaya energi PLTS off-grid dari sumber terpercaya, dibahas di Bab 6 (Heikmal)]]",
    ]),
    p(`[[m:Dampak ekonomi tersebut diuraikan lebih lanjut pada Bab 6.]] Angka pada subbab ini, yaitu [[m:${EK} kWh/tahun (Juli 2026 × 12), ${rp(E.nilai_kurtail)}/tahun, manfaat bersih S5 ${rp(E.S5.bersih)}/tahun, payback ${th(E.S5.payback)} tahun, dan NPV₈ ${rp(npv.npv)}]], harus sama di Intisari, Bab 6, dan Bab 7 sesuai aturan konsistensi tim.`),
  ];
};
