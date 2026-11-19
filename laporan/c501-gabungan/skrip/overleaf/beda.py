import difflib, sys
a = open(sys.argv[1], encoding="utf-8").read().split("\n")
b = open(sys.argv[2], encoding="utf-8").read().split("\n")
sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
for t, i1, i2, j1, j2 in sm.get_opcodes():
    if t == "equal":
        continue
    print(f"=== {t} lokal {i1+1}-{i2} | overleaf {j1+1}-{j2}")
    for l in a[i1:i2]:
        print("  L:", l[:int(sys.argv[3]) if len(sys.argv) > 3 else 220])
    for l in b[j1:j2]:
        print("  O:", l[:int(sys.argv[3]) if len(sys.argv) > 3 else 220])
