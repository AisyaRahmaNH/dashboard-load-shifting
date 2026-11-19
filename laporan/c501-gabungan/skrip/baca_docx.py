"""Pembaca .docx sederhana (tanpa pandoc): menghasilkan daftar blok berurutan.

Blok:
  {"t": "p", "style": str, "runs": [(teks, {"b","i","red","hl","sup","sub"})], "num": (numId, ilvl) | None, "align": str}
  {"t": "img", "rid": str, "file": "word/media/..", "cx": emu, "cy": emu}   (gambar di dalam paragraf)
  {"t": "tbl", "grid": [lebar,...], "rows": [[{"span": n, "vmerge": None|"restart"|"cont", "shade": hex|None, "blocks": [...]}, ...], ...]}
"""
import re
import zipfile
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
WP = "{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}"
PR = "{http://schemas.openxmlformats.org/package/2006/relationships}"


def _rels(z):
    out = {}
    try:
        root = ET.fromstring(z.read("word/_rels/document.xml.rels"))
    except KeyError:
        return out
    for r in root.findall(PR + "Relationship"):
        out[r.get("Id")] = ("word/" + r.get("Target")).replace("word//", "").replace("word/../", "")
    return out


def _numfmt(z):
    """numId -> {ilvl: numFmt}"""
    try:
        root = ET.fromstring(z.read("word/numbering.xml"))
    except KeyError:
        return {}
    absf = {}
    for an in root.findall(W + "abstractNum"):
        lv = {}
        for l in an.findall(W + "lvl"):
            f = l.find(W + "numFmt")
            lv[int(l.get(W + "ilvl"))] = f.get(W + "val") if f is not None else "bullet"
        absf[an.get(W + "abstractNumId")] = lv
    out = {}
    for n in root.findall(W + "num"):
        a = n.find(W + "abstractNumId")
        if a is not None:
            out[n.get(W + "numId")] = absf.get(a.get(W + "val"), {})
    return out


def _styles(z):
    """styleId -> nama gaya (Heading1, Caption, ...)"""
    out = {}
    try:
        root = ET.fromstring(z.read("word/styles.xml"))
    except KeyError:
        return out
    for s in root.findall(W + "style"):
        nm = s.find(W + "name")
        out[s.get(W + "styleId")] = nm.get(W + "val") if nm is not None else s.get(W + "styleId")
    return out


def _runprops(rpr):
    f = set()
    if rpr is None:
        return f
    for tag, key in (("b", "b"), ("i", "i")):
        e = rpr.find(W + tag)
        if e is not None and e.get(W + "val") not in ("0", "false"):
            f.add(key)
    c = rpr.find(W + "color")
    if c is not None and c.get(W + "val", "").upper() in ("FF0000", "C00000", "C81E1E", "E00000", "CC0000", "DC2626", "B91C1C", "FF0000FF"):
        f.add("red")
    elif c is not None and c.get(W + "val", "").upper().startswith(("FF0", "C0", "E0", "D0")) and c.get(W + "val", "").upper()[2:4] in ("00", "1E", "26"):
        f.add("red")
    h = rpr.find(W + "highlight")
    if h is not None and h.get(W + "val") not in (None, "none"):
        f.add("hl")
    sh = rpr.find(W + "shd")
    if sh is not None and (sh.get(W + "fill") or "").upper() in ("FFFF00", "FFF200", "FFEB3B", "FFFF66", "FEF08A", "FDE68A", "FFF59D"):
        f.add("hl")
    va = rpr.find(W + "vertAlign")
    if va is not None:
        if va.get(W + "val") == "superscript":
            f.add("sup")
        elif va.get(W + "val") == "subscript":
            f.add("sub")
    return f


