"""Isi presentasi C-501 A-02 untuk dosen pembimbing -> deck.json (dibangun bangun.ps1 di atas template)."""
import json, os

W = os.path.dirname(os.path.abspath(__file__))
FIG = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\gabung\out\fig"
NAVY, BLUE, YEL, GRAY, DARK, CARD, NOTE, BROWN = "01416B", "1F6FB2", "FFC20E", "5B6570", "1E252D", "EAF2FA", "FFF4CC", "8A4B08"
GREEN, ORANGE, RED = "1E7B3C", "B45309", "B42318"


def R(t, **k):
    d = {"t": t}
    d.update(k)
    return d


def P(x, **k):
    runs = [R(x)] if isinstance(x, str) else x
    d = {"runs": runs}
    d.update(k)
    return d


def box(x, y, w, h, paras=None, **k):
    d = {"t": "box", "x": x, "y": y, "w": w, "h": h}
    if paras is not None:
        d["paras"] = [p if isinstance(p, dict) else P(p) for p in paras]
    d.update(k)
    return d


def img(name, x, y, w, h, **k):
    d = {"t": "img", "path": os.path.join(FIG, name), "x": x, "y": y, "w": w, "h": h}
    d.update(k)
    return d


def stat(x, y, w, h, big, unit, label, color=NAVY, fill=CARD):
    return box(x, y, w, h, [P([R(big, s=26, b=True, c=color), R(" " + unit, s=14, b=True, c=color)]),
                            P(label, after=0)], shape="round", fill=fill, size=13, color=GRAY, radius=0.08, margin=0.14)


def note(x, y, w, h, judul, isi, size=13):
    paras = ([P(judul, after=3)] if judul else []) + [P(t, after=2) for t in (isi if isinstance(isi, list) else [isi])]
    if judul:
        paras[0]["runs"][0].update(b=True, c=BROWN)
    return box(x, y, w, h, paras, shape="round", fill=NOTE, size=size, color=DARK, radius=0.06, margin=0.14)


def card(x, y, w, h, judul, isi, size=13, fill=CARD, jcol=NAVY, bullets=True):
    paras = [P([R(judul, b=True, c=jcol, s=size + 2)], after=4)] + [P(t, bullet=bullets, after=2) for t in isi]
    return box(x, y, w, h, paras, shape="round", fill=fill, size=size, color=DARK, radius=0.05, margin=0.14)


def badge(x, y, n, fill=YEL, col=NAVY, d=0.46):
    return box(x, y, d, d, [P([R(str(n), b=True)], align="c")], shape="oval", fill=fill, size=15, color=col, anchor="m", margin=0)


def baris_ikon(x, y, w, n, judul, isi, h=0.78, size=13):
    return [badge(x, y + 0.05, n), box(x + 0.62, y, w - 0.62, h, [P([R(judul, b=True, c=NAVY, s=size + 2)], after=1), P(isi)], size=size, color=DARK, margin=0.04)]


def sumber(t):
    return box(0.5, 6.58, 12.3, 0.3, [t], size=10.5, color=GRAY, margin=0.02)


AGENDA = ["Latar Belakang", "Kuantifikasi Masalah", "Alternatif & Metode", "Luaran & Spesifikasi",
          "Implementasi", "Pengujian", "Improvement & RAB", "Dampak & Kesimpulan"]

S = []
add = S.append

# ---------------------------------------------------------------- pembuka
add({"kind": "cover",
     "title": ["JDSS EMS", "Pengalihan Beban Otomatis", "untuk Surplus PLTS Ber-Aki"],
     "sub": ["Presentasi Laporan C-501 · Kelompok A-02",
             "Dosen pembimbing: Dr. Rian Fatah Mochamad, S.T., M.Eng.",
             "Departemen Teknik Elektro dan Teknologi Informasi",
             "Fakultas Teknik, Universitas Gadjah Mada",
             "November 2026"],
     "notes": "Pembuka. Judul final laporan belum disepakati tim; judul di slide ini memakai nama sistem JDSS EMS."})
add({"kind": "agenda", "desc": "Alur pemaparan mengikuti delapan bagian laporan C-501. Perhitungan matematis yang lebih rinci ada di lampiran A1–A7."})

# ---------------------------------------------------------------- 1 latar belakang
add({"kind": "divider", "n": 1, "desc": "Rumah ber-PLTS dan aki yang menjadi studi kasus, dan mekanisme surplus terbuang."})
add({"kind": "content", "title": "Profil Pengguna dan Sistem Terpasang",
     "sub": "Rumah tinggal di Yogyakarta dengan PLTS hybrid; surplus siang muncul tidak menentu",
     "els": [
         {"t": "table", "x": 0.5, "y": 1.5, "w": 7.6, "colw": [2.1, 2.6, 2.9], "size": 13, "rowh": 0.42,
          "rows": [["Komponen", "Spesifikasi", "Keterangan"],
                   ["Modul surya", "9 × 550 Wp", "4,95 kWp"],
                   ["Baterai", "5 × 48 V 100 Ah", "24 kWh nominal, LFP"],
                   ["Inverter", "SNV-GH5041, 5 kVA", "MPPT internal, bypass PLN"],
                   ["Setelan pengisian", "Bulk = float = 52,5 V", "3,50 V/sel bila 15 sel seri"],
                   ["Pindah ke PLN", "Back-to-grid 48 V", "Tegangan putus 45,5 V"],
                   ["Tarif listrik", "Rp1.444,70/kWh", "R-1/TR 1.300–2.200 VA"]]},
         note(0.5, 4.7, 7.6, 1.55, "Inti masalah",
              "Kapasitas baterai bukan terlalu kecil untuk setiap hari. Surplus muncul pada hari radiasi tinggi dan konsumsi siang rendah, ketika baterai penuh sebelum sore dan inverter menahan produksi PV."),
         stat(8.5, 1.5, 4.3, 1.4, "21,3", "kWh/hari", "produksi PV rata-rata Juli 2026"),
         stat(8.5, 3.05, 4.3, 1.4, "4,85", "kWh/kWp", "rasio baterai terhadap panel, paket vendor"),
         stat(8.5, 4.6, 4.3, 1.65, "16,8 ± 1,1", "kWh", "kapasitas aki terpakai sampai back-to-grid 48 V (9 kejadian)"),
         sumber("Sumber: wawancara Narasumber 1 dan data DESS-monitor rumah studi kasus (Subbab 1.1.1).")],
     "notes": "Narasumber 1 memasang PLTS hybrid pada 30 Desember 2024. Kapasitas ditetapkan vendor dalam bentuk paket tanpa pengukuran profil beban."})
