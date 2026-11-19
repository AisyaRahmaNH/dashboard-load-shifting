"""Slide mengikuti laporan versi tim (Overleaf 19 Nov 2026 malam, PDF 176 hlm):
C0 = Rp1.001.910 (RAB tiga kanal relai 30 A), angka ekonomi per bulan basis Juli 2026, judul final, DPA Dr. Ir.,
diagram blok & diagram alir baru (Flowchart_Sistem_Rev1, Flowchart_JDSS_Rev1), grafik a_01/a_02 tanpa "seperti Juli".
Gambar diambil dari laporan/c501-gabungan/fig (versi Overleaf)."""
import shutil

W = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\ppt"
p = W + r"\isi_deck.py"
shutil.copy(p, W + r"\isi_deck.pre_tim.py")
s = open(p, encoding="utf-8").read()


def ganti(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90])
    s = s.replace(a, b)


# ---------------------------------------------------------------- folder gambar = versi Overleaf
ganti(r'FIG = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\gabung\out\fig"',
      r'FIG = r"C:\capstone\dashboard-load-shifting\laporan\c501-gabungan\fig"')

# ---------------------------------------------------------------- sampul
ganti('"title": ["JDSS EMS", "Pengalihan Beban Otomatis", "untuk Surplus PLTS Ber-Aki"],',
      '"title": ["Sistem Load Shifting Otomatis Berbasis IoT", "untuk Mitigasi Excess Energy pada", "PLTS Hibrida Skala Rumah Tangga"],')
ganti('"Dosen pembimbing: Dr. Rian Fatah Mochamad, S.T., M.Eng."', '"Dosen pembimbing: Dr. Ir. Rian Fatah Mochamad, S.T., M.Eng."')
ganti('"notes": "Pembuka. Judul final laporan belum disepakati tim; judul di slide ini memakai nama sistem JDSS EMS."',
      '"notes": "Pembuka. Judul sesuai laporan C-501; nama sistemnya JDSS EMS."')

# ---------------------------------------------------------------- kuantifikasi & kendala
ganti('"Hanya satu bulan data: angka tahunan pada Subbab 1.5 adalah proyeksi Juli × 12 dan diuji dengan sensitivitas jumlah bulan."',
      '"Hanya satu bulan data: angka ekonomi Subbab 1.5 dihitung per bulan dengan anggapan setiap bulan seperti Juli, lalu diuji sensitivitasnya."')
ganti('"Relai ≥ 10 A/250 V; > 1 kW lewat kontaktor"', '"Relai ≥ 10 A/250 V; > 1 kW lewat relai 30 A/kontaktor"')

# ---------------------------------------------------------------- enam alternatif
ganti('"sub": "Basis kurtailmen Juli 2026 × 12 = 434 kWh/tahun (setiap bulan dianggap seperti Juli), tarif Rp1.444,70/kWh",',
      '"sub": "Basis Juli 2026: kurtailmen 36,2 kWh/bulan, tarif Rp1.444,70/kWh; payback dalam bulan",')
lama_tabel = s[s.index('{"t": "table", "x": 0.5, "y": 1.5, "w": 12.3, "colw": [3.3, 2.1, 2.5, 1.6, 2.8]'):s.index('note(0.5, 5.25, 12.3, 1.2, "Kenapa S5"')]
Y = '"b": True, "fill": "FFF4CC"'
baru_tabel = ('{"t": "table", "x": 0.5, "y": 1.5, "w": 12.3, "colw": [3.2, 1.9, 1.65, 1.45, 1.6, 2.5], "size": 13, "rowh": 0.5,\n'
              '          "align": ["l", "r", "r", "c", "c", "l"],\n'
              '          "rows": [["Alternatif", "Investasi", "Oper./bulan", "Umur", "Payback", "Catatan"],\n'
              '                   ["S1 Tambah baterai 4,8 kWh", "Rp12.000.000", "Rp0", "120 bln", "≥ 230 bln", "melebihi umur kalender"],\n'
              '                   ["S2 Kurangi 3 dari 9 modul", "−Rp1.050.000", "Rp0", "–", "negatif", "rugi 183,6 kWh/bln (±Rp265 rb)"],\n'
              '                   ["S3 Ekspor ke jaringan", "Rp3–6 juta", "Rp0", "240 bln", "–", "Permen ESDM 2/2024"],\n'
              '                   ["S4 Timer statis", "Rp225.000", "Rp100.514", "36 bln", "tidak kembali", "tanpa gerbang SoC, aki aus"],\n'
              f'                   [{{"t": "S5 Load shifting IoT (JDSS EMS)", {Y}}}, {{"t": "Rp1.001.910", {Y}}}, {{"t": "Rp2.687", {Y}}},\n'
              f'                    {{"t": "96 bln", {Y}}}, {{"t": "21 bln", {Y}}}, {{"t": "dipilih", {Y}}}],\n'
              '                   ["S6 Diverter komersial", "Rp7.500.000", "Rp1.667", "120 bln", "148 bln", "satu beban resistif"]]},\n'
              '         ')
