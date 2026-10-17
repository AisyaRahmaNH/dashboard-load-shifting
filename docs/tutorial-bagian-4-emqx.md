# BAGIAN 4 (versi baru). EMQX Cloud Serverless (broker MQTT)

Pengganti Bagian 4 di `tutorial-dari-nol.md`. Ditulis 13 Okt 2026.

**Kenapa ganti?** HiveMQ memensiunkan paket *Serverless* gratis: cluster baru tidak bisa dibuat lagi
dan yang lama dimatikan 31 Des 2026. Yang tersisa hanya *Starter* (uji coba 15 hari, lalu berbayar).
EMQX Cloud Serverless memberi kuota gratis tiap bulan tanpa kartu kredit, dan tetap MQTT, jadi desain
Rangkuman 2 (topik `lsh/a02-demo/...`, firmware, dashboard) tidak berubah. Hanya alamat brokernya
yang lain.

| | HiveMQ (lama) | **EMQX (baru)** |
|---|---|---|
| ESP32 | port 8883 (TLS) | port **8883** (TLS) |
| Browser | `wss://<host>:8884/mqtt` | `wss://<alamat>:`**`8084`**`/mqtt` |
| Akun MQTT | Access Management → Credentials | **Access Control → Authentication** |
| Uji tanpa ESP32 | Web Client di console | **MQTTX Web** (browser) |

Kuota gratis per bulan: 1 juta *session-menit* (±23 perangkat tersambung terus) dan 1 GB lalu lintas.
Batas lain paket Serverless: maks 1.000 koneksi, 10 pesan/detik per klien, pesan maks 1 MB,
10 langganan topik per klien. Retained message dan LWT didukung.

---

## 4.1 Buat akun EMQX Cloud
1. Buka https://www.emqx.com/en/cloud/serverless-mqtt → **Get Started Free** (atau langsung
   https://cloud-intl.emqx.com/console/).
2. Daftar dengan email yang sama dengan akun lain (atau "Sign in with Google" bila ada), lalu
   verifikasi email.
3. **Jangan** memasukkan kartu kredit atau metode pembayaran apa pun.

## 4.2 Buat deployment Serverless
1. Di console, kalau diminta membuat **Project**, buat satu (proyek kita: `capstone-a02`).
2. Menu kiri **Projects → EMQX Brokers** → tombol di kanan atas (**+ New Deployment** /
   **New Broker** / **Deploy**). Di console baru, "deployment" disebut **broker**. Menu lain
   (EMQX Tables, Fleets, Agents, Network Management) tidak dipakai.
3. **Choose Plan** → pilih **Serverless**. (Jangan *Dedicated* / *BYOC*, itu berbayar.)
4. Region: pilih yang paling dekat, mis. **Singapore** (AWS atau Google Cloud, Asia-Pacific).
5. **Spend Limit: biarkan `0`.** Artinya hanya memakai kuota gratis. Kalau kuota habis, deployment
   dihentikan sementara sampai bulan berikutnya, **bukan** ditagih. Kalau tombol *View Payment
   Method* muncul, berarti Spend Limit bukan 0, kembalikan ke 0.
6. **Deployment Name**: `lsh-a02`.
7. Centang persetujuan **EMQX Serverless Usage Terms** → **Deploy**.
8. Kembali ke **EMQX Brokers**, tunggu sampai status `lsh-a02` **Running** (biasanya kurang dari
   1 menit), lalu klik namanya untuk membuka halaman broker (menu Overview, Access Control, dst.).

## 4.3 Catat alamat
Klik deployment `lsh-a02` → halaman **Overview** → bagian **Connection Information**. Catat
**Address**, bentuknya kira-kira `abc12345.ala.asia-southeast1.emqxsl.com`.

| Dipakai oleh | Alamat lengkap |
|---|---|
| ESP32 | host `<Address>`, port **8883** (MQTT over TLS) |
| Browser/website | `wss://<Address>:8084/mqtt` |

Catatan untuk firmware (Zhafran):
- Port 1883 dan 8083 (tanpa enkripsi) **tidak tersedia**. Wajib TLS.
- EMQX wajib menerima **SNI**, jadi ESP32 harus connect memakai **nama host** (bukan alamat IP).
  `WiFiClientSecure` + `PubSubClient` dengan `setServer("<Address>", 8883)` sudah mengirim SNI.
- Sertifikat CA: https://assets.emqx.com/data/emqxsl-ca.crt (untuk `setCACert`). Saat uji boleh
  `setInsecure()` dulu.

