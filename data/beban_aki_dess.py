"""
beban_aki_dess.py — rata-rata beban rumah & aki dari data Dess Monitor (SPEC 5.3, 7.40).

Masukan : dess-bersih.csv (hasil bersihkan_dess.py; kolom ts, pv_w, pv_v, bat_v, bat_i, soc, load_w, ...)
Keluaran: (per kWp/tanpa nomor seri, aman masuk repo)
  beban-aki-bulanan.csv  bulan, n_hari (hari lengkap >= 22 jam data), rata-rata per hari: beban_kwh, pv_kwh,
                         aki_isi_kwh (energi masuk aki), aki_keluar_kwh (energi keluar aki), aki_v_rata, aki_v_min,
                         aki_v_maks (rata-rata minimum/maksimum harian), beban_puncak_w (rata-rata puncak harian)
                         + tanggal_awal, tanggal_akhir (hari lengkap pertama & terakhir bulan itu)
  beban-aki-perjam.csv   periode ("12" = 12 bulan terakhir yang ADA datanya, "semua" = seluruh data), dari, sampai
                         (tanggal sampel pertama & terakhir periode), jam (0..23), beban_w, aki_w (+ mengisi / − menyuplai),
                         aki_v, pv_w, n_sampel
Semua angka = RATA-RATA DATA TERUKUR, bukan prediksi. Bulan baru: unduh ekspor Excel dari Dess Monitor, jalankan
bersihkan_dess.py lalu skrip ini lagi; periode "12" otomatis bergeser ke 12 bulan terakhir.

Arus aki Dess: positif = mengisi, negatif = menyuplai (malam hari bernilai negatif).
Energi diintegrasikan pakai selisih waktu asli antar sampel; celah > 30 menit tidak diintegrasikan.

Pakai (Git Bash):
  python data/beban_aki_dess.py C:/capstone/data-dess/dess-bersih.csv -o data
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
    a = ap.parse_args()

    d = pd.read_csv(a.csv)
    d["ts"] = pd.to_datetime(d["ts"].str.slice(0, 19))  # waktu lokal WIB (tanpa zona)
    d = d.sort_values("ts").reset_index(drop=True)
    for k in ["pv_w", "bat_v", "bat_i", "load_w"]:
        d[k] = pd.to_numeric(d[k], errors="coerce")
    d = d.dropna(subset=["bat_v", "bat_i", "load_w"])
    d["aki_w"] = d["bat_v"] * d["bat_i"]

    # Energi per sampel = daya × selisih waktu ke sampel berikutnya
    dt = (d["ts"].shift(-1) - d["ts"]).dt.total_seconds() / 3600
    dt = dt.where((dt > 0) & (dt <= CELAH_MAKS_JAM), 0).fillna(0)
    d["dt"] = dt
    d["tanggal"] = d["ts"].dt.date
    d["bulan"] = d["ts"].dt.strftime("%Y-%m")
    d["jam"] = d["ts"].dt.hour
    d["e_beban"] = d["load_w"] * dt / 1000
    d["e_pv"] = d["pv_w"].fillna(0) * dt / 1000
    d["e_isi"] = d["aki_w"].clip(lower=0) * dt / 1000
    d["e_keluar"] = (-d["aki_w"]).clip(lower=0) * dt / 1000

    harian = d.groupby("tanggal").agg(
        bulan=("bulan", "first"),
        jam_data=("dt", "sum"),
        beban_kwh=("e_beban", "sum"),
        pv_kwh=("e_pv", "sum"),
        aki_isi_kwh=("e_isi", "sum"),
        aki_keluar_kwh=("e_keluar", "sum"),
        aki_v_rata=("bat_v", "mean"),
        aki_v_min=("bat_v", "min"),
        aki_v_maks=("bat_v", "max"),
        beban_puncak_w=("load_w", "max"),
    )
    harian["tanggal_str"] = [str(t) for t in harian.index]
    lengkap = harian[harian["jam_data"] >= JAM_LENGKAP]
    bulanan = lengkap.groupby("bulan").agg(
        n_hari=("beban_kwh", "size"),
        beban_kwh=("beban_kwh", "mean"),
        pv_kwh=("pv_kwh", "mean"),
        aki_isi_kwh=("aki_isi_kwh", "mean"),
        aki_keluar_kwh=("aki_keluar_kwh", "mean"),
        aki_v_rata=("aki_v_rata", "mean"),
        aki_v_min=("aki_v_min", "mean"),
        aki_v_maks=("aki_v_maks", "mean"),
        beban_puncak_w=("beban_puncak_w", "mean"),
        tanggal_awal=("tanggal_str", "min"),
        tanggal_akhir=("tanggal_str", "max"),
    )
    # Bulan tanpa hari lengkap tetap ditulis (kosong) supaya sumbu 13 bulan utuh
    semua_bulan = sorted(d["bulan"].unique())
    bulanan = bulanan.reindex(semua_bulan)
    bulanan["n_hari"] = bulanan["n_hari"].fillna(0).astype(int)

    os.makedirs(a.keluar, exist_ok=True)
    p1 = os.path.join(a.keluar, "beban-aki-bulanan.csv")
    bulanan.round(3).to_csv(p1, index_label="bulan")

    baris = []
    for periode, mulai in [("12", semua_bulan[-12]), ("semua", semua_bulan[0])]:
        x = d[d["bulan"] >= mulai]
        g = x.groupby("jam").agg(beban_w=("load_w", "mean"), aki_w=("aki_w", "mean"), aki_v=("bat_v", "mean"), pv_w=("pv_w", "mean"), n_sampel=("load_w", "size"))
        g.insert(0, "sampai", str(x["tanggal"].max()))
        g.insert(0, "dari", str(x["tanggal"].min()))
        g.insert(0, "periode", periode)
        baris.append(g.reset_index())
    perjam = pd.concat(baris)[["periode", "dari", "sampai", "jam", "beban_w", "aki_w", "aki_v", "pv_w", "n_sampel"]]
    p2 = os.path.join(a.keluar, "beban-aki-perjam.csv")
    perjam.round(2).to_csv(p2, index=False)

    print(f"sampel {len(d)}, hari lengkap {len(lengkap)} ({lengkap.index.min()} s.d. {lengkap.index.max()})")
    print(f"rata-rata hari lengkap: beban {lengkap['beban_kwh'].mean():.2f} kWh, PV {lengkap['pv_kwh'].mean():.2f} kWh, "
          f"aki masuk {lengkap['aki_isi_kwh'].mean():.2f} kWh, aki keluar {lengkap['aki_keluar_kwh'].mean():.2f} kWh, "
          f"V {lengkap['aki_v_rata'].mean():.2f} (min {lengkap['aki_v_min'].mean():.2f}, maks {lengkap['aki_v_maks'].mean():.2f})")
    print(bulanan.round(2).to_string())
    print(perjam.round(1).to_string(index=False))
    print("->", p1, p2)


if __name__ == "__main__":
    main()
