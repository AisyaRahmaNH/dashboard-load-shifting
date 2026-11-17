"""Membuat panduan screenshot uji ESP32 (contoh saat alat offline + ilustrasi) -> index.html di folder ini.

Sumber gambar: tangkapan panel browser 17 Nov 2026 (folder tool-results sesi Claude, disalin ke contoh/ saat pertama
dijalankan) dan gambar laporan di ../gambar/. Kotak merah = bagian yang harus terlihat di screenshot asli.
Jalankan dari folder ini: python buat_panduan.py
"""
import glob, html, json, os, shutil
from PIL import Image, ImageDraw, ImageFont

SINI = os.path.dirname(os.path.abspath(__file__))
SUMBER = r"C:/Users/aisya/.claude/projects/C--capstone/a2be2cce-82d7-4da6-adae-3576e587b7fb/tool-results/"
MENTAH = os.path.join(SINI, "mentah")      # tangkapan asli (tanpa tanda)
OUT = os.path.join(SINI, "contoh")         # gambar bertanda untuk panduan
os.makedirs(MENTAH, exist_ok=True); os.makedirs(OUT, exist_ok=True)

TANGKAPAN = {  # nama -> id tangkapan panel browser (viewport 1280 px, gambar 800 px -> skala 0,625)
    "beranda_atas": "r8bz7q", "beranda_bawah": "surns2", "beranda_history": "8806t2", "beranda_gelap": "kzq350",
    "beranda_ponsel": "i4qq1l", "kontrol": "13kvcn", "riwayat_atas": "iwnw13", "riwayat_energi": "yw6wkf",
    "riwayat_log": "6oe74i", "rumah": "7p64n0", "simulasi": "pzrf6x", "dc_closeup": "jtdr59",
}
for nama, i in TANGKAPAN.items():
    tujuan = os.path.join(MENTAH, nama + ".jpg")
    if not os.path.exists(tujuan):
        shutil.copy(glob.glob(SUMBER + f"*{i}.*")[0], tujuan)
for nama, f in {"login": "as_login.png", "pengaturan": "as_pengaturan.png"}.items():
    shutil.copy(os.path.join(SINI, "..", "gambar", f), os.path.join(MENTAH, nama + ".png"))
FOTO_BOX = r"C:/Users/aisya/AppData/Local/Temp/claude/bb339dcf0a17b127/a2be2cce-82d7-4da6-adae-3576e587b7fb/scratchpad/x/LaTeX_IvanDraft/LaTeX_Ivan (Draft)/fig/iv_foto_tampak_dalam.jpeg"
if os.path.exists(FOTO_BOX):
    Image.open(FOTO_BOX).convert("RGB").resize((600, 800)).save(os.path.join(MENTAH, "foto_box.jpg"), quality=88)


def font(n, mono=False, tebal=False):
    calon = (["consola.ttf", "cour.ttf"] if mono else (["arialbd.ttf"] if tebal else ["arial.ttf"]))
    for c in calon:
        try:
            return ImageFont.truetype(c, n)
        except OSError:
            pass
    return ImageFont.load_default()


MERAH = (220, 30, 30)


