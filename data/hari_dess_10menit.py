"""
hari_dess_10menit.py — deret harian data Dess per 10 menit untuk grafik "Produksi PV, Beban & Baterai" di Simulasi
Beban (SPEC 7.48). Semua kolom = rata-rata data TERUKUR inverter (bukan prediksi).

Masukan : dess-bersih.csv (hasil bersihkan_dess.py)
Keluaran: dess-harian-10menit.csv, satu baris per HARI LENGKAP (data >= 22 jam), tanpa nomor seri:
  tanggal, pv, beban, v, aki
  pv / beban / aki = 144 angka bulat W dipisah ";" (aki = tegangan × arus aki, + mengisi / − menyuplai)
  v = 144 angka tegangan aki × 100 (V) dipisah ";"; slot tanpa sampel dibiarkan kosong

Pakai (Git Bash):
  python data/hari_dess_10menit.py C:/capstone/data-dess/dess-bersih.csv -o data
"""
import argparse
import os

import pandas as pd

SLOT_MENIT = 10
N_SLOT = 24 * 60 // SLOT_MENIT
CELAH_MAKS_JAM = 0.5
JAM_LENGKAP = 22


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("-o", "--keluar", default="data")
    a = ap.parse_args()

    d = pd.read_csv(a.csv)
    d["ts"] = pd.to_datetime(d["ts"].str.slice(0, 19))  # waktu lokal WIB
    d = d.sort_values("ts").reset_index(drop=True)
    for k in ["pv_w", "bat_v", "bat_i", "load_w"]:
        d[k] = pd.to_numeric(d[k], errors="coerce")
    d = d.dropna(subset=["bat_v", "bat_i", "load_w"])
    d["aki_w"] = d["bat_v"] * d["bat_i"]
    dt = (d["ts"].shift(-1) - d["ts"]).dt.total_seconds() / 3600
    d["dt"] = dt.where((dt > 0) & (dt <= CELAH_MAKS_JAM), 0).fillna(0)
    d["tanggal"] = d["ts"].dt.strftime("%Y-%m-%d")
    d["slot"] = (d["ts"].dt.hour * 60 + d["ts"].dt.minute) // SLOT_MENIT

    jam = d.groupby("tanggal")["dt"].sum()
    lengkap = set(jam[jam >= JAM_LENGKAP].index)
    g = d[d["tanggal"].isin(lengkap)].groupby(["tanggal", "slot"]).agg(
        pv=("pv_w", "mean"), beban=("load_w", "mean"), v=("bat_v", "mean"), aki=("aki_w", "mean")
    )

    def deret(t, kolom, kali=1):
        x = g.loc[t][kolom].reindex(range(N_SLOT))
        return ";".join("" if pd.isna(v) else str(int(round(v * kali))) for v in x)

    baris = []
    for t in sorted(lengkap):
        baris.append({"tanggal": t, "pv": deret(t, "pv"), "beban": deret(t, "beban"), "v": deret(t, "v", 100), "aki": deret(t, "aki")})
    os.makedirs(a.keluar, exist_ok=True)
    p = os.path.join(a.keluar, "dess-harian-10menit.csv")
    pd.DataFrame(baris).to_csv(p, index=False)
    print(f"{len(baris)} hari lengkap ({min(lengkap)} s.d. {max(lengkap)}) -> {p} ({os.path.getsize(p) // 1024} KB)")


if __name__ == "__main__":
    main()
