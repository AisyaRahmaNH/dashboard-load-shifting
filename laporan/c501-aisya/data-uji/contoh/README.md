# Contoh file data uji (BUKAN data asli)

Dua file di folder ini **angkanya karangan**, hanya untuk menunjukkan bentuk file yang dihasilkan Firebase Console
(Realtime Database → `rumah/rumah1/telemetri/<tanggal>` → ⋮ → **Export JSON**). Isinya 16 menit (12.00–12.15 WIB).
File asli dari hari uji berisi ±1.440 catatan (satu per menit) dan diberi nama `telemetri-<tanggal>.json`.

| Kunci | Arti |
|---|---|
| angka panjang (mis. `1795150800`) | waktu catatan, detik Unix (= tanggal & jam WIB) |
| `v`, `i`, `p` | tegangan (V), arus (A, + mengisi), daya aki (W), rata-rata 1 menit |
| `limit` | aki penuh dan tegangan ditahan SCC (ada surplus) |
| `kuras`, `proteksi` | syarat lepas beban; proteksi tegangan rendah aktif |
| `ch1`–`ch3`, `m1`–`m3` | relai ON/OFF dan mode AUTO/MANUAL saat ditulis |
| `soc` | SoC aki (%) |
| `on1`–`on3` | porsi waktu ON tiap kanal dalam menit itu (0–1) |
| `ac_w`, `ac_kwh`, `ac_n` | daya AC rata-rata (W), register energi PZEM (kWh), jumlah sampel PZEM valid |

- `..._EMS-mati.json`: semua kanal MANUAL OFF; `limit` true terus = surplus terbuang.
- `..._EMS-aktif.json`: kanal AUTO menyala bertahap (pompa → pemanas → LED) saat `limit` true.

Simpan file asli di `laporan/c501-aisya/data-uji/` (bukan di folder `contoh`). Jangan ikut mengekspor `rumah/rumah1/rahasia`.