ganti(lama_tabel, baru_tabel)
ganti("Manfaat S5 = 97,7 % surplus terserap (simulasi replay) − konsumsi modul 2,5 W.",
      "Manfaat S5 = 96,2 % surplus terserap (simulasi replay ambang 98 %) − konsumsi modul 2,5 W = Rp47.609/bulan.")
ganti('"notes": "S5 bersih = 0,977 × 434 × 1.444,70 − 31.639 = Rp581.592 per tahun. Rincian di Lampiran A2."',
      '"notes": "S5 bersih = 96,2 % × 36,19 × 1.444,70 − 2.687 = Rp47.609 per bulan; payback 1.001.910 ÷ 47.609 = 21,0 bulan. Rincian di Lampiran A2."')

# ---------------------------------------------------------------- ekonomi S5
ganti('"sub": "C₀ Rp1.369.740: payback 2,4 th bila setiap bulan seperti Juli; 11,3 th bila hanya 3 bulan",',
      '"sub": "C₀ Rp1.001.910: payback 21 bulan bila setiap bulan seperti Juli; 45 bulan bila hanya setengahnya",')
ganti('stat(8.3, 1.45, 2.2, 1.3, "2,64", "jt", "NPV₈ (r 6 %)")', 'stat(8.3, 1.45, 2.2, 1.3, "2,64", "jt", "NPV₉₆ (r 6 %/th)")')
ganti('stat(10.6, 1.45, 2.2, 1.3, "43", "%", "IRR 8 tahun")', 'stat(10.6, 1.45, 2.2, 1.3, "4,69", "%", "IRR per bulan")')
ganti('stat(8.3, 2.9, 2.2, 1.3, "2,9", "", "rasio B/C")', 'stat(8.3, 2.9, 2.2, 1.3, "3,64", "", "rasio B/C")')
ganti('stat(10.6, 2.9, 2.2, 1.3, "144", "kWh", "kurtailmen minimum agar payback ≤ 8 th")',
      'stat(10.6, 2.9, 2.2, 1.3, "9,4", "kWh/bln", "kurtailmen minimum agar impas ≤ 96 bulan")')
ganti('card(8.3, 4.35, 4.5, 2.1, "Kriteria C-251 (payback ≤ 2 th)", ["Butuh ±507 kWh/th, di atas Juli × 12: belum tercapai", "Rp1.082.540 tanpa sensor DC → payback 1,9 th"], size=12.5)',
      'card(8.3, 4.35, 4.5, 2.1, "Kriteria C-251 (payback ≤ 24 bulan)", ["Butuh manfaat bersih Rp41.746/bulan", "Tercapai bila ≥ 88 % bulan berpola seperti Juli"], size=12.5)')
ganti('"Modal kembali dalam umur modul (8 th) bila setidaknya ±4,0 bulan per tahun berpola seperti Juli."',
      '"Modal kembali dalam umur modul (96 bulan) bila kurtailmen terjadi setidaknya ±3,1 bulan per tahun (26 %)."')

# ---------------------------------------------------------------- arsitektur: diagram blok baru + slide diagram alir
ganti('"els": [img("h_01.png", 0.5, 1.45, 5.3, 5.05, border=True),', '"els": [img("Flowchart_Sistem_Rev1.png", 0.5, 1.45, 5.4, 5.05, border=True),')
ganti('img("a_03.png", 6.05, 1.45, 6.75, 3.85, border=True),', 'img("a_03.png", 6.15, 1.45, 6.65, 3.85, border=True),')
ganti('note(6.05, 5.45, 6.75, 1.05, None, "Bila internet putus,', 'note(6.15, 5.45, 6.65, 1.05, None, "Bila internet putus,')
jangkar = '\n# ---------------------------------------------------------------- 5 implementasi'
ganti(jangkar, '''
add({"kind": "content", "title": "Diagram Alir Sistem",
     "sub": "Jalur keputusan lokal di ESP32 dan jalur jarak jauh lewat layanan awan (Gambar 4.2)",
     "els": [img("Flowchart_JDSS_Rev1.png", 0.5, 1.45, 9.55, 5.07, border=True),
             card(10.25, 1.45, 2.55, 5.07, "Inti alur", ["Relai dipadamkan saat daya masuk; pengaturan & SoC dimuat dari NVS",
                                                       "Tiap 2 s: baca INA226 → EMA → SoC",
                                                       "Proteksi didahulukan, baru CSTC v2",
                                                       "MANUAL ON saat proteksi aktif disimpan, relai tetap OFF",
                                                       "Telemetri 2 s, riwayat 60 s"], size=11.5)]})
''' + jangkar)