## 4.4 Buat dua akun MQTT
Di menu kiri deployment → **Access Control** → **Authentication** → **+ Add**:

| Username | Password | Dipakai oleh |
|---|---|---|
| `esp32-a02` | panjang & acak | Firmware ESP32 (diberikan ke Zhafran lewat chat pribadi) |
| `dashboard-a02` | panjang & acak, **berbeda** | Website (disimpan di Firebase, bukan di kode) |

Klik **Confirm** untuk tiap akun. EMQX tidak mengizinkan koneksi tanpa username/password, jadi
orang yang tidak punya akun ini tidak bisa mengirim perintah ke relai.

Simpan kedua password di file catatan **di luar folder proyek** (mis.
`Documents\akun-dashboard-capstone.txt`) atau password manager. **Jangan** di repo/SPEC.md.

## 4.5 Simpan akun dashboard ke Firebase
Firebase → **Realtime Database** → tab **Data** → `rumah` → `rumah1` → `rahasia` → `mqtt`. Klik
tiap nilai lalu ganti:

| Kunci | Nilai baru |
|---|---|
| `url` | `wss://<Address>:8084/mqtt` |
| `username` | `dashboard-a02` |
| `password` | password `dashboard-a02` dari 4.4 |
| `prefix` | biarkan `lsh/a02-demo` |

Tekan **Enter** setelah mengetik tiap nilai supaya tersimpan.

## 4.6 Uji coba tanpa ESP32 (pakai MQTTX Web)
MQTTX Web adalah aplikasi MQTT di browser buatan EMQ (pembuat EMQX). Tidak perlu install.

1. Buka https://mqttx.app/web-client → klik **+ New Connection**.
2. Isi:

   | Kolom | Isi |
   |---|---|
   | Name | `uji-dashboard` |
   | Host | pilih **`wss://`**, lalu isi `<Address>` |
   | Port | `8084` |
   | Path | `/mqtt` |
   | Username | `dashboard-a02` |
   | Password | password `dashboard-a02` |
   | SSL/TLS | menyala (otomatis bila memilih `wss://`) |

3. **Connect**. Status berubah menjadi *Connected* (hijau).
4. **+ New Subscription** → Topic `lsh/a02-demo/#` → **Confirm**. (`#` = semua topik di bawah
   `lsh/a02-demo`.)
5. Di kotak kirim pesan di bawah: topik `lsh/a02-demo/telemetri`, format **JSON**, isi:
   ```json
   {"v":13.42,"i":0.84,"p":11.3,"limit":false,"kuras":false}
   ```
   → klik tombol kirim (ikon pesawat kertas).
6. Pesan itu muncul dua kali di layar: sebagai pesan terkirim (kanan) dan diterima (kiri).
   Berarti broker jalan.
7. Coba juga topik `lsh/a02-demo/status`:
   ```json
   {"ch1":{"mode":"AUTO","on":true},"ch2":{"mode":"AUTO","on":false},"ch3":{"mode":"MANUAL","on":false},"proteksi":false}
   ```
8. Selesai menguji, klik **Disconnect** supaya tidak memakai kuota session-menit.

MQTTX Web ini nanti jadi "ESP32 palsu" untuk menguji dashboard sebelum alatnya selesai.

> Kalau gagal connect: cek port 8084 (bukan 8883), path `/mqtt`, protokol `wss://`, dan
> username/password (huruf besar-kecil berpengaruh). Kalau di console EMQX ada menu **Online Test**,
> itu juga boleh dipakai sebagai pengganti MQTTX Web.

### Hemat kuota
- Telemetri MQTT tiap **5 detik** (±104 MB/bulan untuk ESP32 + ±104 MB per layar yang terbuka
  24 jam). Kuota 1 GB cukup untuk ESP32 + ±8 layar yang menyala terus.
- Riwayat ke Firebase tetap tiap **60 detik**.
- Pemakaian bisa dicek di console EMQX (Overview / Billing).

### ✅ Titik cek Bagian 4
- [ ] Deployment **Serverless** `lsh-a02` berstatus **Running**, Spend Limit **0**.
- [ ] Akun `esp32-a02` dan `dashboard-a02` ada di Access Control → Authentication.
- [ ] Pesan uji di 4.6 terkirim dan diterima di MQTTX Web.
- [ ] `rahasia/mqtt` di Firebase berisi `wss://<Address>:8084/mqtt`, `dashboard-a02`, dan passwordnya.
