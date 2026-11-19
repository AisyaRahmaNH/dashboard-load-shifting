"""Teks Word -> LaTeX yang aman untuk pdfLaTeX maupun XeLaTeX (keluaran ASCII + perintah LaTeX)."""
import re
import unicodedata

SPESIAL = {"\\": r"\textbackslash{}", "&": r"\&", "%": r"\%", "$": r"\$", "#": r"\#", "_": r"\_",
           "{": r"\{", "}": r"\}", "~": r"\textasciitilde{}", "^": r"\textasciicircum{}",
           "<": r"\textless{}", ">": r"\textgreater{}", "|": r"\textbar{}"}

UNI = {
    "–": "--", "—": "---", "‒": "--", "―": "---", "‐": "-", "‑": "-",
    "‘": "`", "’": "'", "‚": ",", "“": "``", "”": "''", "„": ",,", "′": "'", "″": "''",
    "…": r"\ldots{}", " ": "~", " ": r"\,", " ": r"\,", " ": "~", "​": "", "‌": "", "‍": "", "﻿": "",
    "×": r"$\times$", "±": r"$\pm$", "−": r"$-$", "≤": r"$\leq$", "≥": r"$\geq$", "≈": r"$\approx$",
    "≠": r"$\neq$", "→": r"$\rightarrow$", "←": r"$\leftarrow$", "↔": r"$\leftrightarrow$", "⇒": r"$\Rightarrow$",
    "⇔": r"$\Leftrightarrow$", "↑": r"$\uparrow$", "↓": r"$\downarrow$", "°": r"$^{\circ}$", "℃": r"$^{\circ}$C",
    "µ": r"$\mu$", "Ω": r"$\Omega$", "∑": r"$\Sigma$", "∆": r"$\Delta$", "√": r"$\surd$", "∞": r"$\infty$",
    "·": r"$\cdot$", "•": r"\textbullet{}", "÷": r"$\div$", "⁄": "/", "∕": "/", "½": r"$\frac{1}{2}$",
    "¼": r"$\frac{1}{4}$", "¾": r"$\frac{3}{4}$", "‰": r"\textperthousand{}", "©": r"\textcopyright{}",
    "®": r"\textregistered{}", "™": r"\texttrademark{}", "✓": r"$\checkmark$", "✔": r"$\checkmark$",
    "✗": "x", "✘": "x", "§": r"\S{}", "¶": r"\P{}", "†": r"\dag{}", "‡": r"\ddag{}",
    "∉": r"$\notin$", "∈": r"$\in$", "∩": r"$\cap$", "∪": r"$\cup$", "∧": r"$\wedge$", "∨": r"$\vee$",
    "¬": r"$\neg$", "∀": r"$\forall$", "∃": r"$\exists$", "∝": r"$\propto$", "≡": r"$\equiv$",
    "≅": r"$\cong$", "∼": r"$\sim$", "≃": r"$\simeq$", "≪": r"$\ll$", "≫": r"$\gg$", "∂": r"$\partial$",
    "∫": r"$\int$", "∏": r"$\Pi$", "…": r"\ldots{}", "●": r"\textbullet{}", "○": r"$\circ$", "■": r"$\blacksquare$",
    "▲": r"$\blacktriangle$", "▼": r"$\blacktriangledown$", "★": r"$\star$", "☆": r"$\star$", "«": r"\guillemotleft{}",
    "»": r"\guillemotright{}", "‹": "<", "›": ">", "′": "'", "¢": "c", "€": "EUR", "£": r"\pounds{}",
    "Ł": r"\L{}", "ł": r"\l{}", "ß": r"\ss{}", "æ": r"\ae{}", "Æ": r"\AE{}", "ø": r"\o{}", "Ø": r"\O{}",
    "ı": r"\i{}", "→̲": r"$\rightarrow$", "⩽": r"$\leq$", "⩾": r"$\geq$", "≦": r"$\leq$", "≧": r"$\geq$",
    "∙": r"$\cdot$", "⋅": r"$\cdot$", "∗": r"$\ast$", "∶": ":", "∣": r"$\mid$", "∥": r"$\parallel$",
    "⟨": r"$\langle$", "⟩": r"$\rangle$", "⌈": r"$\lceil$", "⌉": r"$\rceil$", "⌊": r"$\lfloor$", "⌋": r"$\rfloor$",
    "‖": r"$\|$", "´": "'", "ˆ": "^", "˜": "~", "─": "-", "│": "|", "▶": r"$\blacktriangleright$",
    "☐": r"$\square$", "☑": r"$\boxtimes$", "☒": r"$\boxtimes$", "⚠": "(!)", "✅": r"$\checkmark$", "❌": "x",
}
SUP = dict(zip("⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱ", "0123456789+-ni"))
SUB = dict(zip("₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₒₓₕₖₗₘₙₚₛₜ",
               "0123456789+-aeoxhklmnpst"))
AKSEN = {"́": "'", "̀": "`", "̂": "^", "̈": '"', "̃": "~", "̄": "=", "̇": ".", "̧": "c",
         "̌": "v", "̆": "u", "̋": "H", "̨": "k", "̊": "r"}
