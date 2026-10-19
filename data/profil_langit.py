"""Profil langit dari data Dess Monitor (SPEC.md bagian 5.3): bahan simulator matahari, musim, dan awan.

Pakai:  python profil_langit.py C:/capstone/data-dess/dess-bersih.csv -o data
        (dess-bersih.csv = hasil bersihkan_dess.py dari 13 file Excel; data mentah TIDAK masuk repo)
Butuh:  pandas, numpy

Hasil (aman di repo: tanpa nomor seri, daya dinormalisasi per kWp):
  profil-langit-bulanan.csv   bulan, jam (slot 15 menit), potensi_w_per_kwp (langit cerah), elevasi_deg, n_hari
  indeks-langit-15menit.csv   tanggal, jam, k (indeks langit 0–1,5), terbatas (1 = aki penuh, daya ditahan SCC)
  ringkasan-harian.csv        tanggal, lengkap, pv_kwh_per_kwp, k_harian, kategori, aki_penuh, jam_penuh_pertama, jam_terbatas

Metode (sama dengan analisis-data-dess.pdf):
  - Energi = Σ daya × Δt, Δt dibatasi ≤ 15 menit. Hari lengkap = data ≥ 22 jam.
  - Aki penuh / kurtailmen = tegangan aki ≥ 52,3 V saat PV > 0. Sampel ini dibuang saat menghitung potensi & awan.
  - Potensi (langit cerah) = persentil-90 daya PV per bulan per slot 15 menit (minimal 10 hari data).
  - Indeks langit k = daya PV ÷ potensi. k ≈ 1 cerah, k < 0,5 mendung tebal.
  - Elevasi matahari: rumus NOAA (akurasi ±0,1°) untuk koordinat KOTA Yogyakarta (bukan alamat rumah).
"""
import argparse
import os

import numpy as np
import pandas as pd

LAT, LON, TZ = -7.80, 110.37, 7  # kota Yogyakarta, WIB
KWP = 4.95  # kapasitas PV rumah studi kasus
V_PENUH = 52.3  # V, aki LFP rumah dianggap penuh (setelan 52,5 V)
SLOT = 15  # menit
DT_MAKS = 15 * 60  # detik
MIN_HARI = 10  # minimal hari data per (bulan, slot) untuk persentil-90
AMBANG_SIANG = 20  # W/kWp: di bawah ini dianggap belum/tidak siang (fajar, senja)


