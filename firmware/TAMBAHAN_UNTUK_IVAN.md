# Tambahan untuk `firmware_a02 (2).ino` (Ivan, 18 Nov 2026 malam)

> **Status: SUDAH DITERAPKAN** di `firmware_a02 (3).ino` (langkah 1–4, termasuk yang opsional). Isi logikanya sama dengan
> `firmware/lsh_a02/lsh_a02.ino`; repo hanya menambah `rahasia.h`, perintah `cmd/uji` dari MQTT, dan flag `uji` di status.

File Ivan sudah benar untuk proteksi (putus keras MANUAL 11,5 V, pulih +0,3 V, `protSebab`). Yang **belum ada**:

1. **Waktu milidetik** untuk kartu Latensi Data (uji latensi 5.1.8). Sekarang ts hanya per detik.
2. **Aturan pompa 90–98 %**: saat SoC turun di bawah 98 %, LED lalu pemanas dilepas, tetapi pompa (prioritas 1)
   tetap menyala sampai SoC < 90 %. Di file Ivan pompa ikut dilepas di 98 %. Aturan ini ditulis di laporan (Bab 1, Bab 4)
   dan di kartu Status Logika dashboard.
3. **Tanda mode uji** di telemetri dan riwayat Firebase: saat `uji on` diketik di Serial Monitor, dashboard menampilkan
   banner "mode uji" dan menit itu ditandai bukan data surplus asli.

Lakukan langkah di bawah berurutan. Setiap langkah: **cari** baris yang disebut (Ctrl+F di Arduino IDE), lalu ganti atau
tambahkan. Setelah semuanya, tekan **Verify (✓)** dulu, baru **Upload**.

---

## Langkah 1 – Waktu milidetik

**a. Cari:**
```cpp
#include <time.h>
```
**Tambahkan di bawahnya:**
```cpp
#include <sys/time.h>
```

**b. Cari:**
```cpp
long long epochMs() { return (long long)time(nullptr) * 1000LL; }
```
**Ganti seluruh baris itu dengan:**
```cpp
// ms Unix teliti sampai milidetik (18 Nov 2026, untuk uji latensi 5.1.8; dulu time(nullptr) x 1000 = per detik)
long long epochMs() {
  struct timeval tv;
  gettimeofday(&tv, nullptr);
  return (long long)tv.tv_sec * 1000LL + tv.tv_usec / 1000;
}
```

---

## Langkah 2 – Aturan pompa 90–98 %

**a. Cari baris yang diawali:**
```cpp
const float BATAS_LEPAS_SOC      = 98.0;
```
Baris itu diikuti dua baris komentar (`// BATAS_PENUH_SOC, ...` dan `// simulasi data DESS: ...`).
**Tambahkan di bawah kedua baris komentar itu:**
```cpp
const float BATAS_MATI_SOC       = 90.0;   // SoC < ini -> SEMUA kanal AUTO dilepas (termasuk pompa), 17 Nov 2026
```

**b. Cari:**
```cpp
bool socRendah()     { return socValid && socSekarang() < BATAS_LEPAS_SOC; }
```
**Tambahkan di bawahnya:**
```cpp
bool socSangatRendah() { return socValid && socSekarang() < BATAS_MATI_SOC; }   // < 90 %: semua AUTO lepas
```

**c. Cari dua baris ini (di dalam logika AUTO):**
```cpp
  // 1. SoC rendah / tegangan turun -> lepas kanal AUTO prioritas terendah yang sedang ON
  if (terakhir >= 0 && hitungRendah >= SAMPEL_TURUN) {
```
**Ganti kedua baris itu dengan:**
```cpp
  // 1. Lepas kanal AUTO prioritas terendah yang sedang ON (17 Nov 2026):
  //    - 90 % <= SoC < 98 %         : satu per satu, kanal AUTO terakhir (prioritas 1, Pompa) DISISAKAN
  //    - SoC < 90 % atau V < 12,7 V : satu per satu sampai SEMUA kanal AUTO mati
  //    - mode uji (V < 12,2 V)      : satu per satu sampai semua mati (aturan mode uji tidak berubah)
  bool bolehLepas = modeUji || socSangatRendah() || vKeputusan() < TEGANGAN_AMAN || jumlahAutoOn() > 1;
  if (terakhir >= 0 && hitungRendah >= SAMPEL_TURUN && bolehLepas) {
```

