"""Slide: C0 = RAB modul kendali rumah Rp1.369.740 (keputusan tim 19 Nov 2026). Angka dari laporan/c501-aisya/ekonomi.json."""
import json

p = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\ppt\isi_deck.py"
E = json.load(open(r"C:/capstone/dashboard-load-shifting/laporan/c501-aisya/ekonomi.json", encoding="utf-8"))
s = open(p, encoding="utf-8").read()


def ganti(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90])
    s = s.replace(a, b)


ganti('{"t": "Rp1.050.000", "b": True, "fill": "FFF4CC"},', '{"t": "Rp1.369.740", "b": True, "fill": "FFF4CC"},')
ganti('{"t": "1,8 th", "b": True, "fill": "FFF4CC"}, {"t": "dipilih"', '{"t": "2,4 th", "b": True, "fill": "FFF4CC"}, {"t": "dipilih"')
ganti('"Payback 1,8 tahun bila setiap bulan seperti Juli; 8,6 tahun bila hanya 3 bulan per tahun"',
      '"C₀ Rp1.369.740: payback 2,4 th bila setiap bulan seperti Juli; 11,3 th bila hanya 3 bulan"')
ganti('stat(8.3, 1.45, 2.2, 1.3, "2,96", "jt", "NPV₈ (r 6 %)")', 'stat(8.3, 1.45, 2.2, 1.3, "2,64", "jt", "NPV₈ (r 6 %)")')
ganti('stat(10.6, 1.45, 2.2, 1.3, "57", "%", "IRR 8 tahun")', 'stat(10.6, 1.45, 2.2, 1.3, "43", "%", "IRR 8 tahun")')
ganti('stat(8.3, 2.9, 2.2, 1.3, "3,8", "", "rasio B/C")', 'stat(8.3, 2.9, 2.2, 1.3, "2,9", "", "rasio B/C")')
ganti('stat(10.6, 2.9, 2.2, 1.3, "115", "kWh", "kurtailmen minimum agar payback ≤ 8 th")', 'stat(10.6, 2.9, 2.2, 1.3, "144", "kWh", "kurtailmen minimum agar payback ≤ 8 th")')
ganti('card(8.3, 4.35, 4.5, 2.1, "Biaya modul rumah (RAB 4.4.3)", ["Rp1.369.740 → payback 2,4 th", "Rp1.082.540 bila tegangan aki dibaca dari inverter"], size=12.5)',
      'card(8.3, 4.35, 4.5, 2.1, "Kriteria C-251 (payback ≤ 2 th)", ["Butuh ±507 kWh/th, di atas Juli × 12: belum tercapai", "Rp1.082.540 tanpa sensor DC → payback 1,9 th"], size=12.5)')
ganti('"Modal kembali dalam umur modul (8 th) bila setidaknya ±3,2 bulan per tahun berpola seperti Juli."',
      '"Modal kembali dalam umur modul (8 th) bila setidaknya ±4,0 bulan per tahun berpola seperti Juli."')
ganti('"Modul Rp1,05 jt kembali modal dalam umurnya bila kurtailmen ≥ ±115 kWh/th"', '"Modul Rp1,37 jt kembali modal dalam umurnya bila kurtailmen ≥ ±144 kWh/th"')
ganti('card(6.78, 1.5, 6.05, 1.55, "2  Biaya modul C₀", ["Rp1.050.000 (C-251) atau RAB rumah Rp1.369.740 / Rp1.082.540?"], size=15, bullets=False)',
      'card(6.78, 1.5, 6.05, 1.55, "2  Kriteria payback ≤ 2 th C-251", ["S5 2,4 th dengan C₀ Rp1.369.740: diterima sebagai temuan?"], size=15, bullets=False)')
# A2: tabel arus kas dari ekonomi.json
i = s.index("NPV = [[1, 596045")
j = s.index("\n", s.index("]]", i))
s = s[:i] + "NPV = " + json.dumps([[r[0], r[1], r[2], r[3], r[4]] for r in E["S5_npv"]["rows"]]) + s[j:]
ganti('["0", "−1.050.000", "1,0000", "−1.050.000", "−1.050.000"]]', '["0", "−1.369.740", "1,0000", "−1.369.740", "−1.369.740"]]')
ganti('stat(7.95, 5.2, 1.55, 1.25, "2,96", "jt", "NPV₈"), stat(9.6, 5.2, 1.55, 1.25, "57", "%", "IRR"), stat(11.25, 5.2, 1.55, 1.25, "3,8", "", "B/C")',
      'stat(7.95, 5.2, 1.55, 1.25, "2,64", "jt", "NPV₈"), stat(9.6, 5.2, 1.55, 1.25, "43", "%", "IRR"), stat(11.25, 5.2, 1.55, 1.25, "2,9", "", "B/C")')
# A3
ganti('["2 bulan seperti Juli", "72", "70.566", "14,9 th"], ["3 bulan seperti Juli", "109", "121.669", "8,6 th"],',
      '["2 bulan seperti Juli", "72", "70.566", "19,4 th"], ["3 bulan seperti Juli", "109", "121.669", "11,3 th"],')
ganti('["6 bulan seperti Juli", "217", "274.976", "3,8 th"], ["12 bulan, Metode A", "342", "451.871", "2,3 th"],',
      '["6 bulan seperti Juli", "217", "274.976", "5,0 th"], ["12 bulan, Metode A", "342", "451.871", "3,0 th"],')
ganti('{"t": "581.592", "b": True}, {"t": "1,8 th", "b": True}]]},', '{"t": "581.592", "b": True}, {"t": "2,4 th", "b": True}]]},')
i = s.index("Payback ≤ 8 th (umur modul): (1.050.000/8")
j = s.index('")', i)
s = s[:i] + "Payback ≤ 8 th (umur modul): (1.369.740/8 + 31.639) / 1.444,70 / 0,977 ≈ 144 kWh/th ≈ 4,0 bulan seperti Juli.  Payback ≤ 2 th (kriteria C-251): ≈ 507 kWh/th, lebih dari 12 bulan seperti Juli." + s[j:]
open(p, "w", encoding="utf-8").write(s)
print("ok")
