// Pembuat draf C-501 bagian Aisya (.docx). Jalankan: node buat_docx.js
// Butuh pustaka "docx" (npm). Angka ekonomi dari ekonomi.json (python hitung_ekonomi.py),
// gambar dari folder gambar/ (python buat_gambar.py).
const fs = require("fs");
const h = require("./pembantu");
const { d, p, pTanpaInden, judul, tabel, keterangan, butir, referensi, nomor, runs, mulaiPassKedua } = h;
const { Document, Packer, Paragraph, TextRun, AlignmentType, LevelFormat, Footer, Header, PageNumber, HeadingLevel } = d;
const bab1 = require("./isi_bab1");
const bab23 = require("./isi_bab2_3");
const bab4 = require("./isi_bab4");
const lain = require("./isi_bab5_lain");

const TANGGAL = "17 November 2026";

function sampul() {
  const c = (t, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after ?? 80 },
    children: runs(t, { size: o.size ?? 24, bold: o.bold }) });
  return [
    c("DRAF LAPORAN C-501 KELOMPOK A-02", { size: 32, bold: true, after: 120 }),
    c("Bagian Aisya Rahma Noor Haqiqoh (PIC Bab 4 dan Lampiran)", { size: 26, bold: true }),
    c(`Draf ${TANGGAL} · dasar: C-251, Pembagian Penulisan (13 Nov), Log Perubahan dan SINKRONISASI_TIM (14 Nov), firmware_a02.ino (14 Nov), repositori dashboard`, { size: 22, after: 240 }),
    ...(process.env.VERSI === "simulasi" ? keterangan("VERSI SEMENTARA (karena tenggat pengumpulan)", [
      "Beberapa tangkapan layar dashboard berasal dari simulator perangkat lunak yang meniru ESP32, BUKAN dari alat asli. Semuanya diberi tanda [CEK: SEMENTARA]. Hasil uji alat (Tabel 5.1, 5.2, before-after) sengaja dikosongkan dan diisi setelah pengujian dengan ESP32 asli; presentasi sidang memakai data asli.",
    ]) : []),
    judul(2, "Cara membaca draf ini"),
    ...butir([
      "Teks hitam biasa adalah isi yang sama dengan C-251 atau isi baru yang tidak bertentangan dengannya. Teks ini mengikuti keputusan tim 14 November 2026 dan siap disalin ke LaTeX bersama.",
      "[[m:Teks merah adalah isi yang berubah dari C-251]], misalnya angka kurtailmen 936 → 434 kWh/tahun (Juli 2026 × 12), broker HiveMQ → EMQX Cloud, atau riwayat SPIFFS → Firebase. Saat digabung ke LaTeX, warna merah dihapus; perubahan tetap tercatat di Catatan Revisi dan Subbab 5.2 Improvement.",
      "[[isi:...]] berstabilo kuning adalah data yang belum ada (hasil uji ulang, tangkapan layar). [[cek:...]] adalah hal yang perlu dicek atau disepakati tim. Tidak ada hasil uji yang dikarang.",
      "Kotak kuning KETERANGAN berisi petunjuk pengerjaan dan bagian anggota lain; hapus sebelum digabung.",
      "Nomor tabel, gambar, persamaan, dan referensi masih sementara (dinomori per bab dalam draf ini). Aisya sebagai PIC Bab 4 dan penyusun LaTeX menomori ulang saat penggabungan.",
      "Hasil uji hanya memuat besaran yang benar-benar diukur purwarupa (INA226, PZEM-004T, riwayat Firebase). Angka dari simulasi data DESS hanya dipakai di Subbab 1.5 sebagai analisis alternatif dan selalu ditandai \"simulasi\"; tambahan impor PLN tidak dipakai karena tidak dapat diukur alat.",
      "Dua skala selalu dibedakan: rumah studi kasus (4,95 kWp, 24 kWh, 48 V) dan purwarupa (panel 50 Wp, aki 12 V 3 × 9 Ah).",
      "Semua angka ekonomi dihitung oleh skrip hitung_ekonomi.py dan gambar oleh buat_gambar.py di folder laporan/c501-aisya repositori, sehingga dapat dihitung ulang bila angka kurtailmen berubah.",
    ]),
    judul(2, "Daftar bagian Aisya dan status draf"),
    ...tabel(null, "", ["No", "Subjudul", "Status pembagian", "Status draf ini", "Yang masih harus dikerjakan"],
      [["–", "Catatan Revisi Dokumen", "Wajib", "Draf lengkap", "Tanggal kirim; hapus [CEK] setelah uji ulang"],
       ["1.5–1.5.5", "Usulan solusi dan analisis alternatif", "Wajib / Perbarui", "Draf lengkap (basis Juli 2026 × 12 = 434 kWh, Metode B)", "Samakan basis dengan Zhafran & Heikmal; biaya modul skala rumah"],
       ["2.9.3", "Firebase Authentication dan Realtime Database", "Baru", "Draf lengkap", "Cek batas paket Spark"],
       ["2.9.4", "Aplikasi web dashboard dan hosting Vercel", "Baru", "Draf lengkap", "–"],
       ["3.4–3.4.4", "Metode penyimpanan data dan dashboard", "Perbarui", "Draf lengkap", "Samakan skor matriks dengan 3.6 (Zhafran)"],
       ["4.3.5.1–4.3.5.8", "Implementasi dashboard web", "Wajib / Baru", "Draf lengkap", "Tangkapan ulang saat alat online dan riwayat terisi"],
       ["4.4.1–4.4.2", "RAB rencana dan realisasi", "Wajib", "Draf lengkap (format ZEPHIRUS, per bagian)", "Lengkapi baris [CEK]: komponen terpasang tanpa catatan beli"],
       ["5.1.10", "Pengujian fungsionalitas dashboard", "Wajib", "Tabel uji siap", "Kolom uji ulang setelah firmware 14 Nov di-flash"],
       ["5.1.11", "Before-after (data riwayat dan grafik)", "Wajib", "Tabel dan gambar kosong (keputusan tim: uji di rumah studi kasus)", "Isi tabel dan grafik dari data pemasangan di rumah"],
       ["5.2.6", "Penambahan dashboard Firebase dan Simulasi Beban", "Baru", "Draf lengkap", "–"],
       ["Lampiran F", "Tangkapan layar website", "Pendukung 4.3.5 & 5.1.10", "Draf lengkap", "—"]],
      [1.4, 2.6, 1.4, 1.6, 2.6]),
  ];
}