def tandai(nama_mentah, keluar, kotak, skala=0.625, ilustrasi=None):
    """kotak: list (x0, y0, x1, y1, label) dalam px CSS (dikali skala) atau px gambar bila skala=1."""
    p = glob.glob(os.path.join(MENTAH, nama_mentah + ".*"))[0]
    im = Image.open(p).convert("RGB")
    d = ImageDraw.Draw(im)
    f = font(15, tebal=True)
    for n, (x0, y0, x1, y1, label) in enumerate(kotak, 1):
        a = [round(v * skala) for v in (x0, y0, x1, y1)]
        a[0], a[1] = max(a[0], 2), max(a[1], 2)
        a[2], a[3] = min(a[2], im.width - 3), min(a[3], im.height - 3)
        d.rectangle(a, outline=MERAH, width=4)
        if label:
            tw = d.textlength(label, font=f)
            lx = min(a[0], im.width - tw - 14)
            ly = a[1] - 24 if a[1] > 30 else a[1] + 4   # di atas kotak; bila mepet atas, di dalam kotak
            lx = lx if a[1] > 30 else lx + 4
            d.rectangle([lx, ly, lx + tw + 12, ly + 22], fill=MERAH)
            d.text((lx + 6, ly + 3), label, fill="white", font=f)
    if ilustrasi:
        d.rectangle([0, 0, im.width, 26], fill=(255, 237, 160))
        d.text((8, 5), ilustrasi, fill=(90, 60, 0), font=font(14, tebal=True))
    im.save(os.path.join(OUT, keluar + ".png"))


def layar_teks(keluar, judul, baris, lebar=860, sorot=()):
    """Ilustrasi jendela (Serial Monitor dsb.) berisi teks; baris berindeks di `sorot` diberi kotak merah."""
    f, fj = font(15, mono=True), font(15, tebal=True)
    tinggi = 70 + 24 * len(baris) + 20
    im = Image.new("RGB", (lebar, tinggi), (250, 250, 250))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, lebar, 30], fill=(255, 237, 160))
    d.text((10, 7), "ILUSTRASI (bukan tangkapan asli): " + judul, fill=(90, 60, 0), font=fj)
    d.rectangle([10, 40, lebar - 10, tinggi - 10], outline=(180, 180, 180), fill="white")
    for k, t in enumerate(baris):
        y = 52 + 24 * k
        d.text((22, y), t, fill=(30, 30, 30), font=f)
        if k in sorot:
            d.rectangle([16, y - 3, lebar - 16, y + 20], outline=MERAH, width=3)
    im.save(os.path.join(OUT, keluar + ".png"))


def tabel_gambar(keluar, judul, kepala, isi, lebar_kol):
    f, fj = font(14), font(14, tebal=True)
    lebar = sum(lebar_kol) + 20
    tinggi = 40 + 26 * (len(isi) + 1) + 20
    im = Image.new("RGB", (lebar, tinggi), "white")
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, lebar, 30], fill=(255, 237, 160))
    d.text((10, 7), "ILUSTRASI (bukan tangkapan asli): " + judul, fill=(90, 60, 0), font=fj)
    y = 40
    for r, baris in enumerate([kepala] + isi):
        x = 10
        for c, t in enumerate(baris):
            d.rectangle([x, y, x + lebar_kol[c], y + 26], outline=(190, 190, 190), fill=(226, 239, 218) if r == 0 else "white")
            d.text((x + 5, y + 5), t, fill="black", font=fj if r == 0 else f)
            x += lebar_kol[c]
        y += 26
    im.save(os.path.join(OUT, keluar + ".png"))


# ---------------- gambar bertanda (kotak dalam px CSS viewport 1280) ----------------
tandai("beranda_atas", "B1", [(38, 231, 1227, 400, "harus berisi angka, tanpa lapisan abu 'Alat terputus'"),
                              (1150, 52, 1245, 78, "harus 'Online'"), (38, 415, 826, 853, "alur energi bergerak")])
tandai("beranda_bawah", "B2", [(26, 18, 1252, 333, "Pengukuran Listrik: sisi DC dan sisi AC berisi angka"),
                               (26, 345, 1252, 752, "grafik Realtime 30 menit sudah bergaris")])