YUNANI = {"ALPHA": "alpha", "BETA": "beta", "GAMMA": "gamma", "DELTA": "delta", "EPSILON": "varepsilon", "ZETA": "zeta", "ETA": "eta",
          "THETA": "theta", "IOTA": "iota", "KAPPA": "kappa", "LAMDA": "lambda", "MU": "mu", "NU": "nu", "XI": "xi", "OMICRON": "o",
          "PI": "pi", "RHO": "rho", "SIGMA": "sigma", "FINAL SIGMA": "varsigma", "TAU": "tau", "UPSILON": "upsilon", "PHI": "phi", "CHI": "chi",
          "PSI": "psi", "OMEGA": "omega"}
TIDAK_DIKENAL = {}


def _yunani(ch):
    nm = unicodedata.name(ch, "")
    m = re.match(r"GREEK (SMALL|CAPITAL) LETTER (.+)$", nm)
    if not m or m.group(2) not in YUNANI:
        return None
    n = YUNANI[m.group(2)]
    if m.group(1) == "CAPITAL":
        if n in ("alpha", "beta", "varepsilon", "zeta", "eta", "iota", "kappa", "mu", "nu", "o", "rho", "tau", "chi"):
            return {"alpha": "A", "beta": "B", "varepsilon": "E", "zeta": "Z", "eta": "H", "iota": "I", "kappa": "K", "mu": "M", "nu": "N",
                    "o": "O", "rho": "P", "tau": "T", "chi": "X"}[n]
        n = n[0].upper() + n[1:]
    return "$\\" + n + "$"


def esc(s):
    """Escape satu string teks biasa."""
    out = []
    s = unicodedata.normalize("NFC", s)
    i = 0
    while i < len(s):
        ch = s[i]
        nxt = s[i + 1] if i + 1 < len(s) else ""
        if nxt and nxt in AKSEN:          # huruf + aksen gabung yang tidak punya bentuk NFC
            base = esc(ch)
            out.append("\\" + AKSEN[nxt] + "{" + base + "}")
            i += 2
            continue
        if ch in SPESIAL:
            out.append(SPESIAL[ch])
        elif ord(ch) < 128:
            out.append(ch)
        elif ch in UNI:
            out.append(UNI[ch])
        elif ch in SUP:
            out.append("\\textsuperscript{" + SUP[ch] + "}")
        elif ch in SUB:
            out.append("\\textsubscript{" + SUB[ch] + "}")
        elif ch in AKSEN:
            pass
        else:
            y = _yunani(ch)
            if y:
                out.append(y)
            else:
                d = unicodedata.normalize("NFD", ch)
                if len(d) == 2 and d[1] in AKSEN and ord(d[0]) < 128:
                    out.append("\\" + AKSEN[d[1]] + "{" + d[0] + "}")
                elif unicodedata.category(ch).startswith("Z"):
                    out.append(" ")
                else:
                    TIDAK_DIKENAL[ch] = TIDAK_DIKENAL.get(ch, 0) + 1
                    out.append("?")
        i += 1
    return "".join(out)


URL = re.compile(r"https?://[^\s<>\]\)\"']+[^\s<>\]\)\"'.,;:]")
TANDA = re.compile(r"\[(?:ISI|CEK)\b[^\]]*\]")


def teks_ke_latex(s):
    """String polos -> LaTeX, dengan URL dibungkus \\url dan [ISI]/[CEK] diberi \\tanda."""
    hasil, pos = [], 0
    for m in URL.finditer(s):
        hasil.append(_tandai(s[pos:m.start()]))
        u = m.group(0).replace("%", "\\%").replace("#", "\\#")
        hasil.append("\\url{" + u + "}")
        pos = m.end()
    hasil.append(_tandai(s[pos:]))
    return "".join(hasil)


def _tandai(s):
    hasil, pos = [], 0
    for m in TANDA.finditer(s):
        hasil.append(esc(s[pos:m.start()]))
        hasil.append("\\tanda{" + esc(m.group(0)) + "}")
        pos = m.end()
    hasil.append(esc(s[pos:]))
    return "".join(hasil)


def runs_ke_latex(runs, abaikan_format=False):
    """[(teks, flags)] -> LaTeX. Format b/i/sup/sub dipertahankan; merah (penanda perubahan dari C-251) dibuang."""
    seg = []
    for t, f in runs:
        key = frozenset(x for x in f if x in ("b", "i", "sup", "sub")) if not abaikan_format else frozenset()
        if seg and seg[-1][1] == key:
            seg[-1][0] += t
        else:
            seg.append([t, key])
    out = []
    for t, key in seg:
        if t == "":
            continue
        lead = len(t) - len(t.lstrip(" "))
        trail = len(t) - len(t.rstrip(" "))
        inti = t.strip(" ")
        if not inti:
            out.append(" " if "\n" not in t else "\\newline ")
            continue
        x = teks_ke_latex(inti).replace("\n", "\\newline ").replace("\t", "\\quad ")
        if "sup" in key:
            x = "\\textsuperscript{" + x + "}"
        if "sub" in key:
            x = "\\textsubscript{" + x + "}"
        if "i" in key:
            x = "\\textit{" + x + "}"
        if "b" in key:
            x = "\\textbf{" + x + "}"
        out.append(" " * lead + x + " " * trail)
    return "".join(out)
