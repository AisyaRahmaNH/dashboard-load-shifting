import re, glob, sys, os
os.chdir(sys.argv[1])
for f in sorted(glob.glob('*.tex')):
    s = open(f, encoding='utf-8').read()
    for m in re.finditer(r'\\begin\{longtable\}\{(.*)\}\n', s):
        spec = m.group(1)
        j = ['r' if 'raggedleft' in x else 'c' if 'centering' in x else 'l' for x in spec.split('>{')[1:]]
        if 'r' not in j and 'c' not in j:
            continue
        rest = s[m.end():m.end() + 4000]
        cap = re.search(r'\\caption\{(.*?)\}\\label', rest)
        h = re.search(r'\\rowcolor\[gray\]\{0\.82\}\s*(.*?)\\\\', rest)
        hd = [re.sub(r'\\textbf\{|\}', '', x).strip()[:16] for x in (h.group(1).split('&') if h else [])]
        print(f[:6], (cap.group(1)[:40] if cap else '?'), '||', ' | '.join(f'{a}:{b}' for a, b in zip(hd, j)))