function bangun() {
  return [
    ...sampul(),
    ...lain.revisi(h),
    ...bab1(h),
    ...bab23(h),
    ...bab4(h),
    ...lain.bab5(h),
    ...lain.lampiran(h),
  ];
}

// Pass 1: mendaftarkan nomor gambar/tabel/persamaan/referensi; pass 2: merender dengan nomor final
bangun();
mulaiPassKedua();
const isi = bangun();

// Referensi berurutan menurut kemunculan pertama di teks; yang tidak dikutip tidak ditampilkan
const daftar = lain.referensi.filter(([k]) => nomor.ref[k]).sort((a, b) => nomor.ref[a[0]] - nomor.ref[b[0]]);
const belum = Object.keys(nomor.ref).filter((k) => !lain.referensi.find(([x]) => x === k));
if (belum.length) throw new Error("Referensi tanpa entri: " + belum.join(", "));
const blokRef = [
  judul(1, "REFERENSI BAGIAN AISYA"),
  ...keterangan("KETERANGAN untuk Aisya (hapus sebelum digabung)", [
    "Gaya IEEE dengan kode [A1], [A2], … (A = Aisya, seperti [Z…] di draf Zhafran), bernomor menurut urutan kemunculan dalam draf ini. Saat digabung, nomori ulang dan gabungkan duplikat dengan referensi anggota lain (C-251, Permen ESDM 2/2024, log perubahan kemungkinan juga dipakai Zhafran dan Ivan).",
    "Setiap sumber daring diberi tautan ke sumber asli. Dokumen internal tim boleh dipindah ke lampiran bila pembimbing tidak menerimanya sebagai referensi.",
  ]),
  ...daftar.map(([k, t, u]) => referensi(k, t, u)),
];

const font = "Times New Roman";
const doc = new Document({
  creator: "Kelompok Capstone A-02",
  title: "Draf C-501 A-02 bagian Aisya",
  styles: {
    default: { document: { run: { font, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font, size: 28, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 0, after: 240 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font, size: 24, bold: true }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font, size: 24, bold: true }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } },
      { id: "Heading4", name: "Heading 4", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font, size: 24, bold: true, italics: true }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 3 } },
    ],
  },
  numbering: { config: [
    { reference: "titik", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] },
    { reference: "angka", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1701, right: 1417, bottom: 1417, left: 1701 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: "Draf C-501 A-02 · bagian Aisya", size: 18, color: "808080" })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }) },
    children: [...isi, ...blokRef],
  }],
});

const keluar = process.argv[2] || (process.env.VERSI === "simulasi" ? "C501_A-02_Aisya_Draf_SEMENTARA-simulasi.docx" : "C501_A-02_Aisya_Draf.docx");
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(keluar, buf);
  console.log("tersimpan:", keluar, (buf.length / 1024).toFixed(0) + " KB",
    "| gambar:", Object.keys(nomor.gbr).length, "tabel:", Object.keys(nomor.tbl).length,
    "persamaan:", Object.keys(nomor.per).length, "referensi:", daftar.length);
});
