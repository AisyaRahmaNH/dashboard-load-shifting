"""Ubah ekspor Excel Dess Monitor jadi CSV bersih (9 kolom) untuk dashboard/simulator.

Pakai:  python bersihkan_dess.py file1.xlsx [file2.xlsx ...] -o dess-bersih.csv
Butuh:  pip install pandas openpyxl
Beberapa file sekaligus boleh; baris dobel (timestamp sama) dibuang.
"""
import argparse
import pandas as pd

KOLOM = {
    "timestamp": "ts",
    "PV1 Input Power(W)": "pv_w",
    "PV1 Input Voltage(V)": "pv_v",
    "Battery Voltage(V)": "bat_v",
    "Battery Capacity(%)": "soc",
    "Battery Charging Current(A)": "bat_chg_a",
    "Battery Discharge Current(A)": "bat_dis_a",
    "AC Output Active Power(W)": "load_w",
    "MPPT1 Charger Status": "mppt",
    "Line Power Direction": "line_dir",
}


def baca(path):
    df = pd.read_excel(path, dtype=str)
    hilang = [k for k in KOLOM if k not in df.columns]
    if hilang:
        raise SystemExit(f"{path}: kolom tidak ditemukan: {hilang}")
    df = df[list(KOLOM)].rename(columns=KOLOM)
    df["ts"] = pd.to_datetime(df["ts"])
    for c in ["pv_w", "pv_v", "bat_v", "soc", "bat_chg_a", "bat_dis_a", "load_w"]:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["bat_i"] = df["bat_chg_a"] - df["bat_dis_a"]
    df["grid_input"] = df["line_dir"].str.strip().str.lower().eq("input")
    return df[["ts", "pv_w", "pv_v", "bat_v", "bat_i", "soc", "load_w", "mppt", "grid_input"]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("-o", "--out", default="dess-bersih.csv")
    a = ap.parse_args()
    df = pd.concat([baca(f) for f in a.files]).drop_duplicates("ts").sort_values("ts")
    df["ts"] = df["ts"].dt.strftime("%Y-%m-%dT%H:%M:%S+07:00")
    df.to_csv(a.out, index=False)
    print(f"{len(df)} baris, {df['ts'].iloc[0]} s/d {df['ts'].iloc[-1]} -> {a.out}")


if __name__ == "__main__":
    main()
