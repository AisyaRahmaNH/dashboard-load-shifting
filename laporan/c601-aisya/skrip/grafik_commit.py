"""Grafik jumlah commit per minggu oleh akun Aisya di repo dashboard-load-shifting (dari git log asli).
Pemakaian: python grafik_commit.py <folder repo> <keluaran.png>
"""
import subprocess, sys, datetime as dt
from collections import Counter
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

repo, out = sys.argv[1], sys.argv[2]
log = subprocess.run(["git", "-C", repo, "log", "--author=Aisya", "--format=%ad", "--date=short"],
                     capture_output=True, text=True, check=True).stdout.split()
tgl = [dt.date.fromisoformat(x) for x in log]
senin = Counter(d - dt.timedelta(days=d.weekday()) for d in tgl)
awal, akhir = min(senin), max(senin)
minggu = []
d = awal
while d <= akhir:
    minggu.append(d)
    d += dt.timedelta(days=7)
nilai = [senin.get(m, 0) for m in minggu]
label = ["%s\n%s" % (m.strftime("%d/%m"), (m + dt.timedelta(days=6)).strftime("%d/%m")) for m in minggu]

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10})
fig, ax = plt.subplots(figsize=(7.2, 3.4), dpi=200)
fig.patch.set_facecolor("#fcfcfb"); ax.set_facecolor("#fcfcfb")
bars = ax.bar(range(len(minggu)), nilai, width=0.6, color="#2a78d6", zorder=3)
for b, v in zip(bars, nilai):
    ax.text(b.get_x() + b.get_width() / 2, v + 1, str(v), ha="center", va="bottom", color="#0b0b0b", fontsize=9)
ax.set_xticks(range(len(minggu)), label, color="#52514e", fontsize=8)
ax.set_ylabel("Jumlah commit", color="#52514e")
ax.set_xlabel("Minggu (Senin–Minggu, 2026)", color="#52514e")
ax.grid(axis="y", color="#e6e5e0", linewidth=0.8, zorder=0)
for s in ("top", "right", "left"):
    ax.spines[s].set_visible(False)
ax.spines["bottom"].set_color("#b5b4ad")
ax.tick_params(axis="y", colors="#52514e", length=0)
ax.set_ylim(0, max(nilai) * 1.18)
ax.set_title("Commit akun Aisya (AisyaRahmaNH) per minggu, total %d commit" % len(tgl),
             loc="left", fontsize=10, color="#0b0b0b")
fig.tight_layout()
fig.savefig(out, facecolor=fig.get_facecolor())
print(len(tgl), list(zip([m.isoformat() for m in minggu], nilai)))