add({"kind": "content", "title": "Mekanisme Pemotongan Daya PV",
     "sub": "Begitu baterai penuh, inverter menurunkan daya PV sampai sebesar beban rumah",
     "els": [
         img("i_01.png", 0.5, 1.45, 7.7, 4.95, border=True),
         stat(8.55, 1.45, 4.25, 1.2, "52,5", "V", "setelan bulk = float tercapai → inverter beralih ke tegangan tetap"),
         stat(8.55, 2.8, 4.25, 1.2, "4,6 → 0,4", "kW", "daya PV turun mengikuti beban (1 Juli 2026)"),
         stat(8.55, 4.15, 4.25, 1.2, "436 vs 377", "V", "median tegangan PV saat penuh vs MPPT normal: bukti dipangkas, bukan awan"),
         note(8.55, 5.5, 4.25, 0.95, None, "Permen ESDM 2/2024: ekspor PLTS atap tidak dikompensasi, jadi surplus hanya bernilai bila diserap di rumah.", size=12),
         sumber("Sumber: data logger lima menit inverter rumah studi kasus (Subbab 1.1.3).")]})

# ---------------------------------------------------------------- 2 kuantifikasi
add({"kind": "divider", "n": 2, "desc": "Berapa energi yang sebenarnya terbuang: data logger Juli 2026."})
add({"kind": "content", "title": "Juli 2026: 13 Hari Baterai Penuh, 36,19 kWh PV Terbuang",
     "sub": "Dihitung dari 8.590 sampel data logger lima menit, 1–31 Juli 2026",
     "els": [
         stat(0.5, 1.5, 2.75, 1.35, "36,19", "kWh", "PV terbuang sebulan (Metode B)"),
         stat(3.4, 1.5, 2.75, 1.35, "13 / 31", "hari", "baterai mencapai penuh"),
         stat(0.5, 3.0, 2.75, 1.35, "5,2", "%", "dari potensi PV bulan itu"),
         stat(3.4, 3.0, 2.75, 1.35, "7,33", "kWh", "hari terburuk"),
         note(0.5, 4.5, 5.65, 1.95, "Cara membaca angka ini",
              ["Metode B memakai profil hari cerah 8 Juli sebagai acuan potensi; Metode A memberi 28,53 kWh.",
               "Hanya satu bulan data: angka tahunan pada Subbab 1.5 adalah proyeksi Juli × 12 dan diuji dengan sensitivitas jumlah bulan."], size=12.5),
         img("z_01.png", 6.4, 1.5, 6.4, 4.95, border=True),
         sumber("Rumus Metode B dan perhitungan nilai rupiah: Lampiran A1.")],
     "notes": "Ukuran masalah = energi PV terbuang E_buang: energi yang sebenarnya dapat dihasilkan panel tetapi tidak diambil inverter karena baterai penuh."})
add({"kind": "content", "title": "Kendala Rancangan",
     "sub": "Batas yang menentukan bentuk purwarupa C-501 (Tabel 1.6)",
     "els": [
         card(0.5, 1.5, 3.95, 2.35, "Ekonomi", ["Biaya purwarupa ≤ Rp3.000.000", "Realisasi Rp2.994.562", "Broker dan hosting paket gratis"], size=14),
         card(4.69, 1.5, 3.95, 2.35, "Keselamatan", ["PUIL 2011/2020; IB ≤ In ≤ IZ", "Relai ≥ 10 A/250 V; > 1 kW lewat kontaktor", "DoD aki VRLA dibatasi 50 %"], size=14),
         card(8.88, 1.5, 3.95, 2.35, "Lingkungan", ["Aki timbal-asam = limbah B3", "Pinjaman isi aki dibatasi ambang lepas 98 %"], size=14),
         card(0.5, 4.05, 3.95, 2.35, "Sosial dan kegunaan", ["Dapat dipakai pengguna awam", "Pengguna dapat mengambil alih kapan saja (MANUAL)", "Dashboard berbahasa Indonesia"], size=14),
         card(4.69, 4.05, 3.95, 2.35, "Hukum dan regulasi", ["Permen ESDM 2/2024: ekspor tidak dikompensasi", "Permenkominfo 2/2023: Wi-Fi 2,4 GHz", "Identitas narasumber disamarkan"], size=14),
         card(8.88, 4.05, 3.95, 2.35, "Teknis dan skala", ["Panel 50 Wp, aki 27 Ah, inverter 300 W", "Satu PZEM-004T, SCC PWM", "Surplus dideteksi dari kondisi aki"], size=14)]})

# ---------------------------------------------------------------- 3 alternatif & metode
add({"kind": "divider", "n": 3, "desc": "Enam alternatif dibandingkan secara ekonomi; metode kendali, komunikasi, dan penyimpanan dipilih."})
add({"kind": "content", "title": "Enam Alternatif Solusi",
     "sub": "Basis kurtailmen Juli 2026 × 12 = 434 kWh/tahun (setiap bulan dianggap seperti Juli), tarif Rp1.444,70/kWh",
     "els": [
         {"t": "table", "x": 0.5, "y": 1.5, "w": 12.3, "colw": [3.3, 2.1, 2.5, 1.6, 2.8], "size": 13, "rowh": 0.5,
          "align": ["l", "r", "r", "c", "l"],
          "rows": [["Alternatif", "Investasi", "Manfaat bersih/th", "Payback", "Catatan"],
                   ["S1 Tambah baterai 4,8 kWh", "Rp12.000.000", "≤ Rp627.398", "19,1 th", "melebihi umur kalender 10 th"],
                   ["S2 Kurangi 3 dari 9 modul", "−Rp1.050.000", "rugi Rp3.182.386", "–", "produksi hilang 2.637 kWh/th"],
                   ["S3 Ekspor ke jaringan", "Rp3–6 juta", "Rp0", "–", "Permen ESDM 2/2024"],
                   ["S4 Timer statis", "Rp225.000", "≤ Rp444.898", "–", "tanpa gerbang SoC, aki aus"],
                   [{"t": "S5 Load shifting IoT (JDSS EMS)", "b": True, "fill": "FFF4CC"}, {"t": "Rp1.369.740", "b": True, "fill": "FFF4CC"},
                    {"t": "Rp581.592", "b": True, "fill": "FFF4CC"}, {"t": "2,4 th", "b": True, "fill": "FFF4CC"}, {"t": "dipilih", "b": True, "fill": "FFF4CC"}],
                   ["S6 Diverter komersial", "Rp7.500.000", "Rp607.398", "12,3 th", "satu beban resistif"]]},
         note(0.5, 5.25, 12.3, 1.2, "Kenapa S5",
              "Satu-satunya alternatif yang mendeteksi aki penuh tanpa mengukur daya PV, menjaga aki (beban dilepas begitu tidak penuh), dan mengubah surplus menjadi kerja produktif. Manfaat S5 = 97,7 % surplus terserap (simulasi replay) − konsumsi modul 2,5 W.", size=12.5)],
     "notes": "S5 bersih = 0,977 × 434 × 1.444,70 − 31.639 = Rp581.592 per tahun. Rincian di Lampiran A2."})
