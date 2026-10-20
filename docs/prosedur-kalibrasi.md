# Prosedur Kalibrasi Alat Asli: Load Shifter A-02

Untuk **Zhafran (firmware), Heikmal (PCB/kabel), Aisya (dashboard)** saat alat dirakit, sebelum uji akhir dan expo.
Tujuannya: angka ambang CSTC v2 (SPEC bagian 4) berasal dari **alat yang sebenarnya**, bukan tebakan datasheet.
Hasil diisi di **SPEC bagian 3.1** dan di dashboard → **Pengaturan**.

> ⚠️ **Keselamatan.** Sisi AC 220 V (inverter, dus stop kontak, PZEM-004T) hanya dikerjakan saat inverter **mati**.
> Saat upload firmware lewat USB, **cabut F4** (catu 12 V PCB). Pakai fuse sesuai SPEC 3 (F1 5 A … F5 1 A).
> Jangan menjalankan ESP32 palsu selama ESP32 asli tersambung ke broker (SPEC 5.1).

---

## 0. Persiapan

| Butuh | Untuk |
|---|---|
| Multimeter DC (dan tang ampere / clamp meter bila ada) | Pembanding tegangan & arus |
| Layar PZEM-015 di pintu box | Pembanding arus/daya DC (memakai shunt yang sama dengan INA226) |
| Laptop: dashboard (login **admin**) + MQTTX Web (`lsh/a02-demo/#`) atau Serial Monitor | Membaca `v`, `i`, `ac_w` tiap 2 s |
| Charger aki (expo) atau panel di siang cerah | Membawa aki ke kondisi penuh |
| Catu daya laboratorium yang bisa diatur 11–14 V (bila ada) | Uji proteksi tanpa menguras aki |
| Lembar isian di bagian 9 | Mencatat semua angka |

Sebelum mulai: Mode DEMO **mati**, header **Langsung**, semua kanal **AUTO**, catat nilai Pengaturan saat ini.

---

## 1. Tegangan aki (INA226)

1. Semua beban OFF, charger/SCC **dilepas**, tunggu 10 menit (aki istirahat).
2. Ukur tegangan di **kutub aki** dengan multimeter; bandingkan dengan `v` di dashboard.
3. **Lulus bila selisih ≤ 0,05 V.** Bila lebih: cek kabel VBS (W12b lewat F5) dan sambungan TB AKI; di firmware boleh
   ditambah koreksi `v_terukur = v_INA × k` (catat `k`).

## 2. Arus nol & derau sensor

1. Kondisi sama dengan langkah 1 (tidak ada arus masuk/keluar aki, inverter **mati**).
2. Rekam `i` selama **5 menit** (±150 sampel tiap 2 s) dari MQTTX/Serial.
3. Hitung **offset** = rata-rata `i`, dan **derau** = simpangan baku `i`.
4. **Lulus bila** |offset| ≤ 0,05 A dan derau ≤ 0,03 A. Offset dikurangkan di firmware (`i = i_INA − offset`).
5. Ambang `limit` CSTC memakai |I| ≤ 0,15 A: harus **≥ |offset| + 3 × derau**. Bila tidak, catat dan bahas.

## 3. Arah & skala arus

1. **Mengisi:** charger/panel tersambung, beban OFF → `i` harus **positif**.
2. **Menguras:** charger dilepas, inverter hidup, nyalakan **CH1 pompa** lewat Kontrol Manual → `i` harus **negatif**
   (perkiraan −2,3 … −2,8 A).
3. Bandingkan besar `i` dengan layar PZEM-015 (dan tang ampere). **Lulus bila selisih ≤ 3 %.**
4. Tanda terbalik → tukar kabel IN+/IN− INA226 (W11i). Skala salah → cek `R_SHUNT = 0.0015` Ω (shunt 50 A / 75 mV,
   R100 bawaan modul sudah dilepas).

## 4. Daya diam inverter (P_idle)

1. Charger dilepas, inverter **hidup tanpa beban** (semua kanal OFF).
2. Catat `v` dan `i` (rata-rata 1 menit). **P_idle = −v × i** (watt).
3. Perkiraan ±3–6 W. Nilai ini dipakai firmware untuk `pv_w = p + load_w + P_idle` (SPEC 5.1).

## 5. Daya tiap beban & efisiensi inverter

Untuk **masing-masing** kanal, sendiri-sendiri (yang lain OFF), charger dilepas:

1. Kontrol Manual → kanal itu **MANUAL ON**, tunggu 1 menit.
2. Catat `ac_w` (PZEM-004T) dan daya DC aki `P_dc = −v × i`.
3. **Efisiensi** η = `ac_w` ÷ (`P_dc` − P_idle). Perkiraan 0,85–0,90.
4. Kembalikan kanal ke **AUTO**.

| Kanal | Label | `ac_w` terukur | `P_dc` | η |
|---|---|---|---|---|
| CH1 pompa | 25 W | | | |
| CH2 pemanas | 25 W | | | |
| CH3 LED | 10 W | | | |

Bila η rata-rata jauh dari 0,9, angka 0,9 di firmware (`load_w = ac_w ÷ η`) diganti nilai terukur.
Cek juga PZEM-004T: CT harus menjepit **inti L saja** (L dan N bersama → terbaca 0 A).

