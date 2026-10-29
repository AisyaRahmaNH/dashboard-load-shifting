# Firmware ESP32: Load Shifting A-02

Folder ini untuk kode firmware ESP32 (dikerjakan **Zhafran**). Baca dulu:

1. `../SPEC.md` bagian 3 (hardware), 4 (logika CSTC), 5 (MQTT & Firebase)
2. `../docs/kontrak-firmware.md`: semua yang harus dipenuhi firmware supaya cocok dengan dashboard
3. `../tools/esp32-palsu.mjs`: contoh perilaku lengkap (ESP32 palsu yang sudah diuji dengan dashboard)

## Kode saat ini: `lsh_a02/lsh_a02.ino` (Arduino IDE)

Firmware logika **berbasis tegangan** dari tim (diunggah 29 Okt 2026): beban AUTO ditambah bila V ≥ floatV − 0,1 V selama
`waitSec`, dilepas bila V < 12,7 V selama 6 s, jeda 10 menit setelah melepas; MQTT EMQX + Firebase REST.
Pin relai mengikuti modul terpasang: **CH1 GPIO 32, CH2 GPIO 33, CH3 GPIO 25, CH4 (GPIO 26) tidak dipakai** (SPEC 7.18).
Belum sama dengan CSTC v2 di SPEC bagian 4 (tanpa proteksi aki & jendela jam): lihat SPEC 7.18.

## Mulai

1. Salin `rahasia.example.h` menjadi **`rahasia.h`** di tempat yang sama dengan kode (lihat struktur di bawah).
2. Isi `rahasia.h` dengan nilai yang dikirim Aisya lewat chat pribadi.
3. `rahasia.h` **otomatis tidak ikut ke GitHub** (`.gitignore`). Sebelum `git push`, pastikan `git status` tidak
   menampilkannya.

## Struktur (pilih salah satu)

**Arduino IDE**: sketch di folder dengan nama yang sama:

```
firmware/
└─ lsh_a02/
   ├─ lsh_a02.ino
   └─ rahasia.h          ← salinan rahasia.example.h (tidak di-commit)
```

**PlatformIO** (VS Code):

```
firmware/
├─ platformio.ini
├─ src/main.cpp
└─ include/rahasia.h     ← salinan rahasia.example.h (tidak di-commit)
```

Folder hasil build PlatformIO (`.pio/`) juga otomatis diabaikan Git.

## Kebiasaan Git

```
git pull                      # selalu sebelum mulai kerja
git add firmware              # hanya folder ini
git commit -m "Firmware: ..."
git push
```

Perubahan kontrak (topik, payload, jalur Firebase) **jangan** diubah sepihak di kode: ubah `SPEC.md` bagian 5
dulu lewat kesepakatan tim, baru kode dashboard dan firmware disesuaikan.