# ---------------------------------------------------------------- improvement & anggaran
ganti('["Kuantifikasi", "936 kWh/tahun", "36,19 kWh Juli; ±434 kWh/th (Juli × 12)", "data logger sebulan penuh, bukan ekstrapolasi 10 hari"],',
      '["Kuantifikasi", "936 kWh/tahun", "36,19 kWh/bulan (Juli 2026)", "data logger sebulan penuh, bukan ekstrapolasi 10 hari"],')
ganti('["Kendali manual", "tanpa batas", "proteksi AUTO; MANUAL putus 11,5 V", "aki tetap terlindungi"]]}]})',
      '["Kendali manual", "tanpa batas", "proteksi AUTO; MANUAL putus 11,5 V", "aki tetap terlindungi"],\n'
      '                       ["Modul rumah", "Rp1.050.000, kontaktor", "Rp1.001.910, relai 30 A", "RAB tiga kanal terinci; V aki dari inverter"]]}]})')
ganti('"els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 12.3, "colw": [2.2, 3.0, 3.4, 3.7], "size": 12, "rowh": 0.46,',
      '"els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 12.3, "colw": [2.2, 3.0, 3.4, 3.7], "size": 12, "rowh": 0.44,')
ganti('card(8.05, 4.35, 4.75, 2.1, "RAB modul kendali rumah", ["Rp1.369.740 (satu kanal kontaktor)", "Rp1.082.540 tanpa sensor DC 48 V"], size=12.5)',
      'card(8.05, 4.35, 4.75, 2.1, "RAB modul kendali rumah", ["Rp1.001.910 (tiga kanal, relai 30 A)", "Tegangan aki 48 V dibaca dari inverter"], size=12.5)')

# ---------------------------------------------------------------- dampak, kesimpulan, keputusan, saran
ganti('["Modul Rp1,37 jt kembali modal dalam umurnya bila kurtailmen ≥ ±144 kWh/th", "Relevan untuk PLTS off-grid desa yang tidak bisa membuang surplus"]',
      '["Modul Rp1,0 jt kembali modal ±21 bulan bila setiap bulan seperti Juli; impas dalam umur bila kurtailmen ≥ ±9,4 kWh/bulan", "Relevan untuk PLTS off-grid desa yang tidak bisa membuang surplus"]')
ganti('"Batas atas emisi dihindari ±289 kg CO₂/tahun (Juli × 12)"', '"Batas atas emisi dihindari ≤ 28,7 kg CO₂/bulan (25,1 setelah tambahan impor PLN)"')
ganti('"Juli 2026: 36,19 kWh terbuang (5,2 %). Kelayakan ekonomi bergantung pada berapa bulan per tahun berpola seperti Juli."',
      '"Juli 2026: 36,19 kWh terbuang (5,2 %). Modul Rp1,0 juta kembali modal ±21 bulan bila setiap bulan seperti Juli, dan tetap dalam umurnya bila ≥ 26 % bulan."')
ganti('card(0.5, 1.5, 6.05, 1.55, "1  Judul final", ["Sampul dan pengesahan masih [ISI]"], size=15, bullets=False),',
      'card(0.5, 1.5, 6.05, 1.55, "1  Basis ekonomi per bulan", ["Anggapan setiap bulan seperti Juli 2026: cukup, atau perlu data bulan lain?"], size=15, bullets=False),')
ganti('card(6.78, 1.5, 6.05, 1.55, "2  Kriteria payback ≤ 2 th C-251", ["S5 2,4 th dengan C₀ Rp1.369.740: diterima sebagai temuan?"], size=15, bullets=False),',
      'card(6.78, 1.5, 6.05, 1.55, "2  C₀ modul rumah Rp1.001.910", ["Relai 30 A dan tegangan aki dibaca dari inverter: dapat diterima?"], size=15, bullets=False),')
ganti("dan pompa berdaya penuh lewat kontaktor untuk beban > 1 kW.", "dan pompa berdaya penuh lewat relai 30 A atau kontaktor untuk beban > 1 kW.")

