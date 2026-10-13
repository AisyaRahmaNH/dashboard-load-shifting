# Analisis Data Logger Dess Monitor untuk Dashboard

Sumber: `Q00264509795042026-10-05-2026-10-06.xlsx` (inverter hybrid rumah, SN 91042212007900).
Isi: 1 sheet, 491 baris, 68 kolom, rekaman tiap ±5 menit dari 5 Okt 2026 00:02 sampai 6 Okt 2026 16:20.

Catatan penting: data ini berasal dari **PLTS rumah 48 V / inverter 5 kVA**, bukan dari purwarupa 12 V.
Jadi data ini dipakai untuk **analisis parameter dan simulator (digital twin)** di dashboard, sesuai bab 12
Rangkuman 2. Telemetri real-time dashboard tetap datang dari ESP32 (INA226) lewat MQTT.

## 1. Kolom yang dipakai (10 dari 68)

| Kolom Excel | Nama pendek usulan | Dipakai untuk |
|---|---|---|
| `timestamp` | `ts` | Sumbu waktu grafik, jendela jam operasi (09.00–15.30) |
| `PV1 Input Power(W)` | `pv_w` | Produksi panel, kurva produksi, deteksi surplus |
| `PV1 Input Voltage(V)` | `pv_v` | Opsional: tanda panel aktif / berawan |
| `Battery Voltage(V)` | `bat_v` | Padanan langsung V aki di purwarupa (INA226) |
| `Battery Capacity(%)` | `soc` | Gerbang SoC ≥ 95% nyala, 85% mati (logika CSTC rumah) |
| `Battery Charging Current(A)` | `bat_chg_a` | Digabung jadi satu arus bertanda: `bat_i = chg − dis` |
| `Battery Discharge Current(A)` | `bat_dis_a` | (sama, + mengisi / − terkuras, seperti INA226) |
| `AC Output Active Power(W)` | `load_w` | Konsumsi rumah, kurva konsumsi, surplus = `pv_w − load_w` |
| `MPPT1 Charger Status` | `mppt` | `Charging` / `No connect`: penanda ada pengisian surya |
| `Today generation(Wh)` | `gen_today_wh` | Kartu energi harian, cek hasil integrasi `pv_w` |

Kolom tambahan yang berguna tapi tidak wajib: `Working Mode` (Battery/Hybrid mode) dan
`Line Power Direction` (`input` = sedang ambil PLN), `Grid Voltage(V)` untuk menandai PLN padam (0 V),
dan `Output Load Percent(%)`.

Nilai turunan yang dihitung dashboard/skrip:
- `surplus_w = pv_w − load_w − daya_pengisian_aki` (kira-kira `pv_w − load_w − bat_v × bat_chg_a`)
- `bat_i = bat_chg_a − bat_dis_a`
- Energi per hari = Σ(daya × 5 menit). Cek: integrasi `pv_w` memberi ±29,0 kWh pada 5 Okt, cocok
  dengan `Today generation` 28,75 kWh, jadi data konsisten.

## 2. Kolom yang bisa diabaikan (58 kolom)

- **Konstan sepanjang data (49 kolom)**: SN, Machine Type, versi CPU, semua kolom *Rating*, semua
  setelan (Back To Grid 48 V, Cut-Off 45,5 V, Bulk/Float 52,5 V, Battery Type, Output/Charging/Solar
  priority), Buzzer, Backlight, Overload, Fault Code Record, jadwal AC charger/output (00:00),
  Load Connection, Parallel ID. Cukup dicatat sekali sebagai metadata.
  Nilai setelan Float 52,5 V dan Cut-Off 45,5 V berguna sebagai pembanding saat menskalakan ambang
  ke aki 12 V, tapi tidak perlu disimpan per baris.
- **Selalu nol / kosong**: `PV2 Input Voltage`, `PV2 Input Power`, `MPPT2 Charger Status`,
  `Battery Voltage From SCC1/SCC2` (rumah hanya pakai 1 string panel).