tandai("kontrol", "B3", [(26, 200, 1254, 447, "tiga kartu kanal jelas (tidak abu-abu)")])
tandai("riwayat_atas", "B4", [(26, 349, 1239, 640, "grafik tegangan & arus harus bergaris"), (40, 690, 1185, 778, "timeline CH1-CH3 (hijau = relai ON)")])
tandai("pengaturan", "B5", [(25, 625, 1243, 850, "salah satu langkah 1-3 berlabel AKTIF (bukan langkah 4)")], skala=1)
tandai("rumah", "B6", [(26, 225, 1240, 860, "grafik rata-rata beban & aki")])
tandai("simulasi", "B7", [(52, 208, 152, 257, "tekan Putar"), (60, 400, 1225, 860, "grafik PV, beban, SoC")])
tandai("login", "C1", [(285, 236, 515, 316, "pesan galat muncul di sekitar sini")], skala=1)
tandai("kontrol", "C2", [(26, 200, 423, 447, "CH1 Pompa"), (175, 305, 290, 355, "MANUAL ON")])
tandai("beranda_atas", "C3", [(840, 231, 1227, 400, "Beban Saat Ini = daya pompa (W)")])
tandai("kontrol", "C4", [(58, 305, 175, 355, "AUTO")])
tandai("riwayat_log", "C5", [(26, 325, 1239, 524, "baris MANUAL ON / Kembali ke AUTO + nama + jam")])
tandai("riwayat_log", "C6", [(562, 340, 757, 390, "Unduh CSV")])
tandai("kontrol", "C7", [(26, 140, 960, 195, "akun tamu: muncul tulisan 'Mode lihat saja' di sini")],
       ilustrasi="Contoh posisi saja: akun tamu menampilkan pita 'Mode lihat saja' dan tombol nonaktif")
tandai("beranda_atas", "C8", [(26, 222, 1240, 860, "lapisan 'Alat terputus' (catat berapa detik sampai muncul)")])
tandai("beranda_history", "C9", [(1005, 132, 1100, 167, "History"), (26, 216, 1240, 312, "spanduk biru + tanggal")])
tandai("pengaturan", "C10a", [(25, 435, 1243, 605, "ubah tarif lalu Simpan")], skala=1)
tandai("beranda_atas", "C10b", [(840, 415, 1227, 600, "angka Rp ikut berubah")])
tandai("beranda_ponsel", "C11", [(268, 8, 364, 50, "menu jadi tombol Menu")], skala=1)
tandai("beranda_gelap", "C12", [])
tandai("beranda_atas", "D1", [(26, 182, 1240, 226, "banner MERAH proteksi muncul di sini (kartu terdorong ke bawah)"),
                              (38, 231, 1227, 400, "")])
tandai("kontrol", "D2", [(442, 200, 838, 447, "CH2: tekan MANUAL ON -> tetap RELAI OFF")])
tandai("riwayat_atas", "E1", [(253, 197, 336, 235, "Kustom"), (40, 690, 1185, 778, "hari EMS mati: timeline KOSONG")])
tandai("riwayat_atas", "E2", [(253, 197, 336, 235, "Kustom"), (40, 690, 1185, 778, "hari EMS aktif: ada blok HIJAU")])
tandai("riwayat_log", "E3", [(26, 325, 1239, 524, "baris AUTO ON / AUTO OFF + jam")])
tandai("riwayat_energi", "E4", [(38, 75, 1227, 743, "Energi Teralihkan per Hari (pilih '7 hari' di atas)")])
tandai("beranda_atas", "E5", [(840, 415, 1227, 853, "Energi dialihkan (Wh), estimasi hemat (Rp), x dan lama nyala")])
tandai("dc_closeup", "F2_dashboard", [(50, 88, 765, 378, "INI kartu Pengukuran Listrik sisi DC")], skala=1)
if os.path.exists(os.path.join(MENTAH, "foto_box.jpg")):
    tandai("foto_box", "F2_lokasi_pzem015", [(390, 285, 530, 390, "PZEM-015 (layarnya di sisi LUAR pintu)")], skala=1)

