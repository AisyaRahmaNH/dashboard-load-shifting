// Fungsi pembantu pembuat dokumen (docx-js). Markup teks sederhana:
//   [[m:teks]]    teks merah  = berubah dari C-251
//   [[isi:teks]]  stabilo kuning "[ISI: teks]" = data belum ada
//   [[cek:teks]]  stabilo kuning "[CEK: teks]" = perlu dicek/disepakati tim
//   _teks_        miring (istilah asing)
//   **teks**      tebal
//   {gbr:kunci} {tbl:kunci} {per:kunci} {ref:kunci} = nomor otomatis
const fs = require("fs");
const d = require("docx");
const {
  Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType,
  ShadingType, HeadingLevel, TabStopType, VerticalAlign, ExternalHyperlink, PageBreak,
} = d;

const LEBAR = 8788; // lebar teks A4 dengan margin 3 cm kiri, 2,5 cm kanan (DXA)
const MERAH = "C00000";
const nomor = { gbr: {}, tbl: {}, per: {}, ref: {} };
const hitung = { gbr: {}, tbl: {}, per: {} };
let babAktif = "0";
let passPertama = true;
function mulaiPassKedua() { passPertama = false; hitung.gbr = {}; hitung.tbl = {}; hitung.per = {}; babAktif = "0"; butir.inst = 0; }

function daftarkan(jenis, kunci, bab) {
  if (jenis === "ref") {
    if (!nomor.ref[kunci]) nomor.ref[kunci] = Object.keys(nomor.ref).length + 1;
    return nomor.ref[kunci];
  }
  hitung[jenis][bab] = (hitung[jenis][bab] || 0) + 1;
  nomor[jenis][kunci] = `${bab}.${hitung[jenis][bab]}`;
  return nomor[jenis][kunci];
}

function ganti(teks) {
  return teks.replace(/\{(gbr|tbl|per|ref):([a-z0-9-]+)\}/g, (_, j, k) => {
    if (j === "ref") return `[A${daftarkan("ref", k)}]`;
    if (!nomor[j][k]) { if (passPertama) return "?"; throw new Error(`Label belum terdaftar: ${j}:${k}`); }
    return j === "gbr" ? `Gambar ${nomor[j][k]}` : j === "tbl" ? `Tabel ${nomor[j][k]}` : `(${nomor[j][k]})`;
  });
}

// Mengubah markup menjadi daftar TextRun
function runs(teks, dasar = {}) {
  teks = ganti(teks);
  const hasil = [];
  const pola = /\[\[(m|isi|cek):((?:[^\[\]]|\[[^\[\]]*\])*)\]\]/g;
  let akhir = 0, cocok;
  const dorong = (t, gaya) => {
    // tebal & miring
    const bagian = t.split(/(\*\*[^*]+\*\*|(?<![A-Za-z0-9])_[^_\s][^_]*?_(?![A-Za-z0-9]))/g);
    for (const b of bagian) {
      if (!b) continue;
      if (b.startsWith("**") && b.endsWith("**")) hasil.push(new TextRun({ ...gaya, text: b.slice(2, -2), bold: true }));
      else if (b.length > 2 && b.startsWith("_") && b.endsWith("_")) hasil.push(new TextRun({ ...gaya, text: b.slice(1, -1), italics: true }));
      else hasil.push(new TextRun({ text: b, ...gaya }));
    }
  };
  while ((cocok = pola.exec(teks))) {
    if (cocok.index > akhir) dorong(teks.slice(akhir, cocok.index), dasar);
    const [, jenis, isi] = cocok;
    if (jenis === "m") dorong(isi, { ...dasar, color: MERAH });
    else dorong(isi.trim() ? `[${jenis.toUpperCase()}: ${isi}]` : `[${jenis.toUpperCase()}]`, { ...dasar, highlight: "yellow", bold: true });
    akhir = pola.lastIndex;
  }
  if (akhir < teks.length) dorong(teks.slice(akhir), dasar);
  return hasil;
}

const p = (teks, opsi = {}) =>
  new Paragraph({ children: runs(teks, opsi.run || {}), alignment: opsi.align ?? AlignmentType.JUSTIFIED,
    indent: opsi.indent ?? { firstLine: 567 }, spacing: { after: 120, line: 312 }, keepNext: opsi.keepNext });
const pTanpaInden = (teks, opsi = {}) => p(teks, { ...opsi, indent: { firstLine: 0 } });

function judul(level, teks) {
  if (level === 1) babAktif = (teks.match(/^BAB (\d+)/) || teks.match(/^LAMPIRAN ([A-Z])/) || [, babAktif])[1];
  const lv = [null, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4][level];
  return new Paragraph({ heading: lv, children: runs(teks), pageBreakBefore: level === 1 });
}
const setBab = (b) => { babAktif = b; };

function butir(daftar, ref = "titik") {
  return daftar.map((t, i) => new Paragraph({ children: runs(t), numbering: { reference: ref, level: 0, instance: butir.inst }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 80, line: 300 } }));
}
butir.inst = 0;
function bernomor(daftar) { butir.inst += 1; return butir(daftar, "angka"); }

function persamaan(kunci, rumus) {
  const no = daftarkan("per", kunci, babAktif);
  return new Paragraph({
    tabStops: [{ type: TabStopType.CENTER, position: LEBAR / 2 }, { type: TabStopType.RIGHT, position: LEBAR }],
    spacing: { before: 60, after: 120 },
    children: [new TextRun("\t"), ...runs(rumus, { font: "Cambria Math" }), new TextRun(`\t(${no})`)],
  });
}