add({"kind": "content", "title": "Ekonomi S5 Bergantung pada Angka Kurtailmen",
     "sub": "C₀ Rp1.369.740: payback 2,4 th bila setiap bulan seperti Juli; 11,3 th bila hanya 3 bulan",
     "els": [
         img("a_02.png", 0.5, 1.45, 7.5, 4.0, border=True),
         stat(8.3, 1.45, 2.2, 1.3, "2,64", "jt", "NPV₈ (r 6 %)"),
         stat(10.6, 1.45, 2.2, 1.3, "43", "%", "IRR 8 tahun"),
         stat(8.3, 2.9, 2.2, 1.3, "2,9", "", "rasio B/C"),
         stat(10.6, 2.9, 2.2, 1.3, "144", "kWh", "kurtailmen minimum agar payback ≤ 8 th"),
         card(8.3, 4.35, 4.5, 2.1, "Kriteria C-251 (payback ≤ 2 th)", ["Butuh ±507 kWh/th, di atas Juli × 12: belum tercapai", "Rp1.082.540 tanpa sensor DC → payback 1,9 th"], size=12.5),
         note(0.5, 5.6, 7.5, 0.85, None, "Modal kembali dalam umur modul (8 th) bila setidaknya ±4,0 bulan per tahun berpola seperti Juli.", size=12.5),
         sumber("Arus kas terdiskonto dan sensitivitas: Lampiran A2–A3.")]})
add({"kind": "content", "title": "Pemilihan Metode",
     "sub": "Setiap subsistem dipilih dengan matriks keputusan berbobot (Bab 3)",
     "els": [
         card(0.5, 1.5, 6.05, 2.4, "Kendali: CSTC v2 rule-based", ["Dibandingkan fuzzy, MPC, dan reinforcement learning", "Hanya butuh besaran terukur, ringan di ESP32, keputusan dapat ditelusuri dari log", "Tanpa peramalan: pemicu teramati langsung"], size=14),
         card(6.78, 1.5, 6.05, 2.4, "Pengukuran: INA226 sisi DC + PZEM-004T sisi AC", ["Dibandingkan sensor diskret ZMPT101B/ACS712", "Aki penuh dikenali dari tegangan float dan arus ekor, bukan dari daya PV", "Daya yang dipangkas SCC memang tidak dapat diukur"], size=14),
         card(0.5, 4.1, 6.05, 2.35, "Komunikasi: MQTT ber-TLS (EMQX Cloud)", ["Dibandingkan broker publik, HiveMQ, Mosquitto", "Autentikasi per akun, TLS 8883 / WSS 8084", "Kuota gratis cukup untuk telemetri 2 s"], size=14),
         card(6.78, 4.1, 6.05, 2.35, "Penyimpanan & dashboard: Firebase + React", ["Dibandingkan ThingSpeak dan Node-RED", "Realtime Database + Security Rules per peran", "ThingSpeak gratis dibatasi 15 s per pesan"], size=14)]})

# ---------------------------------------------------------------- 4 luaran & spesifikasi
add({"kind": "divider", "n": 4, "desc": "Apa yang dihasilkan C-501 dan bagaimana sistemnya tersusun."})
add({"kind": "content", "title": "Luaran C-501",
     "sub": "Alat, firmware, dan dashboard yang saling terhubung",
     "els": (baris_ikon(0.6, 1.55, 6.0, 1, "Modul kendali JDSS EMS", "PCB ESP32 buatan tim, INA226 + shunt 50 A/75 mV, PZEM-004T, relai 4 kanal, sekring, box 40 × 30 × 18 cm")
             + baris_ikon(0.6, 2.55, 6.0, 2, "PLTS mini off-grid 12 V", "Panel 50 Wp, SCC PWM 30 A, 3 × VRLA 12 V 9 Ah paralel, inverter 300 W")
             + baris_ikon(0.6, 3.55, 6.0, 3, "Beban penyerap surplus", "Pompa, pemanas akuarium, dan LED 10 W wakil pengisian EV; AUTO/MANUAL per kanal")
             + baris_ikon(0.6, 4.55, 6.0, 4, "Firmware CSTC v2", "SoC coulomb counting, tambah bertahap, lepas bertingkat 98/90 %, proteksi tegangan rendah")
             + baris_ikon(0.6, 5.55, 6.0, 5, "Dashboard web", "lsh-a02.vercel.app: pemantauan, kendali, riwayat Firebase, tiga peran pengguna")
             + [img("i_05.jpg", 7.0, 1.5, 2.85, 4.9, border=True), img("i_04.jpg", 9.98, 1.5, 2.85, 4.9, border=True)])})
add({"kind": "content", "title": "Arsitektur Sistem",
     "sub": "Keputusan diambil lokal di ESP32; dashboard memantau dan mengendalikan lewat MQTT ber-TLS",
     "els": [img("h_01.png", 0.5, 1.45, 5.3, 5.05, border=True),
             img("a_03.png", 6.05, 1.45, 6.75, 3.85, border=True),
             note(6.05, 5.45, 6.75, 1.05, None, "Bila internet putus, logika kendali tetap berjalan di ESP32; riwayat per menit ditulis ke Firebase, telemetri 2 s ke broker.", size=12.5)]})

# ---------------------------------------------------------------- 5 implementasi
add({"kind": "divider", "n": 5, "desc": "Perangkat keras, PCB, firmware CSTC v2, komunikasi, dan dashboard."})
add({"kind": "content", "title": "Perangkat Keras Purwarupa",
     "sub": "Diagram satu garis 12 V: panel → SCC → aki dan bus DC → inverter → tiga beban",
     "els": [img("i_03.png", 0.5, 1.45, 8.3, 4.7, border=True),
             card(9.05, 1.45, 3.75, 4.7, "Pengaman dan sambungan", ["Sekring F1, F3–F5 (tanpa MCB)", "Shunt 50 A/75 mV di kabel negatif aki", "PZEM-004T: CT pada fasa keluaran inverter", "Relai pada pin 33/25/26", "Beban < 100 W per kanal"], size=13),
             sumber("Revisi 18 November 2026: F2 dihapus, F3 15 A (Subbab 4.3.2).")]})
add({"kind": "content", "title": "PCB Modul Kendali",
     "sub": "Baseboard ESP32 buatan tim, dicatu dari aki lewat regulator di PCB",
     "els": [img("h_06.png", 0.5, 1.45, 5.3, 5.0, border=True), img("h_07.png", 5.95, 1.45, 3.0, 5.0, border=True),
             card(9.2, 1.45, 3.6, 5.0, "Isi PCB", ["Catu dari aki 12 V: LM7805 → 5 V, LM1117 → 3,3 V", "Header INA226 (I²C) dan PZEM-004T (UART2)", "Konektor modul relai (pin 33/25/26)", "Sekring kaca pada jalur catu", "Skematik dan routing: Subbab 4.3.2.3"], size=14)]})
