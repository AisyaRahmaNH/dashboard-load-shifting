"""Membuat gambar bagian Aisya (C-501): diagram arsitektur, struktur database, alur akses,
grafik ekonomi, dan grafik RAB. Jalankan dari folder ini: python buat_gambar.py
"""
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

E = json.load(open("ekonomi.json", encoding="utf-8"))
OUT = "gambar/"
NAVY, BIRU, HIJAU, ORANYE, MERAH, ABU = "#0B2545", "#1976D2", "#15803D", "#B45309", "#C81E1E", "#64748B"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.spines.top": False,
                     "axes.spines.right": False})


def kotak(ax, x, y, w, h, judul, isi="", warna=BIRU, isi_size=8.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.08",
                                fc="white", ec=warna, lw=1.8))
    ax.add_patch(FancyBboxPatch((x, y + h - 0.42), w, 0.42, boxstyle="round,pad=0.02,rounding_size=0.08",
                                fc=warna, ec=warna, lw=1.8))
    ax.text(x + w / 2, y + h - 0.21, judul, ha="center", va="center", color="white", fontsize=9.5, weight="bold")
    if isi:
        ax.text(x + w / 2, y + (h - 0.42) / 2, isi, ha="center", va="center", fontsize=isi_size, color="#1E293B",
                linespacing=1.35)