- **Tidak relevan untuk load shifting**: `Grid Frequency`, `AC Output Voltage`, `AC Output Frequency`,
  `AC Output Apparent Power(VA)`, `Set Date Time` (jam internal inverter, selisih ±17 menit dari
  `timestamp`), `Total generation(kWh)`.

## 3. Yang perlu diperhatikan dari sampel ini

- **Tidak ada kejadian curtailment di 2 hari ini.** SoC tertinggi hanya 69% (5 Okt 15:55) dan arus
  isi masih sampai 71 A di siang hari, jadi aki tidak pernah penuh. Pemicu CSTC (SoC ≥ 95%) tidak
  pernah tercapai. Untuk menguji simulator dan menghitung ulang angka 7,8 kWh/hari, perlu ekspor yang
  lebih panjang (beberapa minggu) yang mencakup hari aki penuh.
- **SoC kasar.** SoC melompat 51% → 67% dalam satu jam saat tegangan naik ke 52,4 V. Inverter
  tampaknya menaksir SoC dari tegangan, jadi lebih aman memakai `bat_v` + `bat_i` sebagai pemicu,
  sama seperti purwarupa.
- **Interval tidak selalu 5 menit** (483 jeda 5 menit, 7 jeda 10 menit). Integrasi energi harus
  memakai selisih waktu sebenarnya, bukan dikali 5 menit tetap.
- Semua nilai tersimpan sebagai teks di Excel, jadi perlu dikonversi ke angka saat diimpor.

## 4. Data yang TIDAK ada di Excel dan harus dari sensor purwarupa

| Data | Sumber di purwarupa | Topik MQTT (usulan Rangkuman 2) |
|---|---|---|
| Tegangan aki 12 V | INA226 | `lsh/a02-demo/telemetri` → `v` |
| Arus aki bertanda | INA226 + shunt 50 A/75 mV | `telemetri` → `i` |
| Daya aki V × I | dihitung ESP32 | `telemetri` → `p` |
| Status SCC membatasi (surplus) | logika ESP32 | `telemetri` → `limit` |
| Status aki terkuras > 0,5 A | logika ESP32 | `telemetri` → `kuras` |
| Status relai CH1/CH2/CH3 + mode AUTO/MANUAL | ESP32 | `lsh/a02-demo/status` |
| Proteksi V ≤ 11,9 V aktif | ESP32 | `status` → `proteksi` |
| Alat online / offline | LWT MQTT | `lsh/a02-demo/online` |
| Log kejadian (mode berubah, perintah manual, proteksi) | dashboard/backend | disimpan backend |

**Celah yang perlu diputuskan:** desain dashboard expo menampilkan *Daya Panel Surya (W)* dan
*Beban Saat Ini (W)*. INA226 hanya mengukur arus **aki**, jadi dua angka itu belum terukur.
Pilihan:
1. Pasang PZEM-015 di jalur keluaran SCC atau masukan inverter (perlu shunt sendiri), atau
   PZEM-004T di sisi AC keluaran inverter seperti di slide konsep, lalu kirim di `telemetri`
   sebagai `pv_w` / `load_w`.
2. Kalau tidak ada sensor tambahan: daya beban ditaksir dari rating × status relai
   (pompa 25 W, pemanas 25 W, LED 10 W), dan kartu "Panel Surya" diganti "Arus/Daya Aki".

Untuk ringkasan "energi teralihkan" per kanal, cara 2 (rating × lama relai nyala) sudah cukup
walau tanpa sensor tambahan.

## 5. Format penyimpanan yang disarankan

Satu tabel log telemetri purwarupa (tiap 5–10 detik, atau rata-rata per menit untuk grafik 24 jam):

```
ts, v, i, p, limit, kuras, ch1_mode, ch1_on, ch2_mode, ch2_on, ch3_mode, ch3_on, proteksi[, pv_w, load_w]
```

Satu tabel data historis Dess Monitor (hasil bersih Excel) untuk simulator:

```
ts, pv_w, pv_v, bat_v, bat_i, soc, load_w, mppt, grid_input
```