add({"kind": "content", "title": "Firmware CSTC v2",
     "sub": "Surplus dideteksi dari kondisi aki, bukan dari daya PV",
     "els": [
         box(0.5, 1.5, 3.0, 0.5, [P([R("1  Deteksi penuh", b=True)], align="c")], shape="round", fill=NAVY, color="FFFFFF", size=14, anchor="m"),
         box(0.5, 2.1, 3.0, 2.6, ["V ≥ 13,5 V dan |I| ≤ 0,54 A selama 3 menit", "→ SoC = 100 %, status PENUH"], size=16, color=DARK),
         box(3.6, 1.5, 3.0, 0.5, [P([R("2  Tambah bertahap", b=True)], align="c")], shape="round", fill=NAVY, color="FFFFFF", size=14, anchor="m"),
         box(3.6, 2.1, 3.0, 2.6, ["Selama penuh, satu kanal tiap 60 s", "Urutan: pompa → pemanas → LED"], size=16, color=DARK),
         box(6.7, 1.5, 3.0, 0.5, [P([R("3  Lepas bertingkat", b=True)], align="c")], shape="round", fill=NAVY, color="FFFFFF", size=14, anchor="m"),
         box(6.7, 2.1, 3.0, 2.6, ["SoC < 98 %: LED lalu pemanas", "Pompa sampai SoC < 90 % atau V < 12,7 V", "Tambah dikunci 10 menit"], size=16, color=DARK),
         box(9.8, 1.5, 3.0, 0.5, [P([R("4  Proteksi", b=True)], align="c")], shape="round", fill=YEL, color=NAVY, size=14, anchor="m"),
         box(9.8, 2.1, 3.0, 2.6, ["V ≤ 11,9 V atau SoC < 50 %: kanal AUTO lepas", "MANUAL diputus bila ≤ 11,5 V selama 20 s", "Pulih ≥ 12,2 V dan SoC ≥ 55 %"], size=16, color=DARK),
         note(0.5, 4.85, 12.3, 1.6, "Kenapa pompa dipertahankan sampai 90 %",
              "Jatah 98 → 90 % = 8 % × 27 Ah ≈ 2,2 Ah: cukup ±2 jam untuk pompa saja, tetapi hanya ±17 menit bila pemanas ikut menyala. Pompa beban produktif dengan arus asut besar, jadi lebih baik tidak dinyalakan-matikan berulang.", size=12.5),
         sumber("Konstanta dan rumus SoC: Lampiran A4; diagram alir satu siklus: Lampiran A5.")]})
add({"kind": "content", "title": "Komunikasi dan Penyimpanan Data",
     "sub": "Telemetri 2 s lewat MQTT TLS; riwayat per menit dan log kejadian di Firebase",
     "els": [
         {"t": "table", "x": 0.5, "y": 1.5, "w": 7.3, "colw": [1.75, 2.0, 3.55], "size": 12.5, "rowh": 0.46,
          "rows": [["Topik (lsh/a02-demo/…)", "Arah", "Isi"],
                   ["telemetri", "ESP32 → dashboard", "V, I, P aki, limit, kuras, data AC, ts (tiap 2 s)"],
                   ["status", "ESP32 → dashboard", "mode & relai tiap kanal, proteksi (retained)"],
                   ["online", "ESP32 → dashboard", "1/0, LWT saat ESP32 putus"],
                   ["cmd/ch1–ch3", "dashboard → ESP32", "AUTO, MANUAL ON, MANUAL OFF"],
                   ["cmd/soc", "dashboard → ESP32", "set SoC manual"]]},
         img("a_05.png", 8.05, 1.5, 4.75, 2.9, border=True),
         card(8.05, 4.55, 4.75, 1.9, "Keamanan", ["Akun broker terpisah ESP32 dan dashboard", "Firebase Auth + Rules per peran (admin, anggota, tamu, perangkat)"], size=12.5),
         note(0.5, 4.5, 7.3, 1.95, "Uji latensi (kartu Latensi Data)",
              ["Rata-rata ±0,8 s, P95 0,81 s dari 79 pesan (target ≤ 2 s).",
               "Cap waktu ESP32 masih per detik → angka bisa lebih besar 0–1 s; firmware milidetik perlu di-upload."], size=12.5)]})
add({"kind": "content", "title": "Dashboard Web",
     "sub": "lsh-a02.vercel.app: pemantauan, kendali manual, riwayat, dan simulasi beban",
     "els": [img("a_07.png", 0.5, 1.45, 4.6, 5.05, border=True), img("a_10.png", 5.3, 1.45, 4.3, 1.75, border=True),
             img("a_11.png", 5.3, 3.35, 4.3, 1.55, border=True),
             card(9.8, 1.45, 3.0, 5.05, "Fitur utama", ["Kartu SoC, arus, beban, latensi", "Langsung / History", "Kontrol Beban AUTO/MANUAL", "Riwayat & unduh CSV", "Banner proteksi", "Simulasi Beban untuk demo", "Mode gelap & ponsel"], size=12.5),
             note(5.3, 5.05, 4.3, 1.45, None, "Tiga peran: admin mengubah pengaturan, anggota mengendalikan, tamu hanya melihat.", size=12.5)]})

# ---------------------------------------------------------------- 6 pengujian
add({"kind": "divider", "n": 6, "desc": "Hasil uji purwarupa, dashboard, dan uji lapangan di rumah studi kasus."})
OK, PART = {"t": "Terpenuhi", "c": GREEN, "b": True}, {"t": "Terimplementasi", "c": ORANGE, "b": True}
add({"kind": "content", "title": "Ketercapaian Spesifikasi",
     "sub": "Diukur pada purwarupa, dashboard, dan uji lapangan rumah (Tabel 7.1)",
     "els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 12.3, "colw": [3.4, 2.3, 4.6, 2.0], "size": 12, "rowh": 0.44,
              "rows": [["Spesifikasi", "Target", "Hasil", "Status"],
                       ["Akurasi tegangan aki INA226", "±1 %", "±0,5 % (selisih 0,06 V)", OK],
                       ["Akurasi tegangan AC PZEM-004T", "±0,5 %", "±0,3 % (selisih 0,6 V)", OK],
                       ["Latensi dashboard → relai", "< 1 s", "0,09 s", OK],
                       ["Rating relai", "10 A / 250 V", "sesuai lembar data; beban < 100 W", OK],
                       ["Urutan tambah–lepas", "sesuai prioritas", "terbukti (mode tes dan rumah 14 Nov)", OK],
                       ["Waktu respons pelepasan", "±6 s per beban", "±6 s per beban (mode tes)", OK],
                       ["Proteksi tegangan rendah", "aktif & pulih", "ada di firmware; belum dipicu di alat", PART],
                       ["Energi surplus terserap", "–", "rumah 14 Nov: 0,53 kWh dalam 25 menit", {"t": "Terbukti", "c": GREEN, "b": True}],
                       ["Biaya purwarupa", "≤ Rp3.000.000", "Rp2.994.562", OK],
                       ["Fungsionalitas dashboard", "fitur berfungsi", "22 dari 22 fitur (uji ulang 18 Nov)", OK]]},
             sumber("Belum diuji di alat: syarat lepas 98/90 %, proteksi tegangan rendah, waktu eksekusi, dan uptime 24 jam.")]})
