"""Slide: istilah sensitivitas = jumlah bulan kurtailmen per tahun (sama dengan laporan, istilah_skenario.py)."""
p = "isi_deck.py"
s = open(p, encoding="utf-8").read()
G = [
 ("dihitung per bulan dengan anggapan setiap bulan seperti Juli, lalu diuji sensitivitasnya.", "dihitung per bulan memakai intensitas Juli 2026, lalu diuji untuk 2–12 bulan kurtailmen per tahun."),
 ("payback 21 bulan bila setiap bulan seperti Juli; 45 bulan bila hanya setengahnya", "payback 21 bulan pada skenario dasar; 45 bulan bila kurtailmen hanya 6 bulan per tahun"),
 ("Tercapai bila ≥ 88 % bulan berpola seperti Juli", "Tercapai bila kurtailmen ≥ ±10,6 bulan per tahun"),
 ("setidaknya ±3,1 bulan per tahun (26 %).", "setidaknya ±3,1 bulan per tahun."),
 ("kembali modal ±21 bulan bila setiap bulan seperti Juli; impas", "kembali modal ±21 bulan pada skenario dasar; impas"),
 ("kembali modal ±21 bulan bila setiap bulan seperti Juli, dan tetap dalam umurnya bila ≥ 26 % bulan.", "kembali modal ±21 bulan pada skenario dasar, dan tetap dalam umurnya bila kurtailmen ≥ ±3 bulan per tahun."),
 ("Anggapan setiap bulan seperti Juli 2026: cukup, atau perlu data bulan lain?", "Skenario dasar intensitas Juli 2026 + sensitivitas 2–12 bulan: sudah memadai?"),
 ("dihitung per bulan dengan anggapan setiap bulan seperti Juli (proyeksi; diuji pada A3).", "dihitung per bulan memakai intensitas Juli 2026 (skenario dasar: kurtailmen sepanjang tahun; diuji pada A3)."),
 ("Payback = C₀ ÷ (porsi bulan × 96,2 % × 36,19 kWh × tarif − biaya modul)", "Payback = C₀ ÷ (bulan kurtailmen/12 × 96,2 % × 36,19 kWh × tarif − biaya modul)"),
 ('["Pola Juli 25 % bulan", "9,0"', '["Kurtailmen 3 bulan/tahun", "9,0"'),
 ('["Pola Juli 50 % bulan", "18,1"', '["Kurtailmen 6 bulan/tahun", "18,1"'),
 ('["Pola Juli 75 % bulan", "27,1"', '["Kurtailmen 9 bulan/tahun", "27,1"'),
 ('["Setiap bulan, Metode A"', '["12 bulan/tahun, Metode A"'),
 ('{"t": "Setiap bulan, Metode B", "b": True}', '{"t": "12 bulan/tahun, Metode B", "b": True}'),
 ("≈ 9,4 kWh/bulan ≈ 26 % bulan (±3,1 bulan per tahun).  NPV₉₆ ≥ 0: 11,4 kWh/bulan (31 %).  Payback ≤ 24 bulan (kriteria C-251): Rp41.746/bulan ≈ 88 % bulan.",
  "≈ 9,4 kWh/bulan ≈ ±3,1 bulan kurtailmen per tahun.  NPV₉₆ ≥ 0: 11,4 kWh/bulan ≈ ±3,8 bulan.  Payback ≤ 24 bulan (kriteria C-251): Rp41.746/bulan ≈ ±10,6 bulan."),
]
for a, b in G:
    assert s.count(a) == 1, (s.count(a), a[:70])
    s = s.replace(a, b)
for k in ("seperti Juli", "Pola Juli", "porsi bulan", "% bulan"):
    assert k not in s, k
open(p, "w", encoding="utf-8").write(s)
print("ok")
