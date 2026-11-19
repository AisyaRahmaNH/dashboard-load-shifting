"""C0 = RAB modul kendali rumah Rp1.369.740 (keputusan tim 19 Nov 2026)."""
D = r"C:/capstone/dashboard-load-shifting/laporan/c501-aisya/"


def ubah(nama, pasangan):
    p = D + nama
    s = open(p, encoding="utf-8").read()
    for a, b, n in pasangan:
        assert s.count(a) == n, (nama, s.count(a), a[:90])
        s = s.replace(a, b)
    open(p, "w", encoding="utf-8").write(s)


ubah("buat_gambar.py", [
    ('pb.append(1_050_000 / bersih if bersih > 0 else float("nan"))', 'pb.append(E["S5"]["inv"] / bersih if bersih > 0 else float("nan"))', 1),
    ('"CSV hasil olah data\\ninverter 1 tahun\\n(dibundel ke dashboard)"', '"CSV hasil olah data\\ninverter Juli 2026\\n(dibundel ke dashboard)"', 1),
])

ubah("isi_bab1.js", [
    ('["S5 Load shifting IoT (JDSS EMS)", "Rp1.050.000",', '["S5 Load shifting IoT (JDSS EMS)", "[[m:Rp1.369.740]]",', 1),
    ('`[[m:Payback = 1.050.000 ÷ ${E.S5.bersih', '`[[m:Payback = 1.369.740 ÷ ${E.S5.bersih', 1),
    ('p("[[m:Angka ini menggantikan payback 0,90 tahun (10,8 bulan) pada C-251.]] Biaya modul Rp1.050.000 mengikuti Tabel 1.8 C-251 (ESP32, relai, PZEM-004T, kontaktor, MCB, _enclosure_). [[m:Angka ini dicek ulang pada RAB modul kendali rumah (Subbab 4.4.3): dengan harga beli komponen purwarupa dan harga pasar November 2026, modul satu kanal kontaktor berharga Rp1.369.740, atau Rp1.082.540 bila tegangan aki dibaca dari inverter seperti pada uji lapangan 14 November 2026. Dengan angka terbesar, payback S5 menjadi 2,4 tahun.]]"),',
     'p("[[m:Angka ini menggantikan payback 0,90 tahun (10,8 bulan) pada C-251. Biaya modul Rp1.369.740 diambil dari RAB modul kendali rumah (Subbab 4.4.3), yang disusun dengan harga beli komponen purwarupa dan harga pasar November 2026 untuk satu kanal kontaktor. Angka ini Rp319.740 lebih tinggi daripada Rp1.050.000 pada Tabel 1.8 C-251 (ESP32, relai, PZEM-004T, kontaktor, MCB, _enclosure_). Bila tegangan aki dibaca dari inverter seperti pada uji lapangan 14 November 2026, sensor DC dapat ditiadakan dan biaya turun menjadi Rp1.082.540 (payback 1,9 tahun).]]"),', 1),
    ('[["C₀", "Investasi awal (CAPEX)", "Rp1.050.000", "Tabel 1.8 C-251, dicek harga November 2026 (S5, Subbab 1.5.2)"],',
     '[["C₀", "Investasi awal (CAPEX)", "[[m:Rp1.369.740]]", "[[m:RAB modul kendali rumah, satu kanal kontaktor (Subbab 4.4.3)]]"],', 1),
    ('`[[m:T = C₀ ÷ A = 1.050.000 ÷ ${E.S5.bersih', '`[[m:T = C₀ ÷ A = 1.369.740 ÷ ${E.S5.bersih', 1),
    ('[["0", "−1.050.000", "1,0000", "−1.050.000", "−1.050.000"],', '[["0", "[[m:−1.369.740]]", "1,0000", "[[m:−1.369.740]]", "[[m:−1.369.740]]"],', 1),
    ('manfaat bersih minimum adalah 1.050.000 ÷ 8 = Rp131.250/tahun, setara kurtailmen',
     'manfaat bersih minimum adalah 1.369.740 ÷ 8 + O = Rp171.218 + Rp31.639 = Rp202.857/tahun, setara kurtailmen', 1),
    ('Pada kurtailmen ≥ ±115 kWh/tahun, S5 sudah kembali modal dalam umurnya.]]',
     'Pada kurtailmen ≥ ±144 kWh/tahun, S5 sudah kembali modal dalam umurnya.]]', 1),
])

ubah("isi_bab4.js", [
    ('Total modul untuk satu kanal kontaktor adalah Rp1.369.740, atau Rp319.740 (30 %) di atas angka Rp1.050.000 yang dipakai pada C-251 dan Subbab 1.5.',
     'Total modul untuk satu kanal kontaktor adalah Rp1.369.740, atau Rp319.740 (30 %) di atas angka Rp1.050.000 pada C-251. Angka Rp1.369.740 ini dipakai sebagai biaya investasi C₀ pada Subbab 1.5 dan Bab 6.', 1),
    ('Dengan biaya modul Rp1.369.740, payback S5 menjadi 1.369.740 ÷ 581.592 = 2,4 tahun, masih di bawah umur modul 8 tahun.',
     'Dengan biaya modul Rp1.369.740, payback S5 menjadi 1.369.740 ÷ 581.592 = 2,4 tahun, di bawah umur modul 8 tahun tetapi di atas kriteria C-251 (≤ 2 tahun).', 1),
])
print("ok")