add({"kind": "content", "title": "Uji Fungsi Mode Tes, 4 November 2026",
     "sub": "Enam fungsi logika terbukti pada alat fisik (ambang tegangan mode tes 12,5 / 12,2 V)",
     "els": [img("z_03.png", 0.5, 1.45, 12.3, 2.75, border=True)]
     + baris_ikon(0.6, 4.4, 6.0, 1, "PZEM-004T membaca beban", "231–239 V di sisi AC", h=0.65)
     + baris_ikon(0.6, 5.1, 6.0, 2, "SoC turun sesuai arus", "100 → 99,1 % (integrasi ±0,25–0,27 Ah)", h=0.65)
     + baris_ikon(0.6, 5.8, 6.0, 3, "Tambah berurutan", "pompa → pemanas → LED", h=0.65)
     + baris_ikon(6.8, 4.4, 6.0, 4, "Lepas dari prioritas terendah", "pompa tetap menyala", h=0.65)
     + baris_ikon(6.8, 5.1, 6.0, 5, "Pelepasan ±6 s per beban", "tiga sampel berturut-turut", h=0.65)
     + baris_ikon(6.8, 5.8, 6.0, 6, "Kunci 10 menit", "tidak menambah beban setelah pelepasan", h=0.65)})
add({"kind": "content", "title": "Uji Fungsionalitas Dashboard",
     "sub": "Uji kotak hitam per halaman dan per peran, dengan ESP32 asli (Subbab 5.1.10)",
     "els": [stat(0.5, 1.5, 2.9, 1.4, "22 / 22", "fitur", "berhasil pada uji ulang 18 Nov 2026"),
             stat(3.55, 1.5, 2.9, 1.4, "1.882", "kejadian", "log Firebase 28 Okt–7 Nov 2026"),
             card(0.5, 3.1, 5.95, 3.35, "Bukti dari log kejadian", ["691 MANUAL ON dan 847 MANUAL OFF", "321 perintah kembali ke AUTO", "23 AUTO OFF dari firmware saat expo (6–7 Nov)", "Rules menolak penulisan tamu dan nilai pengaturan salah (HTTP 401)"], size=13),
             img("a_18.png", 6.7, 1.5, 6.1, 3.4, border=True), img("a_16.png", 6.7, 5.0, 2.95, 1.45, border=True), img("a_17.png", 9.85, 5.0, 2.95, 1.45, border=True)]})
add({"kind": "content", "title": "Before–After di Rumah Studi Kasus",
     "sub": "8 November tanpa alat vs 14 November dengan alat, data inverter tiap ±5 menit",
     "els": [img("z_04.png", 0.5, 1.45, 7.0, 5.05, border=True),
             stat(7.75, 1.45, 5.05, 1.15, "3,2 jam → ±5", "menit", "lama aki tertahan penuh dengan PV terpangkas"),
             stat(7.75, 2.75, 5.05, 1.15, "0,53", "kWh", "diserap beban prioritas dalam 25 menit"),
             stat(7.75, 4.05, 5.05, 1.15, "0", "A", "arus buang aki selama penyerapan"),
             note(7.75, 5.35, 5.05, 1.15, "Batasan", "Satu hari dibanding satu hari: proof of concept; serapan tahunan belum dapat dihitung.", size=12.5)],
     "notes": "Beban dilepas pada sampel yang sama ketika awan menurunkan PV pada 10.33 (tegangan turun ke 50,3 V)."})

# ---------------------------------------------------------------- 7 improvement & RAB
add({"kind": "divider", "n": 7, "desc": "Perubahan dari rancangan C-251 dan anggaran yang terealisasi."})
add({"kind": "content", "title": "Improvement C-251 → C-501",
     "sub": "Perubahan dipicu temuan data dan kendala alat, bukan sekadar penggantian komponen",
     "els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 12.3, "colw": [2.2, 3.0, 3.4, 3.7], "size": 12, "rowh": 0.46,
              "rows": [["Aspek", "C-251", "C-501", "Alasan"],
                       ["Kuantifikasi", "936 kWh/tahun", "36,19 kWh Juli; ±434 kWh/th (Juli × 12)", "data logger sebulan penuh, bukan ekstrapolasi 10 hari"],
                       ["Deteksi surplus", "daya terukur PZEM", "kondisi aki (INA226, float)", "daya PV tidak terukur pada purwarupa"],
                       ["Kendali", "CSTC, gerbang SoC 95/85 %", "CSTC v2: 98/90 %, proteksi", "menekan pengambilan isi aki"],
                       ["SCC dan aki", "MPPT 20 A; aki 7 Ah", "PWM 30 A; 3 × 9 Ah", "harga; durasi beban sebelum DoD 50 %"],
                       ["Beban", "pompa kebun, halogen", "pompa, pemanas, LED akuarium", "skala 12 V, < 100 W"],
                       ["Broker", "HiveMQ, WebSocket", "EMQX Cloud, TLS", "paket gratis HiveMQ dihentikan"],
                       ["Penyimpanan", "SPIFFS ESP32", "Firebase + NVS", "riwayat dapat diakses & diekspor"],
                       ["Kendali manual", "tanpa batas", "proteksi AUTO; MANUAL putus 11,5 V", "aki tetap terlindungi"]]}]})
add({"kind": "content", "title": "Anggaran Biaya",
     "sub": "Realisasi Rp2.994.562, di bawah plafon Rp3.000.000",
     "els": [img("a_15.png", 0.5, 1.45, 7.3, 3.6, border=True),
             stat(8.05, 1.45, 2.3, 1.3, "2,00", "jt", "dana DTETI (reimbursement)"),
             stat(10.5, 1.45, 2.3, 1.3, "0,99", "jt", "dana lainnya"),
             stat(8.05, 2.9, 4.75, 1.3, "+11,5", "%", "di atas rencana C-251 Rp2.686.000"),
             card(8.05, 4.35, 4.75, 2.1, "RAB modul kendali rumah", ["Rp1.369.740 (satu kanal kontaktor)", "Rp1.082.540 tanpa sensor DC 48 V"], size=12.5),
             note(0.5, 5.2, 7.3, 1.25, "Selisih terbesar", "Inverter (Rp451.850 vs rencana Rp220.000), aki 9 Ah, dan las dudukan panel. Satu aki pinjaman anggota tidak dihitung.", size=12.5),
             sumber("Rincian per komponen: Lampiran A6 dan Subbab 4.4.")]})

