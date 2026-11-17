# Draf C-501 bagian Aisya

Hasil: **`C501_A-02_Aisya_Draf.docx`** (draf Word, format sama dengan draf Zhafran: Times New Roman 12, A4).
Isi: Catatan Revisi, 1.5–1.5.5, 2.9.3–2.9.4, 3.4, 4.3.5, 4.4, 5.1.10, 5.1.11 (bagian Aisya), 5.2.6, Lampiran F, Referensi.

Teks **merah** = berubah dari C-251. Stabilo kuning `[ISI: …]` / `[CEK: …]` = data belum ada / perlu disepakati.

## Membuat ulang (bila angka berubah)

```bash
python hitung_ekonomi.py > ekonomi.json   # hitung ulang alternatif S1–S6 (ubah E_KURTAIL di dalamnya)
python buat_gambar.py                     # gambar di folder gambar/
npm install docx                          # sekali saja (folder node_modules tidak di-commit)
node buat_docx.js                         # menulis C501_A-02_Aisya_Draf.docx
```

| Berkas | Isi |
|---|---|
| `hitung_ekonomi.py` | Basis 62 kWh/tahun, tarif Rp1.444,70, hasil simulasi replay ambang 98 % (log tim) |
| `buat_gambar.py` | Diagram arsitektur, struktur RTDB, alur akses, grafik payback/sensitivitas/ambang/RAB |
| `pembantu.js` | Fungsi pembuat paragraf, tabel, gambar, penomoran otomatis, markup merah/stabilo |
| `isi_*.js` | Isi tiap bab |
| `gambar/as_login.png` | Tangkapan layar halaman Masuk (17 Nov 2026) |
| `gambar/as_beranda_expo.jpg` | Tangkapan layar Beranda 30 Okt 2026 (versi expo) |
