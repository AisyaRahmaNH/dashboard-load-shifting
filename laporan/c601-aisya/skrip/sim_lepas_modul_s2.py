"""Metode selisih: lintasan aki asli Juli 2026 dipakai sebagai patokan. Melepas k dari 9 modul mengurangi daya PV
sebesar k/9 x potensi PV. Pengurangan itu lebih dulu 'dibayar' oleh PV yang memang terpangkas (saat aki penuh);
sisanya membuat aki lebih kosong daripada aslinya (defisit D). Saat aki asli penuh dan terpangkas lagi,
surplus mengisi kembali D sebelum terhitung terbuang. Bila D melebihi isi aki asli (SoC inverter x 24 kWh),
selisihnya adalah beban yang tidak terlayani (PLN hampir selalu tidak ada pada Juli 2026).
Pemakaian: python sim_lepas_modul2.py "Data Bulan Juli 2026.xlsx"
"""
import sys, datetime as dt, openpyxl
from collections import defaultdict
sys.stdout.reconfigure(encoding="utf-8")

wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
it = wb["sheet1"].iter_rows(values_only=True)
ix = {h: i for i, h in enumerate(next(it))}
rows = []
for r in it:
    try:
        t = dt.datetime.strptime(str(r[ix["timestamp"]]), "%Y-%m-%d %H:%M:%S")
        pv = float(r[ix["PV1 Input Power(W)"]]) + float(r[ix["PV2 Input Power(W)"]])
        v = float(r[ix["Battery Voltage(V)"]]); soc = float(r[ix["Battery Capacity(%)"]])
    except (TypeError, ValueError):
        continue
    rows.append((t, pv, v, soc))
rows.sort()
skala = {r[0].date(): r[4] for r in wb["Energi Terbuang Juli"].iter_rows(min_row=21, max_row=51, values_only=True)
         if isinstance(r[0], dt.datetime)}
jam = defaultdict(list)
for t, pv, _, _ in rows:
    if t.date() == dt.date(2026, 7, 8):
        jam[t.hour].append(pv)
ref = {h: sum(x) / len(x) for h, x in jam.items()}

KAP = 24.0
sampel = []
for k, (t, pv, v, soc) in enumerate(rows):
    dtj = 5 / 60 if k == 0 else min((t - rows[k - 1][0]).total_seconds() / 3600, 10 / 60)
    penuh = v >= 52.4
    pot = max(pv, ref.get(t.hour, 0) * skala.get(t.date(), 1)) if penuh else pv
    sampel.append((t, dtj, pv, pot, penuh, soc / 100 * KAP))


def jalankan(lepas):
    D = 0.0; terbuang = 0.0; kurang = 0.0; hari = set(); pv_pakai = 0.0; d_maks = 0.0
    for t, dtj, pv, pot, penuh, isi in sampel:
        r = pot * lepas / 9 * dtj / 1000            # kWh potensi yang hilang karena modul dilepas
        c = (pot - pv) * dtj / 1000                 # kWh terpangkas pada kondisi asli
        sisa = c - r
        if sisa >= 0:
            serap = min(D, sisa); D -= serap; buang = sisa - serap
        else:
            D += -sisa; buang = 0.0
        if buang > 1e-9:
            terbuang += buang; hari.add(t.date())
        if D > isi:
            kurang += D - isi; D = isi
        d_maks = max(d_maks, D)
        pv_pakai += pot * (9 - lepas) / 9 * dtj / 1000 - buang
    return terbuang, len(hari), kurang, pv_pakai, d_maks

print("dilepas | modul | kWp  | PV terpakai | terbuang | hari ada PV terbuang | beban tak terlayani | aki maks lebih kosong")
for lepas in range(0, 5):
    tb, hr, ku, pk, dm = jalankan(lepas)
    print("%7d | %5d | %4.2f | %8.1f kWh | %5.1f kWh | %20d | %14.1f kWh | %6.1f kWh" % (lepas, 9 - lepas, (9 - lepas) * 0.55, pk, tb, hr, ku, dm))
for x in (0.25, 0.5, 0.75):
    tb, hr, ku, pk, dm = jalankan(x)
    print("lepas %.2f modul: terbuang %.1f kWh, %d hari, tak terlayani %.1f kWh" % (x, tb, hr, ku))