# ---------------------------------------------------------------- 8 dampak & kesimpulan
add({"kind": "divider", "n": 8, "desc": "Dampak solusi, kesimpulan, dan hal yang perlu diputuskan bersama pembimbing."})
add({"kind": "content", "title": "Dampak Solusi",
     "sub": "Pada satu rumah dampaknya kecil; berarti bila diterapkan pada sistem dengan surplus besar",
     "els": [card(0.5, 1.5, 6.05, 2.4, "Ekonomi", ["Modul Rp1,37 jt kembali modal dalam umurnya bila kurtailmen ≥ ±144 kWh/th", "Relevan untuk PLTS off-grid desa yang tidak bisa membuang surplus"], size=14),
             card(6.78, 1.5, 6.05, 2.4, "Keselamatan", ["Koordinasi sekring IB ≤ In ≤ IZ", "Proteksi aki dua lapis (AUTO 11,9 V, MANUAL 11,5 V)", "Akses jarak jauh lewat akun dan TLS"], size=14),
             card(0.5, 4.1, 6.05, 2.35, "Lingkungan", ["Batas atas emisi dihindari ±289 kg CO₂/tahun (Juli × 12)", "Pinjaman isi aki dibatasi; aki bekas dikelola sebagai B3"], size=14),
             card(6.78, 4.1, 6.05, 2.35, "Sosial dan SDGs", ["Kendali tetap di tangan pengguna (MANUAL, log)", "Tamu hanya melihat; identitas narasumber dijaga", "SDGs 7, 9, 11, 12"], size=14)]})
add({"kind": "content", "title": "Kesimpulan",
     "sub": "JDSS EMS bekerja sebagai proof of concept pada purwarupa dan satu hari uji di rumah",
     "els": (baris_ikon(0.6, 1.6, 12.2, 1, "Dibangun", "Purwarupa PLTS 12 V dengan PCB ESP32, INA226, PZEM-004T, tiga kanal relai, firmware CSTC v2, dan dashboard web ber-MQTT TLS dan Firebase.", h=1.05, size=15)
             + baris_ikon(0.6, 2.85, 12.2, 2, "Terbukti", "Akurasi sensor sesuai target, urutan tambah–lepas dan jeda 6 s pada mode tes, 22 fitur dashboard, dan di rumah: terpangkas 3,2 jam → ±5 menit dengan 0,53 kWh terserap.", h=1.05, size=15)
             + baris_ikon(0.6, 4.1, 12.2, 3, "Masalah nyata tetapi kecil per rumah", "Juli 2026: 36,19 kWh terbuang (5,2 %). Kelayakan ekonomi bergantung pada berapa bulan per tahun berpola seperti Juli.", h=1.05, size=15)
             + baris_ikon(0.6, 5.35, 12.2, 4, "Belum dibuktikan", "Lepas bertingkat 98/90 %, proteksi tegangan rendah di alat, latensi telemetri milidetik, dan uptime 24 jam.", h=1.05, size=15))})
add({"kind": "content", "title": "Hal yang Perlu Diputuskan Bersama Pembimbing",
     "sub": "Agar laporan C-501 konsisten sebelum dikumpulkan",
     "els": [card(0.5, 1.5, 6.05, 1.55, "1  Judul final", ["Sampul dan pengesahan masih [ISI]"], size=15, bullets=False),
             card(6.78, 1.5, 6.05, 1.55, "2  Kriteria payback ≤ 2 th C-251", ["S5 2,4 th dengan C₀ Rp1.369.740: diterima sebagai temuan?"], size=15, bullets=False),
             card(0.5, 3.25, 6.05, 1.55, "3  Before–after", ["Cukup satu hari di rumah, atau ditambah uji beberapa minggu?"], size=15, bullets=False),
             card(6.78, 3.25, 6.05, 1.55, "4  Uji yang belum dilakukan", ["Proteksi, lepas 98/90 %, uptime 24 jam: diuji atau dinyatakan keterbatasan?"], size=15, bullets=False),
             card(0.5, 5.0, 6.05, 1.45, "5  Firmware terpasang", ["Pastikan ESP32 memakai firmware (3) (ts milidetik, pompa 90 %)"], size=15, bullets=False),
             card(6.78, 5.0, 6.05, 1.45, "6  Tanggal pengumpulan", ["Sementara 20 November 2026"], size=15, bullets=False)]})
add({"kind": "content", "title": "Saran Pengembangan",
     "sub": "Dari Bab 7.2",
     "els": (baris_ikon(0.6, 1.55, 6.0, 1, "Uji lapangan beberapa minggu", "dengan pencatatan daya tiap beban untuk indikator C-251")
             + baris_ikon(0.6, 2.55, 6.0, 2, "Perbaiki sambungan aki", "±90 mΩ saat uji; pantau tiap aki (tegangan, arus, suhu)")
             + baris_ikon(0.6, 3.55, 6.0, 3, "Uji pada PLTS off-grid sebenarnya", "misalnya PLTS desa yang surplusnya lebih sering terbuang")
             + baris_ikon(6.8, 1.55, 6.0, 4, "Data aki rumah lebih cepat", "baca inverter lewat port serial, bukan data 5 menit")
             + baris_ikon(6.8, 2.55, 6.0, 5, "Satu meter daya per kanal", "PZEM-004T dengan alamat Modbus berbeda")
             + baris_ikon(6.8, 3.55, 6.0, 6, "Keamanan perangkat lunak", "sertifikat CA, akun & ACL per perangkat")
             + [note(0.5, 4.75, 12.3, 1.6, "Pengembangan logika", "Tenggat layanan per beban, beban oportunistik, kompensasi ambang tegangan terhadap arus dan suhu, pemutusan MANUAL saat data sensor hilang, dan pompa berdaya penuh lewat kontaktor untuk beban > 1 kW.", size=13)])})
add({"kind": "closing", "lines": ["Terima kasih", "JDSS EMS · Kelompok A-02"]})

# ---------------------------------------------------------------- lampiran
add({"kind": "lampiran", "items": ["A1  Perhitungan energi PV terbuang (Metode B)", "A2  Arus kas terdiskonto S5", "A3  Sensitivitas payback S5",
                                     "A4  SoC coulomb counting dan ambang kendali", "A5  Diagram alir CSTC v2", "A6  RAB modul kendali rumah", "A7  Pembagian tugas tim"]})


def eq(*parts, size=17):
    """parts: str atau (str, 'sub'|'sup'); satu paragraf persamaan."""
    runs = []
    for p in parts:
        if isinstance(p, tuple):
            runs.append(R(p[0], **{p[1]: True}))
        else:
            runs.append(R(p))
    return P(runs, after=8)