# ---------------- ilustrasi ----------------
layar_teks("A1", "Serial Monitor setelah upload firmware (115200 baud)", [
    "[WiFi] Connect ke <nama WiFi> .....",
    "[WiFi] Connected. IP: 192.168.x.x",
    "[MQTT] Catatan: sertifikat CA EMQX belum dipasang -> TLS tanpa verifikasi (cukup untuk uji).",
    "[MQTT] Connecting ke <broker>:8883 (TLS) sebagai esp32-a02-xxxx ... OK",
    "[MQTT] Subscribed: lsh/a02-demo/config, lsh/a02-demo/cmd/+",
    "[FB] Login OK. Rumah: rumah1",
    "[SOC] SoC 93.0 % (25.11 dari 27.0 Ah efektif)",
], sorot=(4, 5))
layar_teks("A2", "Serial Monitor 2-3 menit kemudian", [
    "[SOC] SoC 93.1 % (25.13 dari 27.0 Ah efektif)",
    "[FB] Riwayat tersimpan.",
    "[SOC] SoC 93.2 % (25.16 dari 27.0 Ah efektif)",
    "[FB] Riwayat tersimpan.",
    "(TIDAK boleh ada: [FB] Gagal menyimpan riwayat (HTTP 401/403).)",
], sorot=(1, 3))
layar_teks("A3", "Firebase Console > Realtime Database > Data", [
    "rumah",
    "  rumah1",
    "    telemetri",
    "      2026-11-20",
    "        1795156860",
    "          ac_kwh: 0.412      ac_n: 30      ac_w: 31.6",
    "          ch1: true   ch2: false   ch3: false   m1: \"AUTO\" ...",
    "          on1: 1   on2: 0   on3: 0      proteksi: false",
    "          i: 1.2   p: 15.8   soc: 99.1   v: 13.52   limit: true",
], lebar=760, sorot=(5, 7))
layar_teks("D1_serial", "Serial Monitor saat proteksi aktif", [
    "[PROTEKSI] AKTIF: V 12.55 V (ambang 12.60 V), SoC 96.0 % (ambang 50 %) -> semua kanal OFF, perintah MANUAL ON ditahan.",
], lebar=1100, sorot=(0,))
layar_teks("D2_serial", "Serial Monitor saat MANUAL ON ditekan selama proteksi", [
    "[CMD] ch2 (Pemanas) -> MANUAL ON (ditahan: proteksi tegangan rendah aktif)",
], lebar=760, sorot=(0,))
layar_teks("D3", "Serial Monitor saat proteksi selesai (setelah protV kembali 11,9 V)", [
    "[PROTEKSI] SELESAI: V 12.55 V >= 12.40 V, SoC 96.0 % -> kanal MANUAL yang diminta ON dinyalakan lagi.",
], lebar=1000, sorot=(0,))
layar_teks("D_mqttx", "MQTTX Web: kirim pengaturan protV", [
    "Connection : broker EMQX (akun DASHBOARD), port 8084, SSL/TLS ON",
    "Topic      : lsh/a02-demo/config",
    "QoS        : 1          Retain : OFF",
    "Payload    : {\"protV\":12.6}         -> tombol Kirim (ikon pesawat)",
    "",
    "Selesai uji: kirim lagi {\"protV\":11.9} ke topik yang sama",
], lebar=760, sorot=(1, 3))
layar_teks("F1", "Serial Monitor setelah 24 jam", [
    "... (gulir ke atas: TIDAK ada baris [WiFi] Connect / boot ulang setelah jam mulai)",
    "[FB] Riwayat tersimpan.",
    "[SOC] SoC 88.4 % (23.87 dari 27.0 Ah efektif)",
    "Catat: jam mulai, jam selesai, jumlah catatan riwayat di Firebase hari itu (ideal 1.440)",
], lebar=820, sorot=(0,))
# ---- alternatif tanpa Serial Monitor (EMQX Console, MQTTX Web, Firebase) ----
tabel_gambar("G1_emqx", "EMQX Console > deployment lsh-a02 > Monitoring > Clients",
             ["Client ID", "Username", "Status", "IP", "Terhubung sejak"],
             [["esp32-a02-1a2b3c", "esp32-a02", "Connected", "182.x.x.x", "2026-11-20 09:02"],
              ["dashboard-xxxx", "dashboard-a02", "Connected", "36.x.x.x", "2026-11-20 09:05"]],
             [190, 140, 110, 110, 170])
