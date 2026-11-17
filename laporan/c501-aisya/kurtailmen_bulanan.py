"""Hari aki penuh dan kurtailmen per bulan dari data DESS (Subbab 1.5.5, skenario bulan puncak).

Metode sama dengan data/profil_langit.py: aki penuh = tegangan aki >= 52,3 V saat PV > 0.
kwh_atas  : potensi langit cerah (persentil-90) - PV aktual  (batas atas, hari berawan dianggap cerah)
kwh_interp: potensi x indeks awan hasil interpolasi slot tidak terbatas - PV aktual (dipakai untuk porsi bulanan)
Keluaran: kurtailmen_bulanan.csv. Data mentah dess-bersih.csv tidak ada di repo (folder data-dess lokal).
"""
import os, pandas as pd, numpy as np
KWP=4.95; SLOT=15
df=pd.read_csv(r"C:/capstone/data-dess/dess-bersih.csv")
df["ts"]=pd.to_datetime(df["ts"].str[:19])
df=df.sort_values("ts")
df["dt"]=df["ts"].diff().shift(-1).dt.total_seconds().fillna(300).clip(upper=900)
df["tanggal"]=df["ts"].dt.strftime("%Y-%m-%d"); df["bulan"]=df["ts"].dt.strftime("%Y-%m")
df["jam"]=((df.ts.dt.hour*60+df.ts.dt.minute)//SLOT*SLOT).map(lambda m:f"{m//60:02d}:{m%60:02d}")
df["terbatas"]=(df.bat_v>=52.3)&(df.pv_w>0)
pr=pd.read_csv(r"C:/capstone/dashboard-load-shifting/data/profil-langit-bulanan.csv")
pr["pot"]=pr.potensi_w_per_kwp*KWP
df=df.merge(pr[["bulan","jam","pot"]],on=["bulan","jam"],how="left")
ik=pd.read_csv(r"C:/capstone/dashboard-load-shifting/data/indeks-langit-15menit.csv")
# interpolasi k di slot terbatas per hari
ik["kk"]=np.where(ik.terbatas==1,np.nan,ik.k)
ik["kk"]=ik.groupby("tanggal")["kk"].transform(lambda s:s.interpolate(limit_direction="both")).clip(upper=1.0)
df=df.merge(ik[["tanggal","jam","kk"]],on=["tanggal","jam"],how="left")
t=df[df.terbatas&df.pot.notna()].copy()
t["atas"]=(t.pot-t.pv_w).clip(lower=0)*t.dt/3.6e6
t["interp"]=(t.pot*t.kk.fillna(1)-t.pv_w).clip(lower=0)*t.dt/3.6e6
jam=df.groupby("tanggal").dt.sum()/3600; lengkap=set(jam[jam>=22].index)
hari=df.groupby("bulan").tanggal.nunique()
hl=df[df.tanggal.isin(lengkap)].groupby("bulan").tanggal.nunique()
r=pd.DataFrame({"hari_data":hari,"hari_lengkap":hl,
 "hari_penuh":t.groupby("bulan").tanggal.nunique(),
 "jam_penuh":t.groupby("bulan").dt.sum()/3600,
 "kwh_atas":t.groupby("bulan").atas.sum(),"kwh_interp":t.groupby("bulan").interp.sum()}).fillna(0)
pd.set_option("display.width",200); print(r.round(2)); print(r.sum().round(1))
r.round(3).to_csv(os.path.dirname(os.path.abspath(__file__)) + "/kurtailmen_bulanan.csv")
