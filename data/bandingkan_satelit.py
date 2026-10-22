"""Bandingkan data Dess (ringkasan-harian.csv) dengan data satelit/model cuaca per hari, untuk validasi.

Pakai:  python bandingkan_satelit.py ringkasan-harian.csv nasa-power-jam.csv open-meteo-jam.csv -o pembanding-harian.csv
Unduhan (gratis, tanpa akun; koordinat KOTA Yogyakarta -7,80; 110,37; 1 Agu 2025 - 31 Agu 2026, per jam):
  NASA POWER  (CERES SYN1deg): https://power.larc.nasa.gov/api/temporal/hourly/point?parameters=ALLSKY_SFC_SW_DWN,
              CLRSKY_SFC_SW_DWN,PRECTOTCORR&community=RE&latitude=-7.80&longitude=110.37&start=20250801&end=20260831&time-standard=LST&format=CSV
  Open-Meteo  (ERA5):          https://archive-api.open-meteo.com/v1/archive?latitude=-7.80&longitude=110.37&start_date=2025-08-01
              &end_date=2026-08-31&hourly=cloud_cover,shortwave_radiation,sunshine_duration&timezone=Asia%2FJakarta&format=csv
Hasil: pembanding-harian.csv (data publik + ringkasan Dess per kWp, aman di repo) dan korelasi di layar.
"""
import argparse

import pandas as pd


def baca_nasa(path):
    teks = open(path, encoding="utf-8").read().split("-END HEADER-")[-1]
    from io import StringIO

    df = pd.read_csv(StringIO(teks.strip()))
    df = df.replace(-999, pd.NA)
    df["tanggal"] = pd.to_datetime(dict(year=df.YEAR, month=df.MO, day=df.DY)).dt.date
    g = df.groupby("tanggal")[["ALLSKY_SFC_SW_DWN", "CLRSKY_SFC_SW_DWN"]].sum(min_count=24)
    hasil = pd.DataFrame({
        "nasa_ghi_kwh_m2": g["ALLSKY_SFC_SW_DWN"] / 1000,  # Wh/m² per jam → kWh/m² per hari
        "nasa_rasio_cerah": g["ALLSKY_SFC_SW_DWN"] / g["CLRSKY_SFC_SW_DWN"],  # 1 = secerah langit cerah
    })
    if "PRECTOTCORR" in df:
        # Hujan MERRA-2 (mm/jam). Unduhan 2 Jul 2026 berisi kode rusak 990 → hari dengan nilai > 100 mm/jam dibuang
        h = pd.to_numeric(df["PRECTOTCORR"], errors="coerce").where(lambda x: x <= 100)
        hasil["nasa_hujan_mm"] = h.groupby(df["tanggal"]).sum(min_count=24)
    return hasil


def baca_openmeteo(path):
    df = pd.read_csv(path, skiprows=3)
    df.columns = ["time", "awan", "ghi", "sinar_s"]
    df["time"] = pd.to_datetime(df["time"])
    df["tanggal"] = df["time"].dt.date
    siang = df[df["time"].dt.hour.between(8, 15)]  # 08.00-15.59 WIB
    return pd.DataFrame({
        "om_awan_siang_pct": siang.groupby("tanggal")["awan"].mean(),
        "om_ghi_kwh_m2": df.groupby("tanggal")["ghi"].sum() / 1000,
        "om_sinar_jam": df.groupby("tanggal")["sinar_s"].sum() / 3600,
    })


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ringkasan")
    ap.add_argument("nasa")
    ap.add_argument("openmeteo")
    ap.add_argument("-o", "--out", default="pembanding-harian.csv")
    a = ap.parse_args()

    dess = pd.read_csv(a.ringkasan, parse_dates=["tanggal"])
    dess["tanggal"] = dess["tanggal"].dt.date
    dess = dess.set_index("tanggal")[["lengkap", "pv_kwh_per_kwp", "k_harian", "aki_penuh"]]
    df = dess.join(baca_nasa(a.nasa), how="outer").join(baca_openmeteo(a.openmeteo), how="outer")
    df.index.name = "tanggal"
    df.round(3).to_csv(a.out)

    L = df[df["lengkap"] == True].astype(float, errors="ignore")  # noqa: E712
    def r(x, y):
        d = L[[x, y]].dropna().astype(float)
        return f"r = {d[x].corr(d[y]):+.2f}  ({len(d)} hari)"

    print(f"{len(df)} hari ditulis ke {a.out}. Korelasi pada hari lengkap Dess (1 = naik-turun persis bersamaan):")
    print(f"  Energi PV Dess  vs radiasi NASA (CERES)        : {r('pv_kwh_per_kwp', 'nasa_ghi_kwh_m2')}")
    print(f"  Energi PV Dess  vs radiasi Open-Meteo (ERA5)   : {r('pv_kwh_per_kwp', 'om_ghi_kwh_m2')}")
    print(f"  Indeks langit k vs rasio cerah NASA            : {r('k_harian', 'nasa_rasio_cerah')}")
    print(f"  Indeks langit k vs tutupan awan siang ERA5 (%) : {r('k_harian', 'om_awan_siang_pct')} (diharapkan negatif)")
    hilang = df["nasa_ghi_kwh_m2"].isna().sum()
    if hilang:
        print(f"  Catatan: {hilang} hari tanpa data NASA (belum dirilis / -999).")

    print("\nPer bulan: PV Dess kWh/kWp | radiasi NASA kWh/m2 | Open-Meteo kWh/m2 | awan siang ERA5 %")
    for b, g in L.groupby(pd.to_datetime(pd.Series(L.index, index=L.index)).dt.strftime("%Y-%m")):
        print(f"  {b}: {g['pv_kwh_per_kwp'].mean():5.2f} | {g['nasa_ghi_kwh_m2'].astype(float).mean():5.2f} | "
              f"{g['om_ghi_kwh_m2'].mean():5.2f} | {g['om_awan_siang_pct'].mean():5.1f}  ({len(g)} hari)")


if __name__ == "__main__":
    main()
