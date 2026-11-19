"""
hari_dess.py — deret harian data Dess per 5 menit untuk grafik "Produksi PV, Beban & Baterai" / demo cara kerja alat di
Simulasi Beban (SPEC 7.48, 7.55). Semua kolom = rata-rata data TERUKUR inverter.

Masukan : dess-bersih.csv (hasil bersihkan_dess.py)
Keluaran: dess-harian-5menit.csv (atau --menit lain), satu baris per HARI LENGKAP (data >= 22 jam), tanpa nomor seri:
  tanggal, pv, beban, v, aki
  pv / beban / aki = 288 angka bulat W dipisah ";" (aki = tegangan × arus aki, + mengisi / − menyuplai)
  v = 288 angka tegangan aki × 100 (V) dipisah ";"; slot tanpa sampel dibiarkan kosong

Pakai (Git Bash):
  python data/hari_dess.py C:/capstone/data-dess/dess-bersih.csv -o data --tanggal 2026-07-01 --nama dess-demo-5menit.csv
  (demo Simulasi Cara Kerja Alat memakai satu hari 1 Jul 2026, SPEC 7.56 dan 7.98; tanpa --tanggal = semua hari lengkap)
"""
import argparse
import os

import pandas as pd

CELAH_MAKS_JAM = 0.5
JAM_LENGKAP = 22


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("-o", "--keluar", default="data")
    ap.add_argument("--menit", type=int, default=5)
    ap.add_argument("--tanggal", nargs="*", help="hanya tanggal ini (YYYY-MM-DD); kosong = semua hari lengkap")
    ap.add_argument("--nama", help="nama file keluaran (bawaan dess-harian-<menit>menit.csv)")
    a = ap.parse_args()
    SLOT_MENIT = a.menit
    N_SLOT = 24 * 60 // SLOT_MENIT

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
    pilih = sorted(lengkap) if not a.tanggal else [t for t in a.tanggal if t in lengkap]
    for t in pilih:
        baris.append({"tanggal": t, "pv": deret(t, "pv"), "beban": deret(t, "beban"), "v": deret(t, "v", 100), "aki": deret(t, "aki")})
    os.makedirs(a.keluar, exist_ok=True)
    p = os.path.join(a.keluar, a.nama or f"dess-harian-{SLOT_MENIT}menit.csv")
    pd.DataFrame(baris).to_csv(p, index=False)
    print(f"{len(baris)} hari -> {p} ({os.path.getsize(p) // 1024} KB)")


if __name__ == "__main__":
    main()