def elevasi_matahari(waktu: pd.Series) -> np.ndarray:
    """Elevasi matahari (derajat) untuk waktu WIB naif, rumus NOAA General Solar Position."""
    hari = waktu.dt.dayofyear.to_numpy()
    jam = (waktu.dt.hour + waktu.dt.minute / 60 + waktu.dt.second / 3600).to_numpy()
    g = 2 * np.pi / 365 * (hari - 1 + (jam - 12) / 24)
    eqtime = 229.18 * (0.000075 + 0.001868 * np.cos(g) - 0.032077 * np.sin(g) - 0.014615 * np.cos(2 * g) - 0.040849 * np.sin(2 * g))
    dekl = (
        0.006918 - 0.399912 * np.cos(g) + 0.070257 * np.sin(g) - 0.006758 * np.cos(2 * g)
        + 0.000907 * np.sin(2 * g) - 0.002697 * np.cos(3 * g) + 0.00148 * np.sin(3 * g)
    )
    tst = jam * 60 + eqtime + 4 * LON - 60 * TZ  # waktu matahari sejati (menit)
    sudut_jam = np.radians(tst / 4 - 180)
    lat = np.radians(LAT)
    cos_zen = np.sin(lat) * np.sin(dekl) + np.cos(lat) * np.cos(dekl) * np.cos(sudut_jam)
    return 90 - np.degrees(np.arccos(np.clip(cos_zen, -1, 1)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv", help="dess-bersih.csv dari bersihkan_dess.py")
    ap.add_argument("-o", "--out", default=".", help="folder hasil")
    a = ap.parse_args()

    df = pd.read_csv(a.csv, usecols=["ts", "pv_w", "bat_v"])
    df["ts"] = pd.to_datetime(df["ts"].str[:19])  # sudah WIB (+07:00)
    df = df.dropna(subset=["ts"]).drop_duplicates("ts").sort_values("ts").reset_index(drop=True)
    df["dt"] = df["ts"].diff().shift(-1).dt.total_seconds().fillna(300).clip(upper=DT_MAKS)
    df["tanggal"] = df["ts"].dt.date
    df["bulan"] = df["ts"].dt.strftime("%Y-%m")
    df["slot"] = (df["ts"].dt.hour * 60 + df["ts"].dt.minute) // SLOT
    df["terbatas"] = (df["bat_v"] >= V_PENUH) & (df["pv_w"] > 0)

    # Hari lengkap (≥ 22 jam data)
    jam_data = df.groupby("tanggal")["dt"].sum() / 3600
    lengkap = jam_data >= 22

    # Potensi langit cerah: persentil-90 per bulan per slot, tanpa sampel aki penuh
    bebas = df[~df["terbatas"] & df["pv_w"].notna()]
    grup = bebas.groupby(["bulan", "slot"])
    pot = grup["pv_w"].quantile(0.9).rename("potensi_w")
    n_hari = grup["tanggal"].nunique().rename("n_hari")
    profil = pd.concat([pot, n_hari], axis=1).reset_index()
    profil.loc[profil["n_hari"] < MIN_HARI, "potensi_w"] = np.nan
    profil["potensi_w_per_kwp"] = profil["potensi_w"] / KWP
    tengah = pd.to_datetime(profil["bulan"] + "-15") + pd.to_timedelta(profil["slot"] * SLOT + SLOT / 2, unit="min")
    profil["elevasi_deg"] = elevasi_matahari(tengah).round(1)
    profil["jam"] = profil["slot"].map(lambda s: f"{s * SLOT // 60:02d}:{s * SLOT % 60:02d}")

    # Indeks langit per sampel → rata-rata per slot 15 menit per hari
    df = df.merge(profil[["bulan", "slot", "potensi_w"]], on=["bulan", "slot"], how="left")
    siang = df["potensi_w"] >= AMBANG_SIANG * KWP
    df["k"] = np.where(siang & ~df["terbatas"], (df["pv_w"] / df["potensi_w"]).clip(0, 1.5), np.nan)
    ds = df[siang].groupby(["tanggal", "slot"]).agg(k=("k", "mean"), terbatas=("terbatas", "max")).reset_index()
    ds["jam"] = ds["slot"].map(lambda s: f"{s * SLOT // 60:02d}:{s * SLOT % 60:02d}")

    # Ringkasan harian
    df["e_pv"] = df["pv_w"].fillna(0) * df["dt"] / 3600  # Wh
    bersih = df[siang & ~df["terbatas"]]
    k_harian = (bersih["pv_w"] * bersih["dt"]).groupby(bersih["tanggal"]).sum() / (bersih["potensi_w"] * bersih["dt"]).groupby(bersih["tanggal"]).sum()
    penuh = df[df["terbatas"]]
    rh = pd.DataFrame({
        "lengkap": lengkap,
        "pv_kwh_per_kwp": df.groupby("tanggal")["e_pv"].sum() / 1000 / KWP,
        "k_harian": k_harian,
        "aki_penuh": penuh.groupby("tanggal").size().reindex(jam_data.index, fill_value=0) > 0,
        "jam_penuh_pertama": penuh.groupby("tanggal")["ts"].min().dt.strftime("%H:%M"),
        "jam_terbatas": (penuh.groupby("tanggal")["dt"].sum() / 3600).reindex(jam_data.index, fill_value=0),
    })
    rh["kategori"] = pd.cut(rh["k_harian"], [-1, 0.5, 0.8, 9], labels=["mendung", "berawan", "cerah"])
    rh.index.name = "tanggal"

    # Simpan
    os.makedirs(a.out, exist_ok=True)
    profil.dropna(subset=["potensi_w_per_kwp"]).query("potensi_w_per_kwp >= @AMBANG_SIANG")[
        ["bulan", "jam", "potensi_w_per_kwp", "elevasi_deg", "n_hari"]
    ].round({"potensi_w_per_kwp": 1}).to_csv(os.path.join(a.out, "profil-langit-bulanan.csv"), index=False)
    ds[["tanggal", "jam", "k", "terbatas"]].assign(k=ds["k"].round(2), terbatas=ds["terbatas"].astype(int)).to_csv(
        os.path.join(a.out, "indeks-langit-15menit.csv"), index=False
    )
    rh.round({"pv_kwh_per_kwp": 2, "k_harian": 2, "jam_terbatas": 2}).to_csv(os.path.join(a.out, "ringkasan-harian.csv"))

    # Cek terhadap analisis-data-dess.pdf
    L = rh[rh["lengkap"]]
    jp = L["jam_penuh_pertama"].dropna()
    menit = jp.map(lambda s: int(s[:2]) * 60 + int(s[3:]))
    print(f"Data: {df['ts'].iloc[0]} s/d {df['ts'].iloc[-1]}, {len(df)} sampel, {len(rh)} hari, {len(L)} hari lengkap")
    print(f"PV rata-rata hari lengkap : {L['pv_kwh_per_kwp'].mean() * KWP:.2f} kWh/hari ({L['pv_kwh_per_kwp'].mean():.2f} kWh/kWp)  [PDF: 21,3 / 4,3]")
    print(f"Hari aki penuh (lengkap)  : {int(L['aki_penuh'].sum())} dari {len(L)}  [PDF: 44 dari 299]")
    print(f"Jam terbatas (hari lengkap): {L['jam_terbatas'].sum():.0f} jam  [PDF: 99]")
    if len(menit):
        print(f"Aki mulai penuh           : {jp.min()}-{jp.max()}, median {int(menit.median()) // 60:02d}:{int(menit.median()) % 60:02d}  [PDF: 12.41-16.43, median 14.43]")
    print("\nPer bulan (hari lengkap): hari, PV kWh/kWp/hari, k rata-rata, hari cerah/berawan/mendung, hari aki penuh")
    for b, g in L.groupby(pd.to_datetime(L.index).strftime("%Y-%m")):
        kat = g["kategori"].value_counts()
        print(f"  {b}: {len(g):2d} hari  PV {g['pv_kwh_per_kwp'].mean():.2f}  k {g['k_harian'].mean():.2f}  "
              f"{kat.get('cerah', 0):2d}/{kat.get('berawan', 0):2d}/{kat.get('mendung', 0):2d}  penuh {int(g['aki_penuh'].sum())}")


if __name__ == "__main__":
    main()
