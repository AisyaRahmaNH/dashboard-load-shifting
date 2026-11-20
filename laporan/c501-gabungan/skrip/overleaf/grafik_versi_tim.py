"""Grafik a_01 dan a_02 untuk versi tim (basis Juli 2026, C0 Rp1.001.910, satuan bulan), tanpa tulisan "seperti Juli".
Angka mengikuti Bab 1.5 versi tim:
  manfaat bersih (porsi p) = p x 50.296 - 2.687 Rp/bulan  (p = 1 -> 47.609; p = 0,5 -> 22.461; p = 0,25 -> 9.887)
  payback = 1.001.910 / manfaat bersih
Gaya: serif, warna sama dengan grafik tim.
"""
import sys
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

OUT = sys.argv[1]
plt.rcParams.update({"font.family": "serif", "font.serif": ["DejaVu Serif"], "font.size": 12,
                     "axes.spines.top": False, "axes.spines.right": False})
BIRU, ABU, MERAH = "#3B6EA5", "#BBBBBB", "#C0392B"

C0, KOTOR, PARASIT = 1_001_910, 50_296, 2_687


def payback(bulan_per_tahun):
    return C0 / (bulan_per_tahun / 12 * KOTOR - PARASIT)


assert round(payback(12), 1) == 21.0 and round(payback(6)) == 45 and round(payback(3)) == 101

# ------------------------------------------------------------------ a_01
fig, ax = plt.subplots(figsize=(10.13, 5.12), dpi=150)
nama = ["S1 Tambah\nbaterai", "S4 Timer\nstatis", "S5 Pengalihan\nbeban IoT", "S6 Diverter\nPV komersial"]
pb = [230, None, 21, 148]
umur = [120, 36, 96, 120]
x = np.arange(len(nama))
w = 0.4
ax.bar(x[[0, 2, 3]] - w / 2, [230, 21, 148], w, color=BIRU, label="Payback (bulan)")
ax.bar(x + w / 2, umur, w, color=ABU, label="Umur pakai (bulan)")
for i, v in enumerate(pb):
    if v is None:
        ax.text(x[i] - w / 2, 4, "tidak kembali", ha="center", va="bottom", fontsize=10.5)
    else:
        ax.text(x[i] - w / 2, v + 3, f"{v}", ha="center", va="bottom", fontsize=10.5)
for i, v in enumerate(umur):
    ax.text(x[i] + w / 2, v + 3, f"{v}", ha="center", va="bottom", fontsize=10.5, color="#555555")
ax.set_xticks(x)
ax.set_xticklabels(nama)
ax.set_ylabel("Bulan")
ax.set_ylim(0, 260)
ax.set_title("Payback vs umur pakai (basis Juli 2026, proyeksi)", fontsize=12)
ax.legend(frameon=False, loc="upper right")
fig.tight_layout()
fig.savefig(f"{OUT}/a_01.png")
plt.close(fig)

# ------------------------------------------------------------------ a_02
fig, ax = plt.subplots(figsize=(9.6, 5.2), dpi=150)
b = np.linspace(2, 12, 300)
impas = 12 * (C0 / 96 + PARASIT) / KOTOR          # sekitar 3,1 bulan kurtailmen per tahun
# latar: kiri batas = modal tidak kembali dalam umur modul, kanan = kembali dalam umur modul
ax.axvspan(1.5, impas, color=MERAH, alpha=0.06, lw=0)
ax.axvspan(impas, 12.5, color="#2E8B57", alpha=0.06, lw=0)
ax.text((1.5 + impas) / 2, 6, "tidak balik modal\ndalam umur modul", ha="center", va="bottom", fontsize=9, color=MERAH)
ax.text(8.6, 192, "balik modal dalam umur modul", ha="center", va="top", fontsize=9, color="#2E7D4F")
ax.plot(b, payback(b), color=BIRU, lw=2.2, label="Waktu balik modal (payback) S5")
ax.axhline(96, color=MERAH, ls="--", lw=1.3, label="Umur modul kendali: 96 bulan (8 tahun)")
ax.axvline(impas, color="#777777", ls=":", lw=1.2)
ax.text(impas + 0.12, 150, f"Batas layak:\nkurtailmen ≥ {impas:.1f}\nbulan per tahun".replace(".", ","), fontsize=9.5, color="#555555", va="top")
for bln, label, off in ((2, "Kurtailmen 2 bln/tahun", (12, -6)),
                        (6, "Kurtailmen 6 bln/tahun", (-30, 14)),
                        (12, "Kurtailmen 12 bln/tahun\n(skenario dasar)", (-205, 16))):
    v = payback(bln)
    ax.plot([bln], [v], "o", color=BIRU, ms=7)
    ax.annotate(f"{label}\n→ balik modal {v:.0f} bulan", (bln, v), textcoords="offset points", xytext=off, fontsize=9.5)
ax.set_xlim(1.5, 12.5)
ax.set_ylim(0, 200)
ax.set_xticks([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
ax.set_xlabel("Jumlah bulan kurtailmen dalam setahun")
ax.set_ylabel("Waktu balik modal (bulan)")
ax.legend(frameon=False, loc="upper right", bbox_to_anchor=(1.0, 0.9), fontsize=10)
fig.tight_layout()
fig.savefig(f"{OUT}/a_02.png")
plt.close(fig)
print("ok", round(payback(2)), round(payback(6)), round(payback(12), 1), round(impas, 2))