# ---------------------------------------------------------------- A1
ganti('["36,19 kWh × Rp1.444,70 = Rp52.284 per bulan; Juli × 12 = 434 kWh/tahun = Rp627.398/tahun (proyeksi dengan anggapan setiap bulan seperti Juli; diuji pada A3)."]',
      '["36,19 kWh × Rp1.444,70 = Rp52.283 per bulan. Semua angka ekonomi dihitung per bulan dengan anggapan setiap bulan seperti Juli (proyeksi; diuji pada A3)."]')

# ---------------------------------------------------------------- A2 arus kas (Tabel 1.11)
i = s.index("NPV = [[1, 596045")
j = s.index("add({\"kind\": \"content\", \"title\": \"A3  Sensitivitas Payback S5\"")
s = s[:i] + '''KAS = [["0", "−1.001.910", "1,0000", "−1.001.910", "−1.001.910"], ["1–12", "571.311", "11,629", "553.638", "−448.272"],
       ["13–24", "571.311", "10,971", "522.300", "74.029"], ["25–36", "571.311", "10,350", "492.736", "566.765"],
       ["37–48", "571.311", "9,764", "464.846", "1.031.611"], ["49–60", "571.311", "9,211", "438.533", "1.470.144"],
       ["61–72", "571.311", "8,690", "413.711", "1.883.855"], ["73–84", "571.311", "8,198", "390.293", "2.274.148"],
       ["85–96", "571.311", "7,734", "368.201", "2.642.349"]]
add({"kind": "content", "title": "A2  Arus Kas Terdiskonto S5",
     "sub": "Diskonto 6 %/tahun (0,487 %/bulan), tanpa eskalasi tarif; umur modul 96 bulan (Tabel 1.11)",
     "els": [{"t": "table", "x": 0.5, "y": 1.45, "w": 7.2, "colw": [1.0, 1.55, 1.45, 1.5, 1.7], "size": 12.5, "rowh": 0.4, "align": ["c", "r", "r", "r", "r"],
              "rows": [["Bulan ke-", "Arus kas (Rp)", "Σ faktor diskonto", "Nilai kini (Rp)", "Kumulatif (Rp)"]] + KAS},
             box(7.95, 1.45, 4.85, 3.6, [
                 P([R("Manfaat bersih per bulan", b=True, c=NAVY)], after=3),
                 eq("A = 96,2 % × 36,19 × 1.444,70 − 2.687", size=15), eq("A = Rp47.609/bulan", size=15),
                 P([R("Nilai kini bulan ke-m", b=True, c=NAVY)], after=3),
                 eq("PV", ("m", "sub"), " = A ÷ (1 + r", ("b", "sub"), ")", ("m", "sup"), ",  r", ("b", "sub"), " = 0,487 %", size=15),
                 eq("NPV = −C", ("0", "sub"), " + Σ", ("m=1..96", "sub"), " PV", ("m", "sub"), size=15)], size=15, color=DARK, shape="round", fill=CARD, margin=0.16),
             stat(7.95, 5.2, 1.55, 1.25, "2,64", "jt", "NPV₉₆"), stat(9.6, 5.2, 1.55, 1.25, "4,69", "%", "IRR/bulan"), stat(11.25, 5.2, 1.55, 1.25, "3,64", "", "B/C")]})
''' + s[j:]

# ---------------------------------------------------------------- A3 sensitivitas (Tabel 1.12)
ganti('"sub": "Payback = C₀ ÷ (rasio serap × E_kurtail × tarif − biaya modul)",',
      '"sub": "Payback = C₀ ÷ (porsi bulan × 96,2 % × 36,19 kWh × tarif − biaya modul); Tabel 1.12 dan Gambar 1.5",')
i = s.index('{"t": "table", "x": 7.35, "y": 1.45, "w": 5.45, "colw": [2.35, 1.0, 1.25, 0.85]')
j = s.index('box(0.5, 5.1, 12.3, 1.35, [', i)
s = s[:i] + '''{"t": "table", "x": 7.35, "y": 1.45, "w": 5.45, "colw": [2.35, 0.95, 1.2, 0.95], "size": 12.5, "rowh": 0.45, "align": ["l", "r", "r", "r"],
              "rows": [["Skenario", "kWh/bln", "Bersih (Rp)", "Payback"],
                       ["Pola Juli 25 % bulan", "9,0", "9.887", "101 bln"], ["Pola Juli 50 % bulan", "18,1", "22.461", "45 bln"],
                       ["Pola Juli 75 % bulan", "27,1", "35.035", "29 bln"], ["Setiap bulan, Metode A", "28,5", "36.970", "27 bln"],
                       [{"t": "Setiap bulan, Metode B", "b": True}, {"t": "36,2", "b": True}, {"t": "47.609", "b": True}, {"t": "21 bln", "b": True}]]},
             ''' + s[j:]
