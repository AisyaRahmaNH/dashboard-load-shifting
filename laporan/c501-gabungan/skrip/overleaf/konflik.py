"""Tampilkan konflik merge: O = Overleaf (tim), B = basis 100ac52, M = lokal (revisi Claude)."""
import sys

t = open(sys.argv[1], encoding="utf-8").read().split("\n")
w = int(sys.argv[2]) if len(sys.argv) > 2 else 400
k = 0
i = 0
while i < len(t):
    if t[i].startswith("<<<<<<<"):
        k += 1
        bag = {"O": [], "B": [], "M": []}
        cur = "O"
        i += 1
        while not t[i].startswith(">>>>>>>"):
            if t[i].startswith("|||||||"):
                cur = "B"
            elif t[i].startswith("======="):
                cur = "M"
            else:
                bag[cur].append(t[i])
            i += 1
        print(f"##### KONFLIK {k}")
        for s in "OBM":
            for l in bag[s]:
                if l.strip():
                    print(f"  {s}: {l[:w]}")
    i += 1
