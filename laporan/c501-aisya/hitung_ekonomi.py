"""Hitung ulang analisis alternatif solusi (Subbab 1.5) dengan basis kurtailmen C-501.

Semua angka masukan berasal dari Log_Perubahan_C251_ke_C501.md (B1, B6, B9, Lampiran 1)
dan dari C-251 (tarif, harga alternatif, biaya siklus baterai). Hasil dicetak sebagai JSON
supaya dipakai skrip pembuat gambar dan dokumen.
"""
import json

TARIF = 1444.70            # Rp/kWh, R-1/TR 1.300 VA (C-251 A8)
# 18 Nov 2026 (keputusan tim): basis = data DESS satu bulan penuh Juli 2026 (bulan kurtailmen terbesar) x 12.
# Sumber: 'Data Bulan Juli 2026.xlsx' sheet Energi Terbuang Juli: metode A 28,53, B 36,19 kWh.
# Dasar = Metode B (profil hari referensi 8 Juli 2026), sama dengan Subbab 1.1.2 Zhafran (keputusan 18 Nov 2026).
E_JULI_A, E_JULI_B = 28.53418775607465, 36.189624040419005
E_JULI = E_JULI_B                    # kWh, Juli 2026 Metode B
PRODUKSI_JULI = 659.269              # kWh produksi PV aktual Juli (inverter)
HARI_PENUH_JULI = 13
E_KURTAIL = E_JULI * 12              # ±434 kWh/tahun (proyeksi: pola Juli berulang tiap bulan)
E_AKTUAL_12BLN = 62.0                # kWh/tahun dari data 12 bulan (log B1), dipakai di sensitivitas
E_KURTAIL_RENTANG = (62.0, 85.0)
E_BATAS_ATAS = 180.0       # kWh/tahun, batas atas metode selubung (log B4)
PRODUKSI_PV = 659.269 * 12  # kWh/tahun, produksi Juli 2026 x 12 (basis laporan hanya data Juli)

# Hasil simulasi replay ambang 98 % (log Lampiran 1). Hanya surplus terserap yang dipakai: tambahan impor PLN
# tidak bisa diukur purwarupa, jadi tidak dimasukkan (keputusan Aisya 17 Nov 2026).
SERAP_98 = 60.6            # kWh/tahun surplus terserap (3 beban C-251) pada data 12 bulan
RASIO_SERAP = SERAP_98 / 62.0   # 97,7 %
SERAP_POMPA = 16.0         # kWh/tahun bila hanya pompa (log B9)

PARASIT_W = 2.5            # W, konsumsi modul kendali (C-251 Pers. 1.20)
E_PARASIT = PARASIT_W * 24 * 365 / 1000
O_S5 = E_PARASIT * TARIF

C_SIKLUS = 12_000_000 / (6000 * 4.8)   # Rp/kWh throughput (C-251 Pers. 1.19)


def rp(x):
    return round(x)


hasil = {"tarif": TARIF, "e_kurtail": E_KURTAIL, "nilai_kurtail": rp(E_KURTAIL * TARIF)}

# S1 tambah baterai 4,8 kWh: paling banyak menyimpan seluruh kurtailmen
s1_inv = 12_000_000
s1_e = E_KURTAIL
s1_b = s1_e * TARIF
hasil["S1"] = dict(inv=s1_inv, op=0, umur="10 th (kalender)", e=s1_e, manfaat=rp(s1_b),
                   payback=s1_inv / s1_b)

# S2 kurangi 3 dari 9 modul
s2_hilang = PRODUKSI_PV * 3 / 9
s2_net = s2_hilang - E_KURTAIL   # kurtailmen yang hilang ikut "dihemat"
hasil["S2"] = dict(inv=-1_050_000, op=0, e=-s2_net, rugi=rp(s2_net * TARIF),
                   rasio=s2_net / E_KURTAIL, hilang=s2_hilang)

# S3 ekspor: nilai Rp0 (Permen ESDM 2/2024)
hasil["S3"] = dict(inv="3-6 juta", op=0, e=0)

# S4 timer statis: 3 timer @Rp75.000, tanpa gerbang SoC
s4_inv = 225_000
s4_throughput = 146 * 3.0          # kWh/tahun ditarik dari baterai pada hari berawan (asumsi C-251)
s4_degradasi = s4_throughput * C_SIKLUS
s4_b = E_KURTAIL * TARIF           # batas atas manfaat: seluruh kurtailmen terserap
hasil["S4"] = dict(inv=s4_inv, op=rp(s4_degradasi), e=E_KURTAIL, manfaat=rp(s4_b),
                   bersih=rp(s4_b - s4_degradasi))

# S5 load shifting IoT (terpilih)
s5_inv = 1_369_740   # C0 = RAB modul kendali rumah (Subbab 4.4.3), keputusan tim 19 Nov 2026
def s5(e_kurtail):
    serap = RASIO_SERAP * e_kurtail
    bruto = serap * TARIF
    bersih = bruto - O_S5
    return dict(serap=serap, bruto=rp(bruto), bersih=rp(bersih),
                payback=(s5_inv / bersih) if bersih > 0 else None)