add({"kind": "content", "title": "A1  Perhitungan Energi PV Terbuang (Metode B)",
     "sub": "Potensi PV saat baterai penuh ditaksir dari profil hari referensi 8 Juli 2026",
     "els": [box(0.5, 1.5, 7.4, 3.3, [
         P([R("1. Faktor skala cuaca hari d", b=True, c=NAVY)], after=4),
         eq("k", ("d", "sub"), " = Σ", ("h=7..12", "sub"), " P̄", ("d", "sub"), "(h) ÷ Σ", ("h=7..12", "sub"), " P", ("ref", "sub"), "(h)"),
         P([R("2. Potensi PV per jam", b=True, c=NAVY)], after=4),
         eq("P", ("potensi,d", "sub"), "(h) = k", ("d", "sub"), " × P", ("ref", "sub"), "(h)"),
         P([R("3. Energi terbuang per hari", b=True, c=NAVY)], after=4),
         eq("E", ("buang,d", "sub"), " = Σ", ("h", "sub"), " (n", ("penuh", "sub"), "/n) × max[0, P", ("potensi,d", "sub"), "(h) − P̄", ("penuh,d", "sub"), "(h)] × 1 jam")],
         size=17, color=DARK, shape="round", fill=CARD, margin=0.18),
         {"t": "table", "x": 8.15, "y": 1.5, "w": 4.65, "colw": [2.55, 2.1], "size": 12.5, "rowh": 0.42, "align": ["l", "r"],
          "rows": [["Besaran (Juli 2026)", "Nilai"], ["Hari baterai penuh", "13 dari 31"], ["Produksi PV terukur", "659,27 kWh"],
                   ["E_buang Metode B", "36,19 kWh"], ["E_buang Metode A", "28,53 kWh"], ["Rata-rata per hari penuh", "36,19 ÷ 13 = 2,78 kWh"],
                   ["Porsi potensi", "36,19 ÷ 695,46 = 5,2 %"]]},
         note(0.5, 5.0, 12.3, 1.45, "Nilai rupiah dan proyeksi",
              ["36,19 kWh × Rp1.444,70 = Rp52.284 per bulan; Juli × 12 = 434 kWh/tahun = Rp627.398/tahun (proyeksi dengan anggapan setiap bulan seperti Juli; diuji pada A3)."], size=13)]})
NPV = [[1, 596045, 0.9434, 562306, -807434], [2, 610856, 0.89, 543660, -263774], [3, 626036, 0.8396, 525632, 261858], [4, 641593, 0.7921, 508202, 770060], [5, 657537, 0.7473, 491350, 1261409], [6, 673876, 0.705, 475056, 1736466], [7, 690622, 0.6651, 459303, 2195769], [8, 707784, 0.6274, 444073, 2639842]]
rp = lambda x: ("−" if x < 0 else "") + f"{abs(x):,}".replace(",", ".")
add({"kind": "content", "title": "A2  Arus Kas Terdiskonto S5",
     "sub": "Asumsi C-251: diskonto r = 6 %, eskalasi tarif g = 3 %, degradasi PV d = 0,5 % per tahun",
     "els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 7.2, "colw": [0.8, 1.7, 1.2, 1.6, 1.9], "size": 12.5, "rowh": 0.4, "align": ["c", "r", "r", "r", "r"],
              "rows": [["t", "C_t (Rp)", "1/(1+r)^t", "PV (Rp)", "Kumulatif (Rp)"], ["0", "−1.369.740", "1,0000", "−1.369.740", "−1.369.740"]]
              + [[str(r[0]), rp(r[1]), f"{r[2]:.4f}".replace(".", ","), rp(r[3]), rp(r[4])] for r in NPV]},
             box(7.95, 1.45, 4.85, 3.6, [
                 P([R("Manfaat bersih tahun pertama", b=True, c=NAVY)], after=3),
                 eq("A = 0,977 × 434 × 1.444,70 − 31.639", size=15), eq("A = Rp581.592/tahun", size=15),
                 P([R("Arus kas tahun ke-t", b=True, c=NAVY)], after=3),
                 eq("C", ("t", "sub"), " = A (1+g)", ("t", "sup"), " (1−d)", ("t", "sup"), size=15),
                 eq("NPV = −C", ("0", "sub"), " + Σ C", ("t", "sub"), " / (1+r)", ("t", "sup"), size=15)], size=15, color=DARK, shape="round", fill=CARD, margin=0.16),
             stat(7.95, 5.2, 1.55, 1.25, "2,64", "jt", "NPV₈"), stat(9.6, 5.2, 1.55, 1.25, "43", "%", "IRR"), stat(11.25, 5.2, 1.55, 1.25, "2,9", "", "B/C")]})
add({"kind": "content", "title": "A3  Sensitivitas Payback S5",
     "sub": "Payback = C₀ ÷ (rasio serap × E_kurtail × tarif − biaya modul)",
     "els": [img("a_02.png", 0.5, 1.45, 6.6, 3.5, border=True),
             {"t": "table", "x": 7.35, "y": 1.45, "w": 5.45, "colw": [2.35, 1.0, 1.25, 0.85], "size": 12.5, "rowh": 0.45, "align": ["l", "r", "r", "r"],
              "rows": [["Skenario", "kWh/th", "Bersih (Rp)", "Payback"],
                       ["2 bulan seperti Juli", "72", "70.566", "19,4 th"], ["3 bulan seperti Juli", "109", "121.669", "11,3 th"],
                       ["6 bulan seperti Juli", "217", "274.976", "5,0 th"], ["12 bulan, Metode A", "342", "451.871", "3,0 th"],
                       [{"t": "12 bulan, Metode B", "b": True}, {"t": "434", "b": True}, {"t": "581.592", "b": True}, {"t": "2,4 th", "b": True}]]},
             box(0.5, 5.1, 12.3, 1.35, [
                 P([R("Batas kritis: ", b=True, c=NAVY), R("E_kritis = [(C₀/n + O) / tarif] / rasio serap.  Payback ≤ 8 th (umur modul): (1.369.740/8 + 31.639) / 1.444,70 / 0,977 ≈ 144 kWh/th ≈ 4,0 bulan seperti Juli.  Payback ≤ 2 th (kriteria C-251): ≈ 507 kWh/th, lebih dari 12 bulan seperti Juli.")])],
                 size=14, color=DARK, shape="round", fill=CARD, margin=0.16)]})