function ukuranGambar(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0x89) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: "png" };
  let i = 2; // JPEG: cari penanda SOF
  while (i < b.length) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), type: "jpg" };
    i += 2 + len;
  }
  throw new Error("ukuran gambar tidak terbaca: " + file);
}

function gambar(kunci, file, keterangan, lebarCm = 15) {
  const no = daftarkan("gbr", kunci, babAktif);
  const u = ukuranGambar(file);
  const wpx = Math.round(lebarCm / 2.54 * 96), hpx = Math.round(wpx * u.h / u.w);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: u.type, data: fs.readFileSync(file), transformation: { width: wpx, height: hpx },
        altText: { title: `Gambar ${no}`, description: keterangan.replace(/\[\[|\]\]|m:|isi:|cek:/g, ""), name: kunci } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new TextRun({ text: `Gambar ${no}. `, bold: true, size: 22 }), ...runs(keterangan, { size: 22 })] }),
  ];
}

function gambarKosong(kunci, perintah, keterangan) {
  const no = daftarkan("gbr", kunci, babAktif);
  return [
    new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: [LEBAR], rows: [new TableRow({ children: [
      new TableCell({ width: { size: LEBAR, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
        borders: semuaGaris("999999", BorderStyle.DASHED),
        margins: { top: 500, bottom: 500, left: 200, right: 200 },
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: runs(`[[isi:${perintah}]]`) })] })] })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 },
      children: [new TextRun({ text: `Gambar ${no}. `, bold: true, size: 22 }), ...runs(keterangan, { size: 22 })] }),
  ];
}

const semuaGaris = (warna = "808080", gaya = BorderStyle.SINGLE) => {
  const g = { style: gaya, size: 4, color: warna };
  return { top: g, bottom: g, left: g, right: g };
};

function sel(teks, lebar, opsi = {}) {
  const isiPar = String(teks).split("\n").map((baris) => new Paragraph({
    alignment: opsi.align ?? AlignmentType.LEFT, spacing: { after: 0, line: 260 },
    children: runs(baris, { size: 20, bold: opsi.tebal }) }));
  return new TableCell({ width: { size: lebar, type: WidthType.DXA }, borders: semuaGaris(),
    shading: opsi.latar ? { type: ShadingType.CLEAR, color: "auto", fill: opsi.latar } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 }, verticalAlign: VerticalAlign.CENTER, children: isiPar });
}

// tabel(kunci, keterangan, kepala[], baris[][], lebarRelatif[], {kanan: [indeks kolom rata kanan]})
function tabel(kunci, keterangan, kepala, baris, rel, opsi = {}) {
  const no = kunci ? daftarkan("tbl", kunci, babAktif) : null;
  const total = rel.reduce((a, b) => a + b, 0);
  const lebar = rel.map((r) => Math.floor(r / total * LEBAR));
  lebar[lebar.length - 1] += LEBAR - lebar.reduce((a, b) => a + b, 0);
  const kanan = new Set(opsi.kanan || []);
  const out = [];
  if (no) out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 160, after: 80 },
    children: [new TextRun({ text: `Tabel ${no}. `, bold: true, size: 22 }), ...runs(keterangan, { size: 22 })] }));
  out.push(new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: lebar, rows: [
    new TableRow({ tableHeader: true, children: kepala.map((k, i) => sel(k, lebar[i], { tebal: true, latar: "D9E2F3", align: AlignmentType.CENTER })) }),
    ...baris.map((b) => new TableRow({ cantSplit: true, children: b.map((t, i) => {
      const tebal = opsi.barisTebal && opsi.barisTebal(b);
      return sel(t, lebar[i], { align: kanan.has(i) ? AlignmentType.RIGHT : AlignmentType.LEFT, tebal, latar: tebal ? "F2F2F2" : undefined });
    }) })),
  ] }));
  out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
  return out;
}

function keterangan(judulKotak, isi) {
  const par = [new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: judulKotak, bold: true, size: 20 })] }),
    ...isi.map((t) => new Paragraph({ spacing: { after: 40, line: 260 }, children: runs(t, { size: 20 }) }))];
  return [new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: [LEBAR], rows: [new TableRow({ children: [
    new TableCell({ width: { size: LEBAR, type: WidthType.DXA }, borders: semuaGaris("C9A227"),
      shading: { type: ShadingType.CLEAR, color: "auto", fill: "FFF4CC" }, margins: { top: 100, bottom: 100, left: 160, right: 160 },
      children: par })] })] }), new Paragraph({ spacing: { after: 120 }, children: [] })];
}

function referensi(kunci, teks, url) {
  const no = nomor.ref[kunci];
  const anak = [new TextRun(`[A${no}]\t`), ...runs(teks)];
  if (url) anak.push(new TextRun(" [Daring]. Tersedia: "), new ExternalHyperlink({ link: url, children: [new TextRun({ text: url, style: "Hyperlink" })] }));
  return new Paragraph({ children: anak, indent: { left: 737, hanging: 737 }, tabStops: [{ type: TabStopType.LEFT, position: 737 }],
    spacing: { after: 100, line: 276 }, alignment: AlignmentType.LEFT });
}

const halamanBaru = () => new Paragraph({ children: [new PageBreak()] });

module.exports = { d, p, pTanpaInden, judul, setBab, butir, bernomor, persamaan, gambar, gambarKosong, tabel, keterangan,
  referensi, nomor, daftarkan, runs, halamanBaru, mulaiPassKedua, LEBAR, MERAH };