def panah(ax, a, b, teks="", warna=NAVY, gaya="-|>", rad=0.0, dy=0.12, dx=0.0, ls="-"):
    ax.add_patch(FancyArrowPatch(a, b, arrowstyle=gaya, mutation_scale=13, lw=1.4, color=warna,
                                 connectionstyle=f"arc3,rad={rad}", linestyle=ls))
    if teks:
        ax.text((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, teks, ha="center", va="bottom", fontsize=7.6,
                color=warna, bbox=dict(fc="white", ec="none", pad=0.6))


# ---------- 1. Arsitektur perangkat lunak dashboard ----------
fig, ax = plt.subplots(figsize=(10, 5.6))
ax.set_xlim(0, 10); ax.set_ylim(0, 5.6); ax.axis("off")
kotak(ax, 0.2, 3.3, 2.3, 1.9, "ESP32 (purwarupa)", "Firmware lsh_a02\nINA226 + PZEM-004T\nlogika load shifting\n3 kanal relai", NAVY)
kotak(ax, 3.85, 3.6, 2.3, 1.6, "EMQX Cloud", "Broker MQTT\nServerless (gratis)\nTLS 8883 · WSS 8084", ORANYE)
kotak(ax, 7.5, 3.3, 2.3, 1.9, "Dashboard web", "React 19 + TypeScript\nVite · Tailwind · Recharts\nMQTT.js · Firebase SDK\ndi browser pengguna", BIRU)
kotak(ax, 3.85, 0.55, 2.3, 2.15, "Firebase", "Authentication\n(akun & peran)\nRealtime Database\n(riwayat, kejadian,\npengaturan) · Rules", HIJAU)
kotak(ax, 7.5, 0.55, 2.3, 1.75, "Vercel (Hobby)", "Hosting statis\nlsh-a02.vercel.app\ndeploy otomatis dari\nGitHub cabang main", ABU)
kotak(ax, 0.2, 0.55, 2.3, 1.75, "Data rumah (DESS)", "CSV hasil olah data\ninverter Juli 2026\n(dibundel ke dashboard)", ABU)
panah(ax, (2.5, 4.55), (3.85, 4.55), "telemetri 2 s, status")
panah(ax, (3.85, 4.0), (2.5, 4.0), "perintah kanal", dy=-0.33)
panah(ax, (6.15, 4.55), (7.5, 4.55), "realtime (WebSocket)")
panah(ax, (7.5, 4.0), (6.15, 4.0), "perintah MANUAL/AUTO", dy=-0.33)
panah(ax, (1.6, 3.3), (3.85, 1.9), "riwayat 60 s +\nkejadian AUTO (HTTPS)", rad=0.15, dx=-0.55, dy=-0.15)
panah(ax, (8.4, 3.3), (6.15, 1.9), "login, baca riwayat,\ntulis kejadian pengguna", rad=-0.15, dx=0.6, dy=-0.15)
panah(ax, (8.65, 2.3), (8.65, 3.3), "unduh halaman", dy=-0.05, dx=0.62)
panah(ax, (2.5, 1.4), (3.85, 1.4), "", ls="--", warna=ABU)
ax.text(3.15, 1.52, "build", fontsize=7.6, color=ABU, ha="center")
ax.text(5.0, 5.45, "Logika kendali tetap di ESP32: dashboard hanya memantau, mencatat, dan mengirim perintah",
        ha="center", fontsize=8.5, style="italic", color=ABU)
fig.savefig(OUT + "as_arsitektur.png", dpi=200, bbox_inches="tight"); plt.close(fig)

# ---------- 2. Struktur Realtime Database ----------
fig, ax = plt.subplots(figsize=(10, 6.2))
ax.set_xlim(0, 10); ax.set_ylim(0, 6.2); ax.axis("off")
baris = [
    (0, "(root)", "", NAVY),
    (1, "pengguna/<uid>/rumah", "\"rumah1\": rumah tempat akun terdaftar", NAVY),
    (1, "rumah/rumah1/", "", NAVY),
    (2, "nama", "nama rumah (dibaca anggota)", ABU),
    (2, "anggota/<uid>", "{nama, peran: admin | anggota | tamu | perangkat}", HIJAU),
    (2, "rahasia/mqtt", "{url, username, password, prefix}: hanya admin & anggota", MERAH),
    (2, "pengaturan", "{float_v, v_proteksi, tunggu_detik, prioritas, tarif_rp_kwh, ...}: tulis admin", ORANYE),
    (2, "telemetri/<YYYY-MM-DD>/<detik>", "{v, i, p, soc, ch1..ch3, m1..m3, proteksi,", BIRU),
    (3, "", "ac_w, ac_kwh, ac_n, on1..on3}: ditulis ESP32 tiap 60 s", BIRU),
    (2, "kejadian/<push-id>", "{ts, kanal, jenis, sumber: Otomatis | Pengguna, uid}", BIRU),
]
y = 5.85
for lvl, kunci, ket, w in baris:
    x = 0.3 + lvl * 0.55
    if kunci:
        if lvl > 0:
            ax.plot([x - 0.38, x - 0.38, x - 0.08], [y + 0.32, y, y], color="#94A3B8", lw=1)
        ax.text(x, y, kunci, va="center", fontsize=9.5, family="DejaVu Sans Mono", color=w, weight="bold")
        ax.text(5.15, y, ket, va="center", fontsize=8.6, color="#1E293B")
    else:
        ax.text(5.15, y, ket, va="center", fontsize=8.6, color="#1E293B")
    y -= 0.58
ax.axvline(5.0, ymin=0.05, ymax=0.9, color="#CBD5E1", lw=1)
ax.text(0.3, 0.12, "Hijau: data akun · Merah: data rahasia · Oranye: pengaturan · Biru: data alat (riwayat dan log kejadian)",
        fontsize=8, color=ABU)
fig.savefig(OUT + "as_struktur_rtdb.png", dpi=200, bbox_inches="tight"); plt.close(fig)

# ---------- 3. Alur autentikasi dan hak akses ----------
fig, ax = plt.subplots(figsize=(10, 4.6))
ax.set_xlim(0, 10); ax.set_ylim(0, 4.6); ax.axis("off")
kotak(ax, 0.1, 2.6, 1.9, 1.4, "Halaman Masuk", "email + password\n(akun dibuat admin)", NAVY)
kotak(ax, 2.5, 2.6, 2.0, 1.4, "Firebase Auth", "verifikasi akun\n→ ID token (uid)", HIJAU)
kotak(ax, 5.0, 2.6, 2.1, 1.4, "Baca peran", "pengguna/<uid>/rumah\nrumah/../anggota/<uid>", HIJAU)
for i, (j, isi, w) in enumerate([
    ("admin", "pantau · kendali kanal\nubah pengaturan · hapus data", BIRU),
    ("anggota", "pantau · kendali kanal", BIRU),
    ("tamu", "lihat saja (tanpa MQTT)", ABU),
    ("perangkat", "ditolak: khusus ESP32", MERAH),
]):
    kotak(ax, 7.6, 3.45 - i * 1.02, 2.3, 0.92, j, isi, w, isi_size=7.6)
panah(ax, (2.0, 3.3), (2.5, 3.3))
panah(ax, (4.5, 3.3), (5.0, 3.3))
for i in range(4):
    panah(ax, (7.1, 3.3), (7.6, 3.85 - i * 1.02), rad=0.0)
ax.text(3.55, 1.9, "Rules Realtime Database memeriksa peran yang sama\npada setiap baca/tulis, jadi tombol yang disembunyikan\ndi layar juga ditolak di server.",
        ha="center", fontsize=8.4, color="#1E293B", bbox=dict(fc="#F1F5F9", ec="#CBD5E1", pad=6))
fig.savefig(OUT + "as_alur_akses.png", dpi=200, bbox_inches="tight"); plt.close(fig)

# ---------- 4. Perbandingan payback alternatif ----------
fig, ax = plt.subplots(figsize=(9, 4.2))
nama = ["S1 Tambah\nbaterai", "S4 Timer\nstatis", "S5 Load shifting\nIoT (terpilih)", "S6 Diverter\nkomersial"]
nilai = [E["S1"]["payback"], None, E["S5"]["payback"], E["S6"]["payback"]]
umur = [10, 3, 8, 10]
warna = [ABU, ABU, BIRU, ABU]
for i, (n, u) in enumerate(zip(nilai, umur)):
    if n is None:
        ax.text(i, 1.35, "manfaat bersih\nnegatif\n(tidak kembali)", ha="center", fontsize=8.5, color=MERAH)
    else:
        ax.bar(i, n, color=warna[i], width=0.55)
        ax.text(i, n * 1.12, f"{n:.1f} th".replace(".", ","), ha="center", fontsize=9, weight="bold")
    ax.plot([i - 0.33, i + 0.33], [u, u], color=MERAH, lw=2)
ax.text(3.42, 10, "umur\npakai", color=MERAH, fontsize=8, va="center")
ax.set_yscale("log"); ax.set_ylim(1, 400)
ax.set_xticks(range(4)); ax.set_xticklabels(nama)
ax.set_ylabel("Waktu pengembalian modal (tahun, skala log)")
ax.set_title(f"Basis kurtailmen {E['e_kurtail']:.0f} kWh/tahun (±Rp{E['nilai_kurtail']:,}/tahun)".replace(",", "."), fontsize=10)
fig.savefig(OUT + "as_alternatif_payback.png", dpi=200, bbox_inches="tight"); plt.close(fig)

# ---------- 5. Sensitivitas S5 terhadap angka kurtailmen ----------
fig, ax = plt.subplots(figsize=(8, 3.8))
ek = list(range(30, 461, 5))
pb = []
for e in ek:
    serap = E['S5']['serap'] / E['e_kurtail'] * e
    bersih = serap * E["tarif"] - E["S5"]["op"]
    pb.append(E["S5"]["inv"] / bersih if bersih > 0 else float("nan"))
ax.plot(ek, pb, color=BIRU, lw=2)
for k, label, warna_t, off in (("2", "Perkiraan 2 bulan", NAVY, (10, 6)), ("6", "Perkiraan 6 bulan", NAVY, (8, 10)),
                                ("12", "Perkiraan 1 tahun (dasar)", "#C2410C", (6, -17))):
    v = E["S5_sens"][k]
    e = v["e"]
    ax.scatter([e], [v["payback"]], color=warna_t, zorder=3, marker="D" if k == "12" else "o", s=36)
    teks = f"{label}: {e:.0f} kWh → {v['payback']:.1f} th".replace(".", ",")
    if k == "12":   # label di kanan atas, garis tegak ke titik
        ax.annotate(teks, (e, v["payback"]), xytext=(458, 13), textcoords="data", fontsize=8.5, color=warna_t, ha="right",
                    arrowprops=dict(arrowstyle="-", color=warna_t, lw=0.8, relpos=(0.95, 0), shrinkA=1, shrinkB=4))
    else:
        ax.annotate(teks, (e, v["payback"]), textcoords="offset points", xytext=off, fontsize=8.5, color=warna_t)
bulan_ax = ax.secondary_xaxis("top", functions=(lambda e: e / E["juli"]["e"], lambda m: m * E["juli"]["e"]))
bulan_ax.set_xlabel("Perkiraan lama kurtailmen dalam setahun", fontsize=9)
bulan_ax.set_xticks([2, 6, 12])
bulan_ax.set_xticklabels(["2 bulan", "6 bulan", "1 tahun"])
ax.axhline(8, color=MERAH, ls="--", lw=1.2)
ax.text(150, 8.6, "batas umur modul kendali 8 tahun", ha="left", color=MERAH, fontsize=8)
ax.set_xlabel("Energi terkurtailmen rumah studi kasus (kWh/tahun)")
ax.set_ylabel("Payback S5 (tahun)")
ax.set_ylim(0, 35)
fig.savefig(OUT + "as_sensitivitas_s5.png", dpi=200, bbox_inches="tight"); plt.close(fig)

# ---------- 7. RAB rencana vs realisasi per kelompok ----------
kel = ["PLTS mini", "Kendali &\ninstrumentasi", "Mekanik, kabel\n& pengaman", "Beban", "Operasional\n& internet", "Expo &\ndokumentasi"]
rencana = [815_000, 257_000, 419_000, 215_000, 150_000, 830_000]
realisasi = [308_800 + 451_850 + 150_985 + 157_530 + 80_500 + 59_999 + 300_000,
             80_000 + 25_000 + 140_000 + 28_326 + 182_000 + 193_000,
             169_340 + 27_000 + 34_000 + 12_000 + 3_000 + 2_000 + 600 + 2_000 + 2_400 + 1_200 + 160_000 + 56_000 + 48_000,
             65_999 + 20_000 + 20_000 + 73_033,
             0,
             140_000]
assert sum(realisasi) == 2_994_562, sum(realisasi)
fig, ax = plt.subplots(figsize=(9, 4))
x = range(len(kel))
ax.bar([i - 0.2 for i in x], [v / 1000 for v in rencana], 0.38, color="#94A3B8", label="Rencana C-251 (Rp2.686.000)")
ax.bar([i + 0.2 for i in x], [v / 1000 for v in realisasi], 0.38, color=BIRU, label="Realisasi C-501 (Rp2.994.562)")
for i, v in enumerate(realisasi):
    ax.text(i + 0.2, v / 1000 + 20, f"{v/1000:.0f}", ha="center", fontsize=7.8)
for i, v in enumerate(rencana):
    ax.text(i - 0.2, v / 1000 + 20, f"{v/1000:.0f}", ha="center", fontsize=7.8, color=ABU)
ax.set_xticks(list(x)); ax.set_xticklabels(kel, fontsize=8.5)
ax.set_ylabel("Ribu rupiah")
ax.legend(frameon=False)
fig.savefig(OUT + "as_rab.png", dpi=200, bbox_inches="tight"); plt.close(fig)

print("selesai")

# ---------- 8. Indeks awan: validasi satelit dan contoh hari (data rumah DESS, bukan uji alat) ----------
import numpy as np, pandas as pd
DATA = "../../data/"
d = pd.read_csv(DATA + "pembanding-harian.csv")
L = d[(d.lengkap == True) & d.tanggal.str.startswith("2026-07")][["k_harian", "nasa_rasio_cerah"]].dropna()   # hanya Juli 2026
r = np.corrcoef(L.k_harian, L.nasa_rasio_cerah)[0, 1]
b, a = np.polyfit(L.nasa_rasio_cerah, L.k_harian, 1)
fig, ax = plt.subplots(figsize=(6.5, 4.4))
ax.scatter(L.nasa_rasio_cerah, L.k_harian, s=14, alpha=0.6, color=BIRU, edgecolor="none")
xs = np.linspace(L.nasa_rasio_cerah.min(), L.nasa_rasio_cerah.max(), 50)
ax.plot(xs, a + b * xs, color=MERAH, lw=2)
ax.text(0.03, 0.95, f"Juli 2026: n = {len(L)} hari lengkap\nr = {r:.2f}\nk = {a:.2f} + {b:.2f}·x".replace(".", ","), transform=ax.transAxes,
        va="top", fontsize=9.5, bbox=dict(fc="white", ec="#CBD5E1"))
ax.set_xlabel("Rasio langit cerah satelit NASA POWER (CERES), x")
ax.set_ylabel("Indeks langit harian dari data inverter, k")
fig.savefig(OUT + "as_indeks_awan_validasi.png", dpi=200, bbox_inches="tight"); plt.close(fig)

TGL = "2026-07-01"   # hari referensi Juli 2026 (sama dengan Subbab 1.1.3)
raw = pd.read_csv("C:/capstone/data-dess/dess-bersih.csv", usecols=["ts", "pv_w", "bat_v"])
raw = raw[raw.ts.str.startswith(TGL)].copy()
raw["menit"] = pd.to_datetime(raw.ts.str.slice(0, 19)).dt.hour * 60 + pd.to_datetime(raw.ts.str.slice(0, 19)).dt.minute
grid = np.arange(288) * 5
pv = np.interp(grid, raw.menit, pd.to_numeric(raw.pv_w, errors="coerce").fillna(0), left=np.nan, right=np.nan)
v = np.interp(grid, raw.menit, pd.to_numeric(raw.bat_v, errors="coerce").ffill(), left=np.nan, right=np.nan)
prof = pd.read_csv(DATA + "profil-langit-bulanan.csv")
prof = prof[prof.bulan == TGL[:7]]
pot_slot = np.full(96, np.nan)
for _, row in prof.iterrows():
    hh, mm = map(int, row.jam.split(":")); pot_slot[(hh * 60 + mm) // 15] = row.potensi_w_per_kwp * 4.95
ik = pd.read_csv(DATA + "indeks-langit-15menit.csv"); ik = ik[ik.tanggal == TGL]
k_slot = np.full(96, np.nan)
for _, row in ik.iterrows():
    hh, mm = map(int, row.jam.split(":")); k_slot[(hh * 60 + mm) // 15] = row.k
siang = np.where(np.isfinite(pot_slot))[0]
ada = [s for s in siang if np.isfinite(k_slot[s])]
k_isi = k_slot.copy()
k_isi[siang] = np.interp(siang, ada, k_slot[ada])      # slot aki penuh diisi interpolasi linear
t5 = np.arange(288) * 5 / 60
tengah = (np.arange(96) * 15 + 7.5) / 60
pot5 = np.interp(t5, tengah[siang], (np.nan_to_num(pot_slot) * k_isi)[siang], left=0, right=0)
penuh = v >= 52.3
fig, ax = plt.subplots(figsize=(9, 3.9))
ax.plot(t5, pot5 / 1000, color=ORANYE, lw=1.6, ls="--", label="Potensi PV = langit cerah × k")
ax.plot(t5, pv / 1000, color=BIRU, lw=1.6, label="PV terukur inverter")
ax.fill_between(t5, pv / 1000, pot5 / 1000, where=penuh & (pot5 > pv), color=MERAH, alpha=0.25, label="PV terpotong saat aki penuh")
ax.set_xlim(5, 19); ax.set_xticks(range(6, 19, 2)); ax.set_xticklabels([f"{h:02d}.00" for h in range(6, 19, 2)])
ax.set_ylabel("Daya (kW, rumah 4,95 kWp)"); ax.legend(frameon=False, fontsize=8.5, loc="upper left")
fig.savefig(OUT + "as_indeks_awan_contoh.png", dpi=200, bbox_inches="tight"); plt.close(fig)
print("indeks awan:", round(r, 3), round(a, 3), round(b, 3), len(L))
