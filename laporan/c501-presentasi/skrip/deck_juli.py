"""Slide ke basis Juli 2026 saja (19 Nov 2026): tanpa menyebut data 12 bulan, 62 kWh, atau 180 kWh."""
p = r"C:\Users\aisya\AppData\Local\Temp\claude\2050a7d6ac817aba\a2be2cce-82d7-4da6-adae-3576e587b7fb\scratchpad\ppt\isi_deck.py"
s = open(p, encoding="utf-8").read()


def ganti(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:90])
    s = s.replace(a, b)


ganti('"produksi PV rata-rata (299 hari data lengkap)"', '"produksi PV rata-rata Juli 2026"')
ganti('data DESS-monitor Agustus 2025–Agustus 2026 (Subbab 1.1.1)', 'data DESS-monitor rumah studi kasus (Subbab 1.1.1)')
ganti('"Data 12 bulan aktual hanya ±62 kWh/tahun: Juli bulan paling ekstrem (99 % sampel tanpa PLN)."',
      '"Hanya satu bulan data: angka tahunan pada Subbab 1.5 adalah proyeksi Juli × 12 dan diuji dengan sensitivitas jumlah bulan."')
ganti('"Basis kurtailmen Juli 2026 × 12 = 434 kWh/tahun (batas atas), tarif Rp1.444,70/kWh"',
      '"Basis kurtailmen Juli 2026 × 12 = 434 kWh/tahun (setiap bulan dianggap seperti Juli), tarif Rp1.444,70/kWh"')
ganti('"Pada pola Juli payback 1,8 tahun; dengan data 12 bulan aktual 18,8 tahun"',
      '"Payback 1,8 tahun bila setiap bulan seperti Juli; 8,6 tahun bila hanya 3 bulan per tahun"')
ganti('"Bab 6 masih memakai basis 180 kWh/tahun (payback 4,7 th): perlu satu basis yang disepakati."',
      '"Modal kembali dalam umur modul (8 th) bila setidaknya ±3,2 bulan per tahun berpola seperti Juli."')
ganti('"36,19 kWh Juli; ±62 kWh/th 12 bulan", "data 13 bulan, bukan ekstrapolasi 10 hari"',
      '"36,19 kWh Juli; ±434 kWh/th (Juli × 12)", "data logger sebulan penuh, bukan ekstrapolasi 10 hari"')
ganti('"Batas atas emisi dihindari ±134 kg CO₂/tahun (basis Bab 6)"', '"Batas atas emisi dihindari ±289 kg CO₂/tahun (Juli × 12)"')
ganti('"Juli 2026: 36,19 kWh terbuang (5,2 %); 12 bulan ±62 kWh/th. Kelayakan ekonomi bergantung pada pola surplus."',
      '"Juli 2026: 36,19 kWh terbuang (5,2 %). Kelayakan ekonomi bergantung pada berapa bulan per tahun berpola seperti Juli."')
ganti('card(6.78, 1.5, 6.05, 1.55, "2  Satu basis angka kurtailmen", ["Bab 1.5: 434 kWh/th (Juli × 12) · Bab 6: 180 · data 12 bulan: 62"], size=15, bullets=False)',
      'card(6.78, 1.5, 6.05, 1.55, "2  Biaya modul C₀", ["Rp1.050.000 (C-251) atau RAB rumah Rp1.369.740 / Rp1.082.540?"], size=15, bullets=False)')
ganti('Juli × 12 = 434 kWh/tahun = Rp627.398/tahun (batas atas, karena bulan lain jauh lebih jarang penuh).',
      'Juli × 12 = 434 kWh/tahun = Rp627.398/tahun (proyeksi dengan anggapan setiap bulan seperti Juli; diuji pada A3).')
ganti('''["Data 12 bulan aktual", "62", "55.910", "18,8 th"], ["Batas atas selubung", "180", "222.535", "4,7 th"],
                       ["Juli × 12, Metode A", "342", "451.871", "2,3 th"], [{"t": "Juli × 12, Metode B", "b": True}, {"t": "434", "b": True}, {"t": "581.592", "b": True}, {"t": "1,8 th", "b": True}]]},''',
      '''["2 bulan seperti Juli", "72", "70.566", "14,9 th"], ["3 bulan seperti Juli", "109", "121.669", "8,6 th"],
                       ["6 bulan seperti Juli", "217", "274.976", "3,8 th"], ["12 bulan, Metode A", "342", "451.871", "2,3 th"],
                       [{"t": "12 bulan, Metode B", "b": True}, {"t": "434", "b": True}, {"t": "581.592", "b": True}, {"t": "1,8 th", "b": True}]]},''')
ganti('Payback ≤ 8 th (umur modul): (1.050.000/8 + 31.639) / 1.444,70 / 0,977 ≈ 115 kWh/th.  Payback ≤ 2 th (kriteria C-251): ≈ 394 kWh/th.',
      'Payback ≤ 8 th (umur modul): (1.050.000/8 + 31.639) / 1.444,70 / 0,977 ≈ 115 kWh/th ≈ 3,2 bulan seperti Juli.  Payback ≤ 2 th (kriteria C-251): ≈ 394 kWh/th ≈ 10,9 bulan.')
open(p, "w", encoding="utf-8").write(s)
print("ok")