**d. Masih di blok yang sama, cari:**
```cpp
    } else if (socRendah()) {
      Serial.printf("[AUTO] SoC %.1f %% < %.0f %% -> lepas %s. Penambahan beban ditunda %lu menit.\n",
                    socSekarang(), BATAS_LEPAS_SOC, NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
```
**Ganti ketiga baris itu dengan:**
```cpp
    } else if (socSangatRendah()) {
      Serial.printf("[AUTO] SoC %.1f %% < %.0f %% -> lepas %s (semua kanal AUTO dimatikan). Penambahan beban ditunda %lu menit.\n",
                    socSekarang(), BATAS_MATI_SOC, NAMA_KANAL[terakhir], JEDA_SETELAH_LEPAS / 60000UL);
    } else if (socRendah()) {
      Serial.printf("[AUTO] SoC %.1f %% < %.0f %% -> lepas %s (kanal prioritas 1 disisakan sampai SoC < %.0f %%). Penambahan beban ditunda %lu menit.\n",
                    socSekarang(), BATAS_LEPAS_SOC, NAMA_KANAL[terakhir], BATAS_MATI_SOC, JEDA_SETELAH_LEPAS / 60000UL);
```

**e. (Opsional, hanya teks di Serial Monitor saat boot) Cari:**
```cpp
                "dilepas bila SoC < %.0f %% atau V < %.2f V selama %d s\n",
                teganganPenuh(), waitSec, BATAS_LEPAS_SOC, TEGANGAN_AMAN, SAMPEL_TURUN * 2);
```
**Ganti dengan:**
```cpp
                "dilepas satu per satu bila SoC < %.0f %% (prioritas 1 disisakan), semua AUTO lepas bila SoC < %.0f %% atau V < %.2f V, masing-masing bertahan %d s\n",
                teganganPenuh(), waitSec, BATAS_LEPAS_SOC, BATAS_MATI_SOC, TEGANGAN_AMAN, SAMPEL_TURUN * 2);
```

---

## Langkah 3 – Tanda mode uji di telemetri dan riwayat

**a. Di fungsi telemetri, cari (baris setelah blok `ac_v`/`ac_w`):**
```cpp
  snprintf(buf + len, sizeof(buf) - len, "}");
```
**Tambahkan TEPAT DI ATAS baris itu:**
```cpp
  if (modeUji) len += snprintf(buf + len, sizeof(buf) - len, ",\"uji\":true");   // dashboard: banner mode uji
```

**b. Di fungsi `tulisRiwayat()`, cari:**
```cpp
    kanal[2].otomatis ? "AUTO" : "MANUAL", socStr, acStr);
```
**Tambahkan di bawahnya:**
```cpp
  if (modeUji) {   // tandai menit mode uji: bukan bukti surplus PLTS (18 Nov 2026)
    size_t panjang = strlen(isi);
    if (panjang > 0 && panjang + 12 < sizeof(isi)) snprintf(isi + panjang - 1, sizeof(isi) - panjang + 1, ",\"uji\":true}");
  }
```

---

## Langkah 4 (opsional) – Teks proteksi di Serial Monitor

Teks lama masih menulis "perintah MANUAL ON ditahan", padahal di file ini MANUAL tidak ditahan. **Cari:**
```cpp
                  "perintah MANUAL ON ditahan.\n",
```
Baris di atasnya diakhiri `-> semua kanal OFF, "`. **Ganti kedua baris itu dengan:**
```cpp
    Serial.printf("[PROTEKSI] AKTIF: V %.2f V (ambang %.2f V), SoC %.1f %% (ambang %.0f %%) -> semua kanal AUTO OFF; "
                  "kanal MANUAL tetap jalan (hanya diputus bila V <= 11,5 V selama 20 s).\n",
```

---

## Cek setelah upload

- Serial Monitor saat boot menulis "... dilepas satu per satu bila SoC < 98 % (prioritas 1 disisakan) ..." (bila langkah 2e dipakai).
- Dashboard → Beranda → kartu **Latensi Data**: setelah ±4 menit, catatan "ts per detik" hilang.
- Ketik `uji on` di Serial Monitor → dashboard menampilkan banner mode uji; `uji off` untuk keluar.

Catatan: versi lengkap yang sudah berisi semua tambahan ini ada di `firmware/lsh_a02/lsh_a02.ino` (GitHub). Bedanya hanya
password ada di file terpisah `rahasia.h`, sedangkan di file Ivan password tetap di dalam `.ino`. File berisi password
jangan dikirim ke grup atau GitHub.