layar_teks("G2_mqttx_online", "MQTTX Web, subscribe lsh/a02-demo/# (akun dashboard-a02)", [
    "Topic: lsh/a02-demo/online                     QoS 1  Retain",
    "  1",
    "Topic: lsh/a02-demo/telemetri                  QoS 0      (muncul tiap ±2 detik)",
    '  {"v":13.52,"i":0.84,"p":11.4,"soc":99.1,"ac_w":31.6,"limit":true,...}',
    "Topic: lsh/a02-demo/telemetri                  QoS 0",
    '  {"v":13.51,"i":0.82,"p":11.1,"soc":99.1,"ac_w":31.4,"limit":true,...}',
], lebar=880, sorot=(1, 2))
layar_teks("G4_mqttx_proteksi", "MQTTX Web saat uji proteksi", [
    "Topic: lsh/a02-demo/status                     QoS 1  Retain",
    '  {"ch1":{"mode":"MANUAL","on":false,"want":true},"ch2":{"mode":"AUTO","on":false},',
    '   "ch3":{"mode":"AUTO","on":false},"proteksi":true}',
    "",
    "-> \"proteksi\":true      = pengganti [PROTEKSI] AKTIF   (D1)",
    "-> \"want\":true, \"on\":false = perintah MANUAL ON ditahan (D2)",
], lebar=880, sorot=(1, 2))
layar_teks("G3_firebase", "Firebase Console > rumah > rumah1 > telemetri > tanggal hari ini (muat ulang tiap menit)", [
    "telemetri",
    "  2026-11-20",
    "    1795145520   {...}",
    "    1795145580   {...}",
    "    1795145640   {...}      <- catatan baru tiap 60 detik",
    "    1795145700   {...}",
], lebar=880, sorot=(4,))
tabel_gambar("C6_excel", "CSV log kejadian dibuka di Excel", ["Waktu", "Kanal", "Kejadian", "Sumber"],
             [["20/11/2026 10:15:02", "CH1 Pompa", "MANUAL ON", "Pengguna (Aisya)"],
              ["20/11/2026 10:17:40", "CH1 Pompa", "Kembali ke AUTO", "Pengguna (Aisya)"],
              ["20/11/2026 12:41:10", "CH1 Pompa", "AUTO ON", "Otomatis"]], [190, 120, 160, 170])