## 6. Tegangan float (penentu `limit`)

1. Bawa aki ke **penuh**: charger tersambung (expo) atau panel di siang cerah (SCC), beban OFF.
2. Amati `v` dan `i`: saat penuh, arus turun mendekati 0 dan tegangan **mendatar**. Catat tegangan mendatar itu.
   (SCC PWM bisa sempat lebih tinggi di tahap *absorption*, lalu turun ke *float*; yang dicatat **float**.)
3. Isi **Pengaturan → Tegangan float** = nilai itu (dibulatkan 0,05 V) → **Simpan** (otomatis terkirim ke ESP32
   lewat `config`). Batas yang diterima: 12,5–15 V.
4. Untuk expo dengan charger: ulangi dengan **charger yang dipakai expo**; bila float charger ≠ float SCC, gunakan
   nilai charger saat expo dan kembalikan ke nilai SCC setelahnya.
5. **Lulus bila** dashboard menunjukkan *limit* (lampu "SCC membatasi" di halaman Otomatis) saat aki penuh.

## 7. Ambang kuras & proteksi

- **Ambang kuras** (`kurasA`, bawaan 0,5 A): harus jauh di atas derau (langkah 2) dan di bawah arus beban terkecil
  (LED ±1,2 A dari aki: 10 W ÷ 0,9 + daya diam inverter, dibagi ±12,8 V). 0,5 A biasanya tepat; ubah hanya bila langkah 2 menunjukkan derau besar.
- **Tegangan proteksi** (`protV`, bawaan 11,9 V): batas aman aki VRLA berbeban. Jangan diuji dengan menguras aki
  sungguhan. Bila ada **catu daya laboratorium**: lepas aki, catu PCB/INA226 dari catu daya, turunkan ke 11,8 V →
  setelah **10 s** semua kanal OFF ("Proteksi aktif"); naikkan ke ≥ 12,4 V → "Proteksi selesai".

## 8. Waktu tunggu (`waitSec`) — keputusan tim

Dengan charger tersambung dan aki penuh, jalankan **30 menit** dengan `waitSec` **60 s**, lalu 30 menit dengan
**300 s**. Hitung jumlah perpindahan relai (Riwayat Data → Log Kejadian). Simulasi memperkirakan 60 s membuat pemanas
dicoba ulang ±tiap 20 menit (SPEC 4). Tim memilih nilai akhir; isi di Pengaturan.

---

## 9. Lembar isian (salin ke SPEC 3.1)

| Besaran | Hasil | Lulus? | Dipakai di |
|---|---|---|---|
| Selisih tegangan INA226 vs multimeter | ___ V | ≤ 0,05 V | koreksi `k` firmware (bila perlu) |
| Offset arus | ___ A | ≤ 0,05 A | dikurangkan di firmware |
| Derau arus (simpangan baku) | ___ A | ≤ 0,03 A | cek pita `limit` 0,15 A |
| Selisih arus vs PZEM-015 | ___ % | ≤ 3 % | `R_SHUNT` |
| P_idle inverter | ___ W | 3–6 W | `pv_w` firmware |
| η inverter rata-rata | ___ | 0,85–0,90 | `load_w` firmware |
| Daya AC CH1 / CH2 / CH3 | ___ / ___ / ___ W | ± label | SPEC 3 (beban) |
| Tegangan float SCC | ___ V | 12,5–15 V | Pengaturan → Tegangan float |
| Tegangan float charger expo | ___ V | 12,5–15 V | Pengaturan saat expo |
| `waitSec` dipilih tim | ___ s | 5–3600 s | Pengaturan → Waktu tunggu |
| Tanggal & pengukur | ___ | | |

---

## 10. Uji fungsi akhir (CSTC v2, SPEC 4)

| # | Uji | Cara | Harus terjadi |
|---|---|---|---|
| 1 | SCC membatasi → +1 kanal | Aki penuh, charger tersambung | Setelah `waitSec`, CH1 menyala; bila masih *limit*, kanal berikutnya |
| 2 | Kuras → −1 kanal + kunci | Cabut charger saat beban menyala | Setelah `waitSec`, kanal prioritas terendah lepas; tidak dicoba lagi 10 menit |
| 3 | Di luar jendela | Ubah jam selesai ke jam sekarang − 1 menit (Pengaturan) | Semua kanal AUTO OFF. Kembalikan jamnya |
| 4 | Fail-safe | Lepas kabel I²C INA226 (W13) | Dalam 10 s semua kanal AUTO OFF; pasang lagi → normal |
| 5 | Proteksi | Langkah 7 dengan catu daya | Semua OFF termasuk MANUAL; lepas di ≥ protV + 0,5 V |
| 6 | MANUAL/AUTO | Kontrol Manual di dashboard | Relai mengikuti; tombol tersorot benar; log "Pengguna" |
| 7 | Putus koneksi | Matikan hotspot/Wi-Fi 1 menit | Dashboard "Alat terputus"; CSTC tetap jalan di ESP32; tersambung lagi → Online |
| 8 | Config tersimpan | Ubah ambang di Pengaturan, lalu restart ESP32 | Nilai baru tetap dipakai (NVS / config retained) |
| 9 | Riwayat | Biarkan 10 menit | Grafik Riwayat Data & Log Kejadian terisi (Firebase) |