def _para(p, ctx):
    ppr = p.find(W + "pPr")
    style, num, align = "", None, ""
    if ppr is not None:
        ps = ppr.find(W + "pStyle")
        if ps is not None:
            style = ctx["styles"].get(ps.get(W + "val"), ps.get(W + "val"))
        np_ = ppr.find(W + "numPr")
        if np_ is not None:
            ni, il = np_.find(W + "numId"), np_.find(W + "ilvl")
            if ni is not None and ni.get(W + "val") != "0":
                num = (ni.get(W + "val"), int(il.get(W + "val")) if il is not None else 0)
        jc = ppr.find(W + "jc")
        if jc is not None:
            align = jc.get(W + "val")
    runs, imgs = [], []

    def walk(el, extra=frozenset()):
        for ch in el:
            tag = ch.tag
            if tag == W + "r":
                f = _runprops(ch.find(W + "rPr")) | set(extra)
                for x in ch:
                    if x.tag == W + "t":
                        runs.append((x.text or "", f))
                    elif x.tag == W + "tab":
                        runs.append(("\t", f))
                    elif x.tag in (W + "br", W + "cr"):
                        runs.append(("\n", f))
                    elif x.tag == W + "drawing":
                        for bl in x.iter(A + "blip"):
                            rid = bl.get(R + "embed")
                            ext = next(x.iter(WP + "extent"), None)
                            imgs.append({"t": "img", "rid": rid, "file": ctx["rels"].get(rid, ""),
                                         "cx": int(ext.get("cx")) if ext is not None else 0,
                                         "cy": int(ext.get("cy")) if ext is not None else 0})
                    elif x.tag == W + "sym":
                        runs.append(("?", f))
            elif tag in (W + "hyperlink", W + "smartTag", W + "ins", W + "fldSimple", W + "sdt", W + "sdtContent", W + "customXml"):
                walk(ch, extra)
            elif tag == W + "del":
                continue
    walk(p)
    out = [{"t": "p", "style": style, "runs": runs, "num": num, "align": align}]
    out += imgs
    return out


def _cell_blocks(tc, ctx):
    bl = []
    for ch in tc:
        if ch.tag == W + "p":
            bl += _para(ch, ctx)
        elif ch.tag == W + "tbl":
            bl.append(_table(ch, ctx))
    return bl


def _table(t, ctx):
    grid = [int(g.get(W + "w") or 0) for g in t.findall(W + "tblGrid/" + W + "gridCol")]
    rows = []
    for tr in t.findall(W + "tr"):
        row = []
        trpr = tr.find(W + "trPr")
        header = trpr is not None and trpr.find(W + "tblHeader") is not None
        for tc in tr.findall(W + "tc"):
            tcpr = tc.find(W + "tcPr")
            span, vm, shade = 1, None, None
            if tcpr is not None:
                gs = tcpr.find(W + "gridSpan")
                if gs is not None:
                    span = int(gs.get(W + "val"))
                v = tcpr.find(W + "vMerge")
                if v is not None:
                    vm = "restart" if v.get(W + "val") == "restart" else "cont"
                sh = tcpr.find(W + "shd")
                if sh is not None:
                    shade = sh.get(W + "fill")
            row.append({"span": span, "vmerge": vm, "shade": shade, "blocks": _cell_blocks(tc, ctx)})
        rows.append({"cells": row, "header": header})
    return {"t": "tbl", "grid": grid, "rows": rows}


def baca(path):
    z = zipfile.ZipFile(path)
    ctx = {"rels": _rels(z), "styles": _styles(z)}
    root = ET.fromstring(z.read("word/document.xml"))
    body = root.find(W + "body")
    blocks = []
    for ch in body:
        if ch.tag == W + "p":
            blocks += _para(ch, ctx)
        elif ch.tag == W + "tbl":
            blocks.append(_table(ch, ctx))
        elif ch.tag == W + "sdt":
            for p in ch.iter(W + "p"):
                blocks += _para(p, ctx)
    return {"blocks": blocks, "numfmt": _numfmt(z), "zip": z}


def teks(b):
    if b["t"] == "p":
        return "".join(r[0] for r in b["runs"])
    if b["t"] == "tbl":
        return " | ".join(teks(x) for row in b["rows"] for c in row["cells"] for x in c["blocks"])
    return ""