# ---------------- daftar panduan ----------------
G = lambda *n: [f"contoh/{x}.png" for x in n]
DAFTAR = [
    ("A. Persiapan alat (sekali, setelah firmware baru di-upload)", [
        ("A1_serial_boot.png", "Serial Monitor setelah upload, tunggu ±1 menit (tidak bisa? pakai G1/G2)", "Baris MQTT Subscribed dan [FB] Login OK", G("A1"), "5.1.10 fitur 18"),
        ("A2_serial_riwayat.png", "Tunggu 2-3 menit (tidak bisa? pakai G3)", "[FB] Riwayat tersimpan. tiap menit, tanpa HTTP 401/403", G("A2"), "5.1.10 fitur 18"),
        ("A3_firebase_kunci_baru.png", "Firebase Console > Realtime Database > Data > rumah > rumah1 > telemetri > tanggal hari ini > buka 1 catatan", "Kunci ac_w, ac_kwh, ac_n, on1-on3, proteksi", G("A3"), "4.3.5.3, 5.1.10 fitur 18"),
    ]),
    ("B. Tampilan tiap halaman (alat ONLINE, siang, aki mengisi)", [
        ("B1_beranda_atas.png", "Beranda, posisi paling atas", "Kartu sensor berisi angka, status Online, alur energi bergerak", G("B1"), "Gambar 4.5"),
        ("B2_beranda_bawah.png", "Beranda, gulir ke bawah", "Pengukuran Listrik (DC + AC) dan grafik Realtime 30 menit", G("B2"), "Gambar baru 4.3.5.4"),
        ("B3_kontrol_online.png", "Kontrol Beban", "Tiga kartu kanal jelas", G("B3"), "Gambar 4.7"),
        ("B4_riwayat_berisi.png", "Riwayat Data > Hari ini, sore hari", "Grafik bergaris + timeline kanal", G("B4"), "Gambar 4.6"),
        ("B5_pengaturan_status.png", "Pengaturan > Status Logika (SoC)", "Langkah 1/2/3 berlabel AKTIF", G("B5"), "Gambar 4.8"),
        ("B6_rumah.png (opsional)", "Menu Rumah 4,95 kWp", "Grafik beban & aki rumah", G("B6"), "4.3.5.5"),
        ("B7_simulasi_cara_kerja.png (opsional)", "Simulasi Beban > Simulasi Cara Kerja Alat > Putar sampai siang", "Beban menyala bertahap di grafik", G("B7"), "4.3.5.7"),
    ]),
    ("C. Uji fungsionalitas dashboard (Tabel 5.1)", [
        ("C1_login_salah.png", "Keluar, login dengan password salah", "Pesan galat Bahasa Indonesia", G("C1"), "fitur 1"),
        ("C2_manual_on.png", "Kontrol Beban > CH1 > MANUAL ON", "CH1: RELAI ON, mode MANUAL", G("C2"), "fitur 9"),
        ("C3_manual_beranda.png", "Langsung buka Beranda", "Beban Saat Ini = daya pompa (W)", G("C3"), "fitur 9"),
        ("C4_kembali_auto.png", "Kontrol Beban > CH1 > AUTO", "Mode kembali AUTO", G("C4"), "fitur 10"),
        ("C5_log_kejadian.png", "Riwayat Data > Log Kejadian", "Baris MANUAL ON dan Kembali ke AUTO", G("C5"), "fitur 9, 14"),
        ("C6_unduh_csv_excel.png", "Riwayat Data > Unduh CSV > buka di Excel", "Kolom rapi di Excel", G("C6", "C6_excel"), "fitur 14"),
        ("C7_tamu.png", "Login akun tamu (Juri Expo) > Kontrol Beban", "Pita 'Mode lihat saja', tombol nonaktif", G("C7"), "fitur 11"),
        ("C8_alat_terputus.png", "Login admin, cabut F4/USB ESP32, catat jam", "Lapisan 'Alat terputus' (contoh ini persis kondisinya)", G("C8"), "fitur 7"),
        ("C9_history.png", "Nyalakan lagi > Beranda > History > pilih tanggal", "Spanduk biru mode History", G("C9"), "fitur 8"),
        ("C10_tarif.png", "Pengaturan > ubah tarif > Simpan > Beranda. Kembalikan ke 1444,7 setelahnya", "Rp di Ringkasan berubah", G("C10a", "C10b"), "fitur 15"),
        ("C11_ponsel.png", "Buka dashboard di HP", "Tampilan tidak terpotong, ada tombol Menu", G("C11"), "fitur 21"),
        ("C12_mode_gelap.png", "Klik tombol Gelap (kanan atas)", "Mode gelap terbaca jelas", G("C12"), "fitur 21"),
    ]),
    ("D. Uji proteksi tegangan rendah (fitur 6 & 12, uji K6)", [
        ("(persiapan, tidak perlu disimpan)", "MQTTX Web: kirim {\"protV\":12.6} ke lsh/a02-demo/config", "Lihat ilustrasi", G("D_mqttx"), "-"),
        ("D1_proteksi_aktif.png", "CH1 MANUAL ON dulu, lalu kirim protV 12.6, tunggu ±12 s", "Banner merah, semua relai OFF", G("D1"), "fitur 6"),
        ("D1_serial.png", "Serial Monitor saat itu (tidak bisa? pakai G4)", "[PROTEKSI] AKTIF", G("D1_serial"), "fitur 6"),
        ("D2_manual_ditahan.png", "Selama proteksi, CH2 MANUAL ON", "CH2 tetap RELAI OFF + Serial 'ditahan' (atau G4)", G("D2", "D2_serial"), "fitur 12"),
        ("D3_proteksi_selesai.png", "Kirim protV 11.9, tunggu ±1 menit", "Banner hilang + [PROTEKSI] SELESAI", G("D3"), "fitur 6"),
    ]),
    ("E. Uji before-after (5.1.11). Hari 1 semua MANUAL OFF, hari 2 semua AUTO", [
        ("E1_riwayat_hari_mati.png", "Malam hari 1 > Riwayat Data > Kustom > tanggal hari 1", "Timeline CH1-CH3 kosong", G("E1"), "5.1.11"),
        ("E2_riwayat_hari_aktif.png", "Malam hari 2 > Riwayat Data > tanggal hari 2", "Timeline ada blok hijau", G("E2"), "5.1.11"),
        ("E3_log_hari_aktif.png", "Sama, gulir ke Log Kejadian", "AUTO ON / AUTO OFF", G("E3"), "5.1.11"),
        ("E4_energi_teralihkan.png", "Riwayat Data > 7 hari", "Energi Teralihkan per Hari (Wh)", G("E4"), "5.1.11"),
        ("E5_ringkasan_hari_aktif.png", "Sore hari 2 > Beranda", "Ringkasan Hari Ini berisi Wh dan Rp", G("E5"), "5.1.11"),
        ("telemetri-<tanggal>.json  x2", "Firebase Console > telemetri > tanggal > titik tiga > Export JSON (hari 1 dan hari 2)", "Lihat contoh file di folder data-uji/contoh", [], "5.1.11 (tabel & grafik)"),
    ]),
    ("G. Alternatif bila Serial Monitor tidak bisa dilihat dari laptopmu (pengganti A1, A2, D1_serial, D2 Serial)", [
        ("G1_emqx_client.png", "EMQX Console > deployment lsh-a02 > Monitoring > Clients (lewati bila menu ini tidak ada)", "Client ID esp32-a02-... berstatus Connected", G("G1_emqx"), "pengganti A1"),
        ("G2_mqttx_online.png", "MQTTX Web > New Connection (wss, port 8084, path /mqtt, akun dashboard-a02) > Subscribe lsh/a02-demo/#. JANGAN mengirim pesan ke telemetri/status", "online = 1 dan telemetri muncul tiap ±2 detik", G("G2_mqttx_online"), "pengganti A1"),
        ("G3_firebase_bertambah.png", "Firebase Console > telemetri > tanggal hari ini, muat ulang tiap menit", "Jumlah catatan bertambah 1 tiap menit", G("G3_firebase"), "pengganti A2"),
        ("G4_mqttx_proteksi.png", "MQTTX Web tetap tersambung selama uji proteksi (bagian D)", "status: proteksi true; kanal yang ditekan MANUAL ON: want true, on false", G("G4_mqttx_proteksi"), "pengganti D1_serial dan Serial D2"),
    ]),
    ("F. Tambahan untuk anggota lain (opsional)", [
        ("F1_serial_24jam.png", "Serial Monitor setelah ≥ 24 jam", "Tidak ada boot ulang", G("F1"), "5.1.9 (Zhafran)"),
        ("F2_pzem015_vs_dashboard.png", "Foto layar PZEM-015 dari DEPAN pintu box + screenshot kartu Pengukuran Listrik sisi DC pada menit yang sama", "Dua angka tegangan & arus bisa dibandingkan", G("F2_lokasi_pzem015", "F2_dashboard"), "5.1.1 (Ivan)"),
    ]),
]