add({"kind": "content", "title": "A4  SoC Coulomb Counting dan Ambang Kendali",
     "sub": "Konstanta firmware 18 November 2026 (aki 3 × 9 Ah = 27 Ah)",
     "els": [box(0.5, 1.5, 6.1, 4.95, [
         P([R("SoC dari integrasi arus INA226", b=True, c=NAVY)], after=4),
         eq("SoC(t) = SoC(t", ("0", "sub"), ") + (100 % / C", ("n", "sub"), ") ∫ η I dt", size=16),
         P("η = efisiensi coulomb saat mengisi; η = 1 saat mengosongkan.", after=10),
         P([R("Sinkron penuh (titik acuan)", b=True, c=NAVY)], after=4),
         eq("V", ("f", "sub"), " ≥ V", ("float", "sub"), " − 0,1 = 13,5 V  dan  |I| ≤ 0,02 C", ("n", "sub"), " = 0,54 A", size=15),
         P("bertahan 3 menit → SoC = 100 %, status PENUH.", after=10),
         P([R("Tegangan terfilter (EMA)", b=True, c=NAVY)], after=4),
         eq("V", ("f", "sub"), "[k] = V", ("f", "sub"), "[k−1] + α (V[k] − V", ("f", "sub"), "[k−1]),  α = 0,3 (τ ≈ 5,6 s)", size=15)],
         size=14, color=DARK, shape="round", fill=CARD, margin=0.18),
         {"t": "table", "x": 6.85, "y": 1.5, "w": 5.95, "colw": [2.6, 3.35], "size": 12.5, "rowh": 0.46,
          "rows": [["Aturan", "Syarat"], ["Tambah kanal", "PENUH dan V_f ≥ 13,5 V selama 60 s"], ["Lepas LED, pemanas", "SoC < 98 % selama 6 s"],
                   ["Lepas pompa", "SoC < 90 % atau V_f < 12,7 V"], ["Kunci tambah", "10 menit setelah pelepasan"],
                   ["Proteksi AUTO", "V ≤ 11,9 V atau SoC < 50 % (6 s)"], ["Pulih", "V ≥ 12,2 V dan SoC ≥ 55 % (60 s)"], ["Putus MANUAL", "V ≤ 11,5 V selama 20 s"]]},
         note(6.85, 5.35, 5.95, 1.1, None, "Jatah 98 → 90 %: 0,08 × 27 Ah ≈ 2,2 Ah → pompa ±1,1 A ≈ 2 jam; pompa + pemanas ±7,6 A ≈ 17 menit.", size=12.5)]})
add({"kind": "content", "title": "A5  Diagram Alir CSTC v2",
     "sub": "Satu siklus kendali setiap 2 s pada firmware JDSS EMS",
     "els": [img("z_02.png", 0.5, 1.4, 7.6, 5.15, border=True),
             card(8.35, 1.4, 4.45, 5.15, "Urutan dalam satu siklus", ["Baca INA226 (V, I) dan PZEM-004T", "Perbarui SoC dan filter EMA", "Cek proteksi tegangan rendah", "Cek sinkron penuh (titik acuan SoC)", "Lepas kanal AUTO bila syarat turun terpenuhi", "Tambah kanal berikutnya bila PENUH dan masa jeda selesai", "Kirim telemetri MQTT; riwayat Firebase tiap 60 s"], size=13)]})
add({"kind": "content", "title": "A6  RAB Modul Kendali Rumah",
     "sub": "Harga beli komponen purwarupa (RAB asli) dan harga pasar November 2026; tanpa panel, aki, inverter, dan beban",
     "els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 12.3, "colw": [5.3, 0.8, 1.6, 1.7, 2.9], "size": 12, "rowh": 0.36, "align": ["l", "c", "r", "r", "l"],
              "rows": [["Komponen", "Qty", "Satuan (Rp)", "Total (Rp)", "Sumber"],
                       ["ESP32 DevKitC V4", "1", "80.000", "80.000", "RAB asli no. 84"], ["PCB 6 × 10 cm Spectra", "1", "182.000", "182.000", "RAB asli no. 82"],
                       ["LM1117 3,3 V; pin header; KF301; spacer; kabel USB", "–", "–", "46.900", "RAB asli no. 37–41, 90"],
                       ["Modul relai 4 kanal", "1", "25.000", "25.000", "RAB asli no. 85"], ["PZEM-004T dengan CT", "1", "140.000", "140.000", "RAB asli no. 89"],
                       ["Sensor DC PZEM-017 + shunt (bus 48 V)", "1", "287.200", "287.200", "harga pasar"], ["Kontaktor 25 A koil 220 V", "1", "387.300", "387.300", "harga pasar"],
                       ["Sekring, rumah sekring, terminal block, jumper", "–", "–", "52.000", "RAB asli no. 16, 42–44, 87"],
                       ["Box panel indoor PD 40 × 30 × 18", "1", "169.340", "169.340", "RAB asli no. 2"],
                       [{"t": "Total", "b": True}, "", "", {"t": "1.369.740", "b": True}, {"t": "tanpa PZEM-017: 1.082.540", "b": True}]]}]})
add({"kind": "content", "title": "A7  Pembagian Tugas Tim",
     "sub": "Sesuai dokumen Pembagian Penulisan Laporan C501 (13 November 2026)",
     "els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 12.3, "colw": [2.5, 3.0, 1.5, 5.3], "size": 12, "rowh": 0.95,
              "rows": [["Anggota", "Peran di proyek", "PIC bab", "Bagian yang ditulis"],
                       ["Zhafran Cikal Pinandito (ketua)", "IoT, komunikasi, firmware CSTC", "Bab 3, 7", "1.1 pembuka, 1.1.2; teori ESP32/MQTT; Bab 3 kendali & komunikasi; 4.3 firmware; uji CSTC, latensi, uptime; Bab 7"],
                       ["Aisya Rahma Noor Haqiqoh", "Dashboard web, RAB, alternatif solusi", "Bab 4, Lampiran", "1.5–1.5.5; teori & Bab 3 penyimpanan/dashboard; 4.3 dashboard; 4.4 RAB; uji dashboard; kompilasi LaTeX"],
                       ["Ivan De Guru", "Fisik alat, IoT bersama Zhafran", "Bab 2, 5", "1.1.1, 1.1.3; teori PLTS, aki, sensor; Bab 3 pengukuran; 4.3 hardware; uji perangkat keras; 5.2"],
                       ["Heikmal Imana Mutawali", "PCB, diagram blok, flowchart", "Bab 1, 6", "1.2–1.4, 1.5.6–1.5.7; Bab 3 tanpa peramalan; 4.1–4.2; 4.3 arsitektur & PCB; Bab 6; Intisari"]]}]})

# spasi tak-terputus antara angka dan satuan (agar "11,5 V" tidak terpisah baris)
import re as _re
def _nbsp(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == "t" and isinstance(v, str):
                o[k] = _re.sub(r"(\d) (V|A|%|s|Ah|W|kW|kWh|jam|menit|hari|th)(?![A-Za-z])", lambda m: m.group(1) + chr(160) + m.group(2), v)
            else:
                _nbsp(v)
    elif isinstance(o, list):
        for x in o:
            _nbsp(x)
_nbsp(S)

deck = {"template": os.path.join(W, "tpl", "template.pptx"), "out": os.path.join(W, "Presentasi_C501_A-02.pptx"),
        "font": "Quattrocento Sans", "agenda": AGENDA, "slides": S}
json.dump(deck, open(os.path.join(W, "deck.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(S), "slide")