hasil["S5"] = dict(inv=s5_inv, op=rp(O_S5), e_parasit=E_PARASIT, **s5(E_KURTAIL))
# Sensitivitas: berapa bulan per tahun berpola seperti Juli 2026 (Metode B), plus Metode A x 12
hasil["S5_sens"] = {str(n): dict(bulan=n, e=n * E_JULI, **s5(n * E_JULI)) for n in (12, 9, 6, 3, 2, 1)}
hasil["S5_sens"]["A"] = dict(bulan=12, e=12 * E_JULI_A, **s5(12 * E_JULI_A))
hasil["juli"] = dict(e=E_JULI, a=E_JULI_A, b=E_JULI_B, produksi=PRODUKSI_JULI, hari=HARI_PENUH_JULI, e_tahun=E_KURTAIL,
                     scr_awal=PRODUKSI_JULI / (PRODUKSI_JULI + E_JULI), scr_akhir=(PRODUKSI_JULI + RASIO_SERAP * E_JULI) / (PRODUKSI_JULI + E_JULI))
# batas kritis: kurtailmen minimum agar payback <= 8 tahun (umur modul) dan <= 2 tahun (kriteria C-251)
hasil["S5_kritis"] = {str(n): round(((s5_inv / n + O_S5) / TARIF) / RASIO_SERAP) for n in (8, 2)}
hasil["S5_kritis_bulan"] = {k: v / E_JULI for k, v in hasil["S5_kritis"].items()}

# NPV 8 tahun S5 (asumsi C-251: r 6 %, eskalasi tarif 3 %, degradasi PV 0,5 %)
r, g, d = 0.06, 0.03, 0.005
A = hasil["S5"]["bersih"]
npv = -s5_inv
rows = []
for t in range(1, 9):
    ct = A * (1 + g) ** t * (1 - d) ** t
    pv = ct / (1 + r) ** t
    npv += pv
    rows.append((t, rp(ct), round(1 / (1 + r) ** t, 4), rp(pv), rp(npv)))
# IRR 8 tahun (bisection)
def _npv(rate):
    return -s5_inv + sum(A * (1 + g) ** t * (1 - d) ** t / (1 + rate) ** t for t in range(1, 9))
lo, hi = -0.99, 10.0
for _ in range(200):
    mid = (lo + hi) / 2
    lo, hi = (mid, hi) if _npv(mid) > 0 else (lo, mid)
hasil["S5_npv"] = dict(npv=rp(npv), rows=rows, irr=(lo + hi) / 2, bc=(npv + s5_inv) / s5_inv)

# S6 diverter komersial: satu beban resistif, paling banyak seluruh kurtailmen
s6_inv, s6_op = 7_500_000, 20_000
s6_b = E_KURTAIL * TARIF
hasil["S6"] = dict(inv=s6_inv, op=s6_op, e=E_KURTAIL, manfaat=rp(s6_b), bersih=rp(s6_b - s6_op),
                   payback=s6_inv / (s6_b - s6_op))

# Skenario hipotetis "setiap bulan seperti Juli 2026" (bulan dengan aki paling sering penuh, kurtailmen_bulanan.py).
# BUKAN angka tahunan: hanya batas atas berlabel untuk menunjukkan kapan S5 layak. Angka utama tetap E_KURTAIL.
import csv, os
_b = {r["bulan"]: r for r in csv.DictReader(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "kurtailmen_bulanan.csv")))}
_12 = [b for b in _b if "2025-09" <= b <= "2026-08"]
PORSI_JULI_PDF = 0.27      # analisis-data-dess.pdf: Juli 2026 = 27 % kurtailmen setahun (metode batas atas)
PORSI_JULI_INTERP = float(_b["2026-07"]["kwh_interp"]) / sum(float(_b[b]["kwh_interp"]) for b in _12)
def npv8(A):
    v = -s5_inv
    for t in range(1, 9):
        v += A * (1 + g) ** t * (1 - d) ** t / (1 + r) ** t
    return rp(v)
hasil["S5_juli"] = {}
for nama, porsi in (("pdf", PORSI_JULI_PDF), ("interp", PORSI_JULI_INTERP)):
    e_bulan = porsi * E_AKTUAL_12BLN
    s = s5(e_bulan * 12)
    hasil["S5_juli"][nama] = dict(porsi=porsi, e_bulan=e_bulan, e_tahun=e_bulan * 12, npv=npv8(s["bersih"]), **s)
hasil["bulanan"] = {b: dict(hari_lengkap=int(float(_b[b]["hari_lengkap"])), hari_penuh=int(float(_b[b]["hari_penuh"])),
                            jam_penuh=float(_b[b]["jam_penuh"]), porsi=float(_b[b]["kwh_interp"]) / sum(float(_b[x]["kwh_interp"]) for x in _12))
                    for b in _12}

hasil["serap_pompa"] = SERAP_POMPA
hasil["c_siklus"] = C_SIKLUS

if __name__ == "__main__":
    print(json.dumps(hasil, indent=1, ensure_ascii=False))