ganti('R("E_kritis = [(C₀/n + O) / tarif] / rasio serap.  Payback ≤ 8 th (umur modul): (1.369.740/8 + 31.639) / 1.444,70 / 0,977 ≈ 144 kWh/th ≈ 4,0 bulan seperti Juli.  Payback ≤ 2 th (kriteria C-251): ≈ 507 kWh/th, lebih dari 12 bulan seperti Juli.")',
      'R("Payback ≤ 96 bulan (umur modul): 1.001.910 ÷ 96 = Rp10.437/bulan ≈ 9,4 kWh/bulan ≈ 26 % bulan (±3,1 bulan per tahun).  NPV₉₆ ≥ 0: 11,4 kWh/bulan (31 %).  Payback ≤ 24 bulan (kriteria C-251): Rp41.746/bulan ≈ 88 % bulan.")')

# ---------------------------------------------------------------- A6 RAB (Tabel 4.10)
ganti('"sub": "Harga beli komponen purwarupa (RAB asli) dan harga pasar November 2026; tanpa panel, aki, inverter, dan beban",',
      '"sub": "Tiga kanal; harga beli komponen purwarupa (RAB asli) dan harga pasar November 2026; tanpa jasa pasang, panel, aki, inverter, beban",')
i = s.index('"rows": [["Komponen", "Qty", "Satuan (Rp)", "Total (Rp)", "Sumber"],')
j = s.index('{"t": "tanpa PZEM-017: 1.082.540", "b": True}]]}]})', i) + len('{"t": "tanpa PZEM-017: 1.082.540", "b": True}]]}]})')
s = s[:i] + '''"rows": [["Komponen", "Qty", "Satuan (Rp)", "Total (Rp)", "Sumber"],
                       ["ESP32 DevKitC V4", "1", "80.000", "80.000", "RAB asli no. 84"], ["PCB 6 × 10 cm Spectra", "1", "182.000", "182.000", "RAB asli no. 82"],
                       ["LM1117 3,3 V; pin header; KF301; spacer; kabel USB", "–", "–", "46.900", "RAB asli no. 37–41, 90"],
                       ["Adaptor AC–DC 12 V 1 A (catu PCB)", "1", "50.000", "50.000", "harga pasar, taksiran"],
                       ["Modul relai 1 kanal 30 A 250 V AC, optokopler", "3", "62.490", "187.470", "harga pasar"],
                       ["PZEM-004T dengan CT", "1", "140.000", "140.000", "RAB asli no. 89"],
                       ["Sekring, rumah sekring, terminal block 2512", "–", "–", "35.000", "RAB asli no. 16, 42–44"],
                       ["Box panel indoor PD 40 × 30 × 18", "1", "169.340", "169.340", "RAB asli no. 2"],
                       ["Kabel NYM 3 × 2,5 mm² (box ke tiga sirkuit beban)", "3 m", "30.400", "91.200", "harga pasar"],
                       ["Skun, klem, dan selongsong kabel", "1 set", "20.000", "20.000", "harga pasar, taksiran"],
                       [{"t": "Total", "b": True}, "", "", {"t": "1.001.910", "b": True}, {"t": "subtotal perangkat 890.710", "b": True}]]}]})''' + s[j:]

# ---------------------------------------------------------------- A7
ganti('"1.2–1.4, 1.5.6–1.5.7; Bab 3 tanpa peramalan; 4.1–4.2; 4.3 arsitektur & PCB; Bab 6; Intisari"',
      '"1.2–1.4, 1.5.6–1.5.7; Bab 3 tanpa peramalan; 4.1–4.2; 4.3 arsitektur, flowchart & PCB; Bab 6; Lampiran A–D; Intisari"')

# ---------------------------------------------------------------- satuan "bln" ikut spasi tak-terputus
ganti('(V|A|%|s|Ah|W|kW|kWh|jam|menit|hari|th)', '(V|A|%|s|Ah|W|kW|kWh|jam|menit|hari|th|bln|bulan)')

for kata in ("1.369.740", "434", "Juli × 12", "NPV₈", "1.082.540"):
    assert kata not in s, kata
open(p, "w", encoding="utf-8").write(s)
print("ok")

# (dijalankan terpisah sesudahnya) sampul 4 baris dan subjudul A6 dipendekkan; lihat isi_deck.py