bag = []
for judul, item in DAFTAR:
    bag.append(f"<h2>{html.escape(judul)}</h2>")
    for nama, kapan, harus, gambar, dipakai in item:
        imgs = "".join(f'<a href="{g}" target="_blank"><img src="{g}" alt="contoh {html.escape(nama)}"></a>' for g in gambar if os.path.exists(os.path.join(SINI, g)))
        bag.append(f"""<div class="item"><div class="teks"><label><input type="checkbox"> <code>{html.escape(nama)}</code></label>
<p><b>Kapan / cara:</b> {html.escape(kapan)}</p><p><b>Harus terlihat:</b> {html.escape(harus)}</p><p class="kecil">Dipakai di: {html.escape(dipakai)}</p></div>
<div class="gbr">{imgs or '<p class="kecil">(file data, bukan gambar)</p>'}</div></div>""")

halaman = f"""<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Panduan screenshot uji ESP32 · C-501 Aisya</title>
<style>
body{{font-family:Segoe UI,Arial,sans-serif;max-width:1200px;margin:24px auto;padding:0 16px;color:#1e293b;line-height:1.5}}
h1{{margin-bottom:4px}} h2{{margin-top:36px;border-bottom:2px solid #1976d2;padding-bottom:4px}}
.catatan{{background:#fff4cc;border:1px solid #e0c060;padding:10px 14px;border-radius:6px}}
.item{{display:grid;grid-template-columns:330px 1fr;gap:16px;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:12px 0;break-inside:avoid}}
.gbr img{{max-width:100%;border:1px solid #cbd5e1;border-radius:4px;margin-bottom:6px;display:block}}
.gbr{{display:grid;gap:8px}} code{{background:#eef2f7;padding:1px 5px;border-radius:4px}} .kecil{{color:#64748b;font-size:13px}}
@media(max-width:800px){{.item{{grid-template-columns:1fr}}}}
</style></head><body>
<h1>Panduan screenshot uji ESP32 asli</h1>
<p class="kecil">Laporan C-501 bagian Aisya · contoh dibuat 17 Nov 2026 saat alat <b>offline</b>; ganti semuanya dengan screenshot saat alat online.</p>
<div class="catatan"><b>Cara membaca:</b> kotak <b style="color:#dc1e1e">merah</b> = bagian yang harus terlihat di screenshot aslimu.
Gambar berpita kuning bertulisan <b>ILUSTRASI</b> adalah gambaran isi layar (Serial Monitor, Firebase, MQTTX, Excel) yang tidak bisa dipotret dari dashboard; angkanya contoh, bukan data asli.
Simpan screenshot aslimu di <code>laporan/c501-aisya/gambar/uji/</code> dengan nama file persis seperti tertulis. Cara memotret: Chrome biasa, F11, zoom 100 %, <b>Win + Shift + S</b>.
Klik gambar untuk memperbesar. Centang kotak di kiri bila sudah.</div>
{''.join(bag)}
</body></html>"""
open(os.path.join(SINI, "index.html"), "w", encoding="utf-8").write(halaman)

import base64, io, re
def sematkan(m):
    im = Image.open(os.path.join(SINI, m.group(1))).convert("RGB")
    b = io.BytesIO(); im.save(b, "JPEG", quality=82)
    return 'src="data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode() + '"'
satu = re.sub(r'src="(contoh/[^"]+)"', sematkan, halaman)
satu = re.sub(r'<a href="contoh/[^"]+" target="_blank">', "<a>", satu)
open(os.path.join(SINI, "..", "Panduan_Screenshot_Uji.html"), "w", encoding="utf-8").write(satu)
print("panduan:", os.path.join(SINI, "index.html"), "| gambar contoh:", len(os.listdir(OUT)))
