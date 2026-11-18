"""
buat_before_after.py — Tabel 5.3 dan Gambar before-after purwarupa dari dua CSV "Unduh data rentang" (halaman Riwayat Data).

Pakai:
    python buat_before_after.py hari_ems_mati.csv hari_ems_aktif.csv      (dua hari)
    python buat_before_after.py satu_hari.csv --bagi 12:30                  (satu hari, dua sesi)

Mode satu hari: sebelum jam --bagi = sesi EMS mati (semua kanal MANUAL OFF), mulai jam --bagi = sesi EMS aktif (semua
kanal AUTO). Kedua sesi sebaiknya sama panjang dan sama-sama saat aki penuh, misalnya 11.30-12.30 dan 12.30-13.30.

Hari EMS mati  : ketiga kanal MANUAL OFF sepanjang hari (beban tidak pernah dinyalakan otomatis).
Hari EMS aktif : ketiga kanal AUTO sepanjang hari (firmware menyalakan/melepas beban sendiri).
Cuaca TIDAK dipakai untuk memasangkan hari: indikator dinyatakan terhadap waktu surplus hari itu sendiri.

Satu baris CSV = satu menit, Δt = 1/60 jam. Kolom yang dipakai (SPEC 7.92 dan 7.94):
    aki_v, aki_a, aki_w (INA226; arus positif = mengisi aki), ac_w_rata (PZEM-004T),
    ch1..ch3 (1 = relai menyala), ch1_mode..ch3_mode, ch1_detik_nyala..ch3_detik_nyala, limit, data_uji
Baris data_uji = 1 (ESP32 palsu) dibuang.

Indikator:
    T_s     = menit limit = 1 (aki penuh dan tegangan ≥ float − 0,1 V; SCC menahan → ada surplus PV)
    T_b     = menit limit = 1 dan semua kanal mati (surplus terbuang)
    η       = (T_s − T_b) ÷ T_s × 100 %
    E_serap = Σ ac_w_rata × Δt pada menit ada kanal AUTO menyala dan arus aki ≥ 0 (beban dipasok PV, aki tidak keluar arus)
    E_aki   = Σ |aki_w| × Δt pada menit ada kanal AUTO menyala dan arus aki < 0 (aki ikut menanggung beban)
    pindah  = jumlah perubahan ch1..ch3 (0→1 atau 1→0) selama kanal itu AUTO

Keluaran: before_after_uji.json (dibaca isi_bab5_lain.js) dan gambar/as_before_after_uji.png.
"""
import csv
import json
import sys
from datetime import datetime

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

DT = 1 / 60
SESI = False   # True = satu hari dibagi dua sesi (--bagi)
KANAL = ("ch1", "ch2", "ch3")


def angka(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def baca(path):
    hasil = []
    with open(path, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            if r.get("data_uji") == "1":
                continue
            if "limit" not in r:
                sys.exit(f"{path}: kolom 'limit' tidak ada. Unduh ulang CSV dari dashboard versi terbaru (SPEC 7.94).")
            nyala = {}
            for k in KANAL:
                det = angka(r.get(f"{k}_detik_nyala"))
                nyala[k] = det > 0 if det is not None else r.get(k) == "1"
            hasil.append({
                "t": datetime.strptime(r["waktu_wib"], "%Y-%m-%d %H:%M:%S"),
                "v": angka(r.get("aki_v")),
                "a": angka(r.get("aki_a")),
                "w": angka(r.get("aki_w")),
                "ac": angka(r.get("ac_w_rata")),
                "limit": r.get("limit") == "1",
                "on": nyala,
                "relai": {k: r.get(k) == "1" for k in KANAL},
                "auto": {k: r.get(f"{k}_mode") == "AUTO" for k in KANAL},
            })
    if not hasil:
        sys.exit(f"{path}: tidak ada baris data alat.")
    return hasil


def indikator(b):
    ts = sum(1 for x in b if x["limit"])
    tb = sum(1 for x in b if x["limit"] and not any(x["on"].values()))
    auto_on = lambda x: any(x["on"][k] and x["auto"][k] for k in KANAL)
    serap = sum((x["ac"] or 0) * DT for x in b if auto_on(x) and (x["a"] or 0) >= 0)
    aki = sum(abs(x["w"] or 0) * DT for x in b if auto_on(x) and (x["a"] or 0) < 0)
    pindah = 0
    for k in KANAL:
        for p, q in zip(b, b[1:]):
            if q["auto"][k] and p["relai"][k] != q["relai"][k]:
                pindah += 1
    eta = (ts - tb) / ts * 100 if ts else None
    return {"ts": ts, "tb": tb, "eta": eta, "serap": serap, "aki": aki, "pindah": pindah,
            "tanggal": b[0]["t"].strftime("%d/%m/%Y") + (" " + b[0]["t"].strftime("%H.%M") + "–" + b[-1]["t"].strftime("%H.%M") if SESI else ""), "menit": len(b)}


def f1(x):
    return "–" if x is None else f"{x:.1f}".replace(".", ",")


def main():
    global SESI
    arg = sys.argv[1:]
    if len(arg) == 3 and arg[1] == "--bagi":
        SESI = True
        jam, menit = (int(x) for x in arg[2].split(":"))
        semua = baca(arg[0])
        batas = lambda x: (x["t"].hour, x["t"].minute) < (jam, menit)
        mati, aktif = [x for x in semua if batas(x)], [x for x in semua if not batas(x)]
        if not mati or not aktif:
            sys.exit("Salah satu sesi kosong; periksa jam --bagi.")
    elif len(arg) == 2:
        mati, aktif = baca(arg[0]), baca(arg[1])
    else:
        sys.exit(__doc__)
    A, B = indikator(mati), indikator(aktif)
    baris = [
        ["Tanggal/sesi uji (jumlah menit data)", f"{A['tanggal']} ({A['menit']})", f"{B['tanggal']} ({B['menit']})", "Dari CSV Unduh data rentang"],
        ["Waktu surplus T_s (menit)", str(A["ts"]), str(B["ts"]), "Menit limit = true"],
        ["Waktu surplus terbuang T_b (menit)", str(A["tb"]), str(B["tb"]), "Limit = true, semua kanal mati"],
        ["Porsi surplus dimanfaatkan η (%)", f1(A["eta"]), f1(B["eta"]), "(T_s − T_b) ÷ T_s"],
        ["Energi beban AUTO dipasok PV (Wh)", f1(A["serap"]), f1(B["serap"]), "PZEM-004T, arus aki ≥ 0"],
        ["Energi beban AUTO dari aki (Wh)", f1(A["aki"]), f1(B["aki"]), "INA226, arus aki < 0"],
        ["Jumlah pindah relai", str(A["pindah"]), str(B["pindah"]), "Perubahan ch1–ch3 saat AUTO"],
    ]
    json.dump({"baris": baris, "mati": A, "aktif": B}, open("before_after_uji.json", "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)

    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9})
    fig, axs = plt.subplots(2, 1, figsize=(8.6, 6.0), sharey=True)
    ac_maks = max([x["ac"] or 0 for x in mati + aktif] + [5]) * 1.15
    for ax, b, judul in ((axs[0], mati, f"{'Sesi' if SESI else 'Hari'} EMS mati ({A['tanggal']})"), (axs[1], aktif, f"{'Sesi' if SESI else 'Hari'} EMS aktif ({B['tanggal']})")):
        t = [x["t"] for x in b]
        ax.plot(t, [x["v"] for x in b], color="#1976D2", lw=1.1, label="Tegangan aki (V)")
        ax.fill_between(t, 0, 1, where=[x["limit"] for x in b], transform=ax.get_xaxis_transform(),
                        color="#FACC15", alpha=0.3, lw=0, label="Limit (aki penuh, surplus)")
        ax.set_ylabel("Tegangan aki (V)")
        ax.set_title(judul, loc="left", fontsize=9.5, weight="bold")
        ax2 = ax.twinx()
        ax2.plot(t, [x["ac"] if x["ac"] is not None else float("nan") for x in b], color="#B45309", lw=1.0, label="Daya AC beban (W)")
        ax2.set_ylabel("Daya AC (W)")
        ax2.set_ylim(0, ac_maks)
        ax.xaxis.set_major_formatter(mdates.DateFormatter("%H:%M"))
        h1, l1 = ax.get_legend_handles_labels()
        h2, l2 = ax2.get_legend_handles_labels()
        ax.legend(h1 + h2, l1 + l2, loc="upper left", fontsize=7.5, frameon=False)
    axs[1].set_xlabel("Waktu (WIB)")
    fig.tight_layout()
    fig.savefig("gambar/as_before_after_uji.png", dpi=200)
    for r in baris:
        print(" | ".join(r))


if __name__ == "__main__":
    main()
