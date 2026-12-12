# Panduan Membangun Dashboard Load Shifting (untuk vibe coder)

Versi 2 (6 Okt 2026): **tanpa Supabase**. Login dan database pakai **Firebase** (paket gratis Spark),
yang tidak dijeda walaupun jarang dibuka.

Tujuan: desain Figma Make kamu (https://ignite-minus-92241944.figma.site) jadi website sungguhan.
Setiap anggota rumah login dengan akunnya sendiri, melihat data purwarupa secara langsung, bisa
menyalakan/mematikan kanal, dan semua orang melihat perubahan yang sama.

Acuan data: `analisis-data-logger.md` (folder yang sama) dan bab 13 *Rangkuman 2* (topik MQTT
`lsh/a02-demo/...`).

---

## 0. Gambaran besarnya

```
                 MQTT (realtime, tiap 2 detik)
   ESP32  ───────────────────────────────►  HiveMQ Cloud  ◄──────────►  Browser anggota rumah
 (INA226,  ◄─────────── perintah cmd/ch1..3 ─  (broker)                  (website di Vercel)
  relay)                                                                    │        │
     │ tiap 1 menit                                                         │        │ baca CSV
     └──────────►  Firebase (Auth + Realtime Database)  ◄───────────────────┘        ▼
                   login, telemetri purwarupa, log kejadian,          /data/dess/*.csv (Excel
                   pengaturan                                          Dess Monitor yang sudah
                                                                       dibersihkan, di repo)
```

| Bagian | Layanan (gratis) | Kenapa ini |
|---|---|---|
| Tampilan web | Kode hasil Figma Make (React + Tailwind + Recharts) | Desainnya sudah jadi |
| Simpan kode | GitHub | Kerja bareng, dan Vercel deploy otomatis dari sini |
| Login + database | **Firebase Authentication + Realtime Database** | Paket Spark gratis tanpa kartu kredit, tidak dijeda saat sepi, ada library ESP32 yang populer, dan bisa langsung realtime |
| Realtime ESP32 ↔ web | **HiveMQ Cloud Serverless (Free)** | Broker MQTT gratis, TLS untuk ESP32 dan WebSocket untuk browser |
| Data historis Excel | **File CSV di repo** | Data statis, tidak perlu database sama sekali (lihat langkah 9) |
| Hosting | **Vercel** | Tiap `git push` langsung online |
| Asisten coding | Claude Code / Cursor | Kamu cukup tempel prompt di tiap langkah |

Kenapa Realtime Database, bukan Firestore? Firestore gratis dibatasi **jumlah baca** (50.000/hari).
Grafik 24 jam berisi 1.440 titik, jadi dibuka ±35 kali saja sudah habis. Realtime Database dihitung
dari **ukuran data** yang diunduh (10 GB/bulan), jadi grafik panjang tetap aman.

Kenapa tetap ada MQTT? Rangkuman 2 dan firmware memakai MQTT, dan Ivan memegang backend MQTT.
Firebase dipakai untuk yang harus **tersimpan**: akun, riwayat, log, pengaturan.

---

## 1. Siapkan akun dan alat (sekali saja)

1. Buat akun: GitHub, Firebase (pakai akun Google), HiveMQ Cloud, Vercel (login pakai GitHub).
2. Pasang di laptop: **Node.js LTS**, **Git**, **Python 3**, **VS Code**, lalu Claude Code atau Cursor.
3. Cek di terminal: `node -v`, `git --version`, `python --version` harus keluar nomor versi.

---

## 2. Ambil kode dari Figma Make ke GitHub

1. Buka file Figma Make kamu → bagian kode → **unduh kode** (zip), atau kirim langsung ke GitHub
   kalau opsinya ada. (Menu Figma Make sering berubah; cari tombol download/export code.)
2. Ekstrak, buka foldernya di VS Code, lalu di terminal:
   ```bash
   npm install
   npm run dev
   ```
   Buka alamat yang muncul (biasanya `http://localhost:5173`). Kalau error, tempel pesan errornya
   ke Claude Code dan minta diperbaiki.
3. Buat repo baru di GitHub (mis. `dashboard-load-shifting`, **private**), lalu:
   ```bash
   git init
   git add .
   git commit -m "Kode awal dari Figma Make"
   git branch -M main
   git remote add origin https://github.com/<akun>/dashboard-load-shifting.git
   git push -u origin main
   ```
4. Undang Aisya dan Ivan sebagai collaborator repo.

> Aturan emas vibe coding: **commit setiap kali sesuatu sudah jalan.** Kalau AI merusak kode,
> kamu bisa kembali dengan `git checkout .`

---

## 3. Firebase: login dan database "satu rumah, banyak akun"

### 3a. Buat proyek
1. https://console.firebase.google.com → **Add project** (Google Analytics boleh dimatikan).
   Pastikan paketnya **Spark (gratis)**. Jangan upgrade ke Blaze.
2. **Build → Authentication → Get started → Email/Password → Enable.**
3. **Build → Realtime Database → Create database** → lokasi **Singapore (asia-southeast1)** →
   mulai dalam **locked mode**.
4. **Project settings → General → Your apps → Web (`</>`)** → daftarkan app → salin objek
   `firebaseConfig` (apiKey, authDomain, databaseURL, projectId, appId). Ini memang boleh publik;
   yang menjaga data adalah *Rules* di 3c.

### 3b. Bentuk data

Realtime Database itu satu pohon JSON besar. Strukturnya:

```
pengguna/
  <uid>/ rumah: "rumah1"                       ← supaya app tahu user ini milik rumah mana
rumah/
  rumah1/
    nama: "Rumah Demo A-02"
    anggota/
      <uid-kamu>:  { nama: "Bauldostac", peran: "admin" }
      <uid-ibu>:   { nama: "Ibu",        peran: "anggota" }
      <uid-juri>:  { nama: "Juri Expo",  peran: "tamu" }
      <uid-esp32>: { nama: "ESP32",      peran: "perangkat" }
    rahasia/
      mqtt: { url: "wss://xxxx.s1.eu.hivemq.cloud:8884/mqtt", username: "dashboard-a02",
              password: "...", prefix: "lsh/a02-demo" }
    pengaturan: { float_v: 13.6, ambang_kuras_a: 0.5, v_proteksi: 11.9, tunggu_detik: 600,
                  jam_mulai: "09:00", jam_selesai: "15:30", tarif_rp_kwh: 1444.70,
                  prioritas: ["ch1","ch2","ch3"], mode_demo: false }
    telemetri/
      2026-10-06/                               ← satu cabang per hari, gampang diambil per tanggal
        1759740000: { v: 13.42, i: 0.84, p: 11.3, limit: false, kuras: false, proteksi: false,
                      ch1: true, ch2: false, ch3: false, m1: "AUTO", m2: "AUTO", m3: "MANUAL" }
        1759740060: { ... }                     ← kunci = waktu (detik Unix)
    kejadian/
      -Nx8a...: { ts: 1759740123000, kanal: "ch1", jenis: "MANUAL ON", sumber: "Pengguna",
                  uid: "<uid-ibu>" }
```

Peran:
- **admin** (kamu): lihat semua, kontrol kanal, ubah Pengaturan.
- **anggota** (keluarga): lihat semua dan kontrol kanal.
- **tamu** (mis. juri expo): hanya lihat, tidak bisa membaca password MQTT jadi tidak bisa kontrol.
- **perangkat** (ESP32): menulis telemetri dan kejadian.

### 3c. Aturan akses (Realtime Database → Rules → tempel → Publish)

```json
{
  "rules": {
    "pengguna": {
      "$uid": { ".read": "auth != null && auth.uid === $uid" }
    },
    "rumah": {
      "$r": {
        "nama": {
          ".read": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid).exists()"
        },
        "anggota": {
          ".read": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid).exists()"
        },
        "pengaturan": {
          ".read": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid).exists()",
          ".write": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'admin'"
        },
        "rahasia": {
          ".read": "auth != null && (root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'admin' || root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'anggota')"
        },
        "telemetri": {
          ".read": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid).exists()",
          ".write": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'perangkat'"
        },
        "kejadian": {
          ".read": "auth != null && root.child('rumah/' + $r + '/anggota/' + auth.uid).exists()",
          "$id": {
            ".write": "auth != null && !data.exists() && (root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'perangkat' || ((root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'admin' || root.child('rumah/' + $r + '/anggota/' + auth.uid + '/peran').val() === 'anggota') && newData.child('uid').val() === auth.uid))",
            ".validate": "newData.hasChildren(['ts', 'jenis', 'sumber'])"
          }
        }
      }
    }
  }
}
```

Artinya: tanpa login tidak bisa baca apa pun; anggota hanya bisa membaca rumahnya sendiri; tamu
tidak bisa membaca `rahasia`; log kejadian tidak bisa diubah atau dihapus dari website; daftar
anggota hanya bisa diubah dari Firebase Console.

Uji aturannya di tab **Rules → Rules Playground** sebelum lanjut.

### 3d. Buat akun anggota rumah (termasuk ESP32)

1. **Authentication → Users → Add user**: isi email + password. Ulangi untuk tiap anggota rumah,
   plus satu akun khusus ESP32 (mis. `esp32-a02@rumah.local`, password panjang).
2. Salin **User UID** tiap akun dari tabel Users.
3. **Authentication → Settings → User actions**: matikan **Enable create (sign-up)** supaya orang
   asing tidak bisa daftar sendiri. (Kalaupun ada yang berhasil daftar, Rules tetap menolaknya
   karena tidak ada di `anggota`.)
4. Isi data awal: di **Realtime Database → Data**, menu ⋮ → **Import JSON**, pakai file ini
   (ganti UID dan password MQTT). **Hati-hati: Import menimpa seluruh database**, jadi lakukan
   sekali saja di awal; setelah itu tambah anggota baru dengan tombol `+` langsung di tampilan Data.
   ```json
   {
     "pengguna": {
       "UID_KAMU": { "rumah": "rumah1" },
       "UID_IBU":  { "rumah": "rumah1" },
       "UID_JURI": { "rumah": "rumah1" },
       "UID_ESP32": { "rumah": "rumah1" }
     },
     "rumah": {
       "rumah1": {
         "nama": "Rumah Demo A-02",
         "anggota": {
           "UID_KAMU":  { "nama": "Bauldostac", "peran": "admin" },
           "UID_IBU":   { "nama": "Ibu", "peran": "anggota" },
           "UID_JURI":  { "nama": "Juri Expo", "peran": "tamu" },
           "UID_ESP32": { "nama": "ESP32", "peran": "perangkat" }
         },
         "rahasia": {
           "mqtt": { "url": "wss://xxxx.s1.eu.hivemq.cloud:8884/mqtt", "username": "dashboard-a02",
                     "password": "PASSWORD_DASHBOARD", "prefix": "lsh/a02-demo" }
         },
         "pengaturan": { "float_v": 13.6, "ambang_kuras_a": 0.5, "v_proteksi": 11.9,
                         "tunggu_detik": 600, "jam_mulai": "09:00", "jam_selesai": "15:30",
                         "tarif_rp_kwh": 1444.70, "prioritas": ["ch1", "ch2", "ch3"],
                         "mode_demo": false }
       }
     }
   }
   ```

---

## 4. HiveMQ Cloud: broker MQTT

1. HiveMQ Cloud → buat cluster **Serverless (Free)**. Jangan pilih *Starter*: itu uji coba 15 hari,
   dan clusternya dihapus otomatis kalau tidak dibayar.
2. Catat host cluster, mis. `abcd1234.s1.eu.hivemq.cloud`.
   - ESP32 pakai **port 8883** (MQTT + TLS).
   - Browser pakai **`wss://<host>:8884/mqtt`** (WebSocket + TLS).
3. **Access Management → Credentials**, buat 2 akun: `esp32-a02` dan `dashboard-a02`
   (password panjang, beda-beda). Isi akun dashboard ke `rumah/rumah1/rahasia/mqtt` di Firebase,
   supaya password **tidak tertanam di kode website** dan hanya bisa dibaca setelah login.
4. Uji dulu tanpa ESP32: buka **HiveMQ WebSocket Client**, connect dengan akun dashboard, subscribe
   `lsh/a02-demo/#`, lalu publish contoh ke `lsh/a02-demo/telemetri`:
   `{"v":13.42,"i":0.84,"p":11.3,"limit":false,"kuras":false}`

---

## 5. Tambahkan login di website

Di folder proyek buat file `.env.local` (**jangan di-commit**, pastikan ada di `.gitignore`), isi
dari `firebaseConfig` langkah 3a:
```
VITE_FB_API_KEY=...
VITE_FB_AUTH_DOMAIN=xxxx.firebaseapp.com
VITE_FB_DATABASE_URL=https://xxxx-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FB_PROJECT_ID=xxxx
VITE_FB_APP_ID=...
```

Tempel prompt ini ke Claude Code/Cursor:

> Proyek ini React + Vite + Tailwind hasil Figma Make. Tambahkan login Firebase:
> 1. Pasang `firebase`, buat `src/lib/firebase.ts` yang membaca variabel `VITE_FB_*` dan
>    mengekspor `auth` (Authentication) dan `db` (Realtime Database).
> 2. Buat halaman Login (email + password, tanpa tombol daftar, ada "lupa password" pakai
>    `sendPasswordResetEmail`) dengan gaya dashboard: latar navy, kartu putih membulat, Bahasa
>    Indonesia.
> 3. Semua halaman dashboard hanya bisa dibuka setelah login (`onAuthStateChanged`).
> 4. Setelah login, baca `pengguna/{uid}/rumah` lalu `rumah/{rumahId}/anggota/{uid}` (nama, peran),
>    simpan di context `useRumah()`. Kalau tidak ada, tampilkan "Akun ini belum ditambahkan ke rumah
>    mana pun". Akun berperan 'perangkat' tidak boleh masuk dashboard.
> 5. Di header kanan tampilkan nama user dan tombol Keluar. Kalau peran = 'tamu', nonaktifkan semua
>    tombol kontrol dan beri label "Mode lihat saja". Pengaturan hanya bisa diedit 'admin'.

Uji: login dengan dua akun berbeda di dua browser (satu biasa, satu incognito). Commit kalau jalan.

---

## 6. Ganti data tiruan dengan data asli (MQTT + Firebase)

> Ganti isi `dataService.ts` (data tiruan) dengan data asli, tanpa mengubah tampilan:
> 1. Pasang `mqtt` (mqtt.js). Setelah login, baca `rumah/{rumahId}/rahasia/mqtt` (url, username,
>    password, prefix) lalu connect via WebSocket. Tamu tidak bisa membaca node ini; untuk tamu
>    jangan connect MQTT, tampilkan data terakhir dari `telemetri` hari ini (listener
>    `onValue` dengan `limitToLast(1)`).
> 2. Subscribe:
>    - `{prefix}/telemetri` → `{ v, i, p, pv_w?, load_w?, limit, kuras }` (ts = waktu terima)
>    - `{prefix}/status` → `{ ch1:{mode,on}, ch2:{...}, ch3:{...}, proteksi }`
>    - `{prefix}/online` → `1`/`0`
> 3. Perintah kanal: publish ke `{prefix}/cmd/ch1` (ch2, ch3) isi `{"mode":"MANUAL","on":true}` atau
>    `{"mode":"AUTO"}`. "Semua ke AUTO" kirim ke ketiganya. Setelah publish, `push` ke
>    `rumah/{rumahId}/kejadian` berisi `{ ts: serverTimestamp(), kanal, jenis: 'MANUAL ON' |
>    'MANUAL OFF' | 'KE AUTO', sumber: 'Pengguna', uid }`. Toggle di layar baru berubah setelah
>    pesan `status` dari alat datang (jangan optimistik), supaya yang tampil = keadaan relai asli.
> 4. Kalau `pv_w`/`load_w` tidak ada: Beban = 25 W×CH1 + 25 W×CH2 + 10 W×CH3 dari status relai,
>    dan kartu Panel Surya tampil "belum ada sensor".
> 5. Offline: dari topik `online`, atau 30 detik tanpa telemetri. Tampilkan overlay
>    "Alat terputus – menampilkan data terakhir pukul HH:MM".
> 6. Grafik 24 jam dan Riwayat: baca `rumah/{rumahId}/telemetri/{YYYY-MM-DD}` untuk tiap tanggal
>    dalam rentang (pakai `get`, bukan listener, kecuali hari ini). Kunci anak = detik Unix.
>    Log kejadian: `kejadian` dengan `orderByKey().limitToLast(200)`, tampilkan nama dari `anggota`.
>    Tombol "Unduh CSV" mengekspor data yang sedang tampil.
> 7. Pengaturan baca/tulis `rumah/{rumahId}/pengaturan`; bagian koneksi tampilkan status MQTT.
> 8. Pertahankan mode DEMO: kalau `pengaturan/mode_demo` true, pakai data tiruan lama.

Hasilnya: ketika Ibu menyalakan pompa dari HP-nya, ESP32 mengirim `status` baru, dan **semua**
browser yang terbuka ikut berubah dalam ±1 detik.

---

## 7. Yang perlu disamakan dengan firmware ESP32 (Zhafran)

| Topik | Arah | Isi | Retain? |
|---|---|---|---|
| `lsh/a02-demo/telemetri` | ESP32 → web | `{"v","i","p","limit","kuras"}` tiap 2 detik | tidak |
| `lsh/a02-demo/status` | ESP32 → web | `{"ch1":{"mode","on"},...,"proteksi"}` setiap ada perubahan | **ya** |
| `lsh/a02-demo/cmd/ch1..3` | web → ESP32 | `{"mode":"MANUAL","on":true}` / `{"mode":"AUTO"}` | tidak |
| `lsh/a02-demo/online` | ESP32 → web | `1` saat connect; LWT `0` | **ya** |

*Retain* penting: anggota yang baru login langsung melihat status relai terakhir.

Tambahan di firmware:
- MQTT pakai `WiFiClientSecure` ke port 8883 (demo boleh `setInsecure()`, lebih baik pasang CA).
- Jam dari NTP (`configTime(7*3600, 0, "pool.ntp.org")`), untuk nama cabang tanggal dan kunci waktu.
- Login Firebase dengan akun ESP32, lalu **tiap 60 detik** tulis ke
  `rumah/rumah1/telemetri/<YYYY-MM-DD>/<detik Unix>`:
  `{"v":13.4,"i":0.8,"p":10.7,"limit":false,"kuras":false,"proteksi":false,"ch1":true,"ch2":false,"ch3":false,"m1":"AUTO","m2":"AUTO","m3":"MANUAL"}`
- Setiap relai berubah karena logika otomatis atau proteksi aktif, `push` ke `rumah/rumah1/kejadian`:
  `{"ts":{".sv":"timestamp"},"kanal":"ch1","jenis":"AUTO ON","sumber":"Otomatis"}`
- Kalau WiFi putus, logika CSTC tetap jalan di ESP32. Dashboard hanya pemantau dan pemberi perintah.

Prompt untuk proyek firmware:
> Di firmware ESP32 (Arduino) ini tambahkan: (1) MQTT TLS ke HiveMQ Cloud dengan PubSubClient, topik
> dan format sesuai tabel, LWT retained di `online`, subscribe `cmd/#`; (2) library Firebase untuk
> ESP32 dari mobizt (FirebaseClient) dengan login email/password akun ESP32, tulis telemetri tiap 60
> detik dan kejadian saat relai berubah, sesuai path di atas; (3) NTP WIB. Jangan ubah logika CSTC.

(Alternatif tanpa library: REST. Login ke
`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=<apiKey>` untuk dapat
`idToken` (berlaku 1 jam), lalu `PUT <databaseURL>/rumah/rumah1/telemetri/<tgl>/<detik>.json?auth=<idToken>`.)

---

## 8. Ringkasan energi dan rupiah

`Wh kanal = Σ (rating W × kanal_on × selisih waktu antar baris dalam jam)`, rating CH1 25 W,
CH2 25 W, CH3 10 W (atau `load_w` kalau sensornya dipasang). Pakai selisih waktu sebenarnya
(lihat catatan interval di `analisis-data-logger.md`). Rupiah = kWh × `pengaturan/tarif_rp_kwh`.

> Buat fungsi `hitungEnergi(rows)` yang mengembalikan Wh per kanal per hari dari data telemetri,
> memakai selisih waktu sebenarnya antar baris (abaikan jeda > 5 menit karena berarti alat mati).
> Pakai untuk kartu "Energi dialihkan hari ini", "Estimasi penghematan", dan grafik batang Riwayat.

---

## 9. Data historis Excel Dess Monitor: simpan sebagai CSV, bukan di database

Data Dess Monitor berbeda dari telemetri purwarupa: datanya **tidak bertambah sendiri**, hanya
berubah saat kamu mengekspor Excel baru, dan hanya dipakai simulator. Jadi tidak perlu database.
Ukurannya kecil: 2 hari = 491 baris = 32 KB CSV, sebulan ±0,5 MB.

Alurnya:
1. Ekspor Excel dari Dess Monitor (makin panjang makin bagus; sampel sekarang belum pernah aki penuh).
2. Bersihkan dengan skrip pembersih yang sudah aku siapkan (`bersihkan_dess.py`, disimpan di laptop Aisya):
   ```bash
   pip install pandas openpyxl
   python bersihkan_dess.py ekspor-okt.xlsx ekspor-nov.xlsx -o dess-2026-10.csv
   ```
   Hasilnya 9 kolom: `ts, pv_w, pv_v, bat_v, bat_i, soc, load_w, mppt, grid_input`
   (angka sudah jadi angka, `bat_i` = isi − kuras, baris dobel dibuang). Contoh hasil dari Excel
   5–6 Okt: [`data/dess-2026-10-05_06.csv`](data/dess-2026-10-05_06.csv).
3. Taruh CSV di repo website: `public/data/dess/`, plus satu file `public/data/dess/daftar.json`
   berisi daftar nama file, mis. `["dess-2026-10-05_06.csv"]`. Commit dan push; Vercel ikut update.
4. Prompt untuk simulator:
   > Di halaman Otomatis, simulator membaca `/data/dess/daftar.json`, user memilih satu file
   > (atau mengunggah CSV sendiri), lalu memutar ulang dengan tombol Putar/Jeda dan slider kecepatan.
   > Jalankan logika CSTC yang sama dengan firmware (nilai ambang dari `pengaturan`, tegangan
   > diskalakan dari 48 V ke 12 V dengan membagi 4). Tampilkan grafik daya panel & SoC, garis waktu
   > nyala tiap kanal, dan kartu "Energi terbuang sebelum vs sesudah" serta "Rupiah terselamatkan".
   > Pakai `papaparse` untuk membaca CSV.

Satu catatan: file di folder `public/` bisa diunduh siapa saja yang tahu alamatnya, walau tidak
login. Isinya hanya pola pemakaian listrik inverter rumah, jadi untuk capstone biasanya tidak masalah.
Kalau ingin hanya anggota yang bisa membaca, simpan di Firebase `dess/<tanggal>` (Import JSON) dan
beri rule `.read` seperti `telemetri`. Batas 1 GB cukup untuk bertahun-tahun data.

---

## 10. Online-kan dengan Vercel

1. Vercel → **Add New Project** → pilih repo → Framework terdeteksi **Vite**.
2. **Environment Variables**: isi semua `VITE_FB_*` dari `.env.local`. Deploy.
3. Kalau halaman selain Beranda jadi 404 saat di-refresh, tambahkan `vercel.json`:
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   ```
4. Firebase → **Authentication → Settings → Authorized domains** → tambahkan domain Vercel
   (mis. `dashboard-load-shifting.vercel.app`).
5. Bagikan alamatnya ke anggota rumah. Di HP: buka di Chrome/Safari → **Tambahkan ke layar utama**.

Mulai sekarang: setiap `git push` ke `main`, Vercel otomatis memperbarui website.

---

## 11. Uji sebelum expo

- [ ] Akun admin, anggota, tamu bisa login; orang tanpa akun tidak bisa daftar.
- [ ] Tamu tidak bisa menekan tombol kontrol dan tidak bisa membaca `rahasia` (cek di Rules Playground).
- [ ] Dua orang login bersamaan: A menyalakan CH1, layar B ikut berubah.
- [ ] Log kejadian mencatat nama yang menekan tombol.
- [ ] Cabut daya ESP32: muncul "Alat terputus" dalam ±30 detik, lalu pulih saat dinyalakan lagi.
- [ ] Kirim `proteksi:true` dari HiveMQ web client: banner merah muncul.
- [ ] Grafik 24 jam terisi walaupun tidak ada yang membuka website semalaman.
- [ ] Simulator bisa memutar `dess-2026-10-05_06.csv`.
- [ ] Buka dari HP pakai data seluler (bukan WiFi rumah) tetap jalan.

---

## 12. Keamanan dan batas paket gratis

- Yang boleh ada di kode website hanya `firebaseConfig` (memang publik). Keamanan data ada di
  **Rules**. Jangan pernah menyimpan password akun ESP32 atau password MQTT ESP32 di website.
- Password MQTT dashboard dibaca dari database setelah login, jadi orang asing tidak mendapatkannya.
  Anggota yang login secara teknis bisa melihatnya lewat DevTools; untuk capstone ini cukup.
- Batas Spark Realtime Database: **1 GB tersimpan**, **10 GB unduhan/bulan**, **100 koneksi
  bersamaan**. Telemetri 1 baris/menit ≈ 200 KB/hari ≈ 75 MB/tahun, jadi aman. Kalau mau rapi,
  hapus cabang tanggal lama dari tampilan Data.
- Jangan pakai fitur Firebase yang butuh paket Blaze (Cloud Functions, Storage untuk proyek baru).
  Panduan ini sengaja tidak memakainya.
- HiveMQ: pastikan clusternya **Serverless (Free)**, bukan Starter trial.

---

## Urutan kerja yang disarankan untuk tim

| Urutan | Pekerjaan | PIC (sesuai Rangkuman 2) |
|---|---|---|
| 1 | Langkah 2: kode Figma ke GitHub, jalan di laptop | Aisya & Ivan |
| 2 | Langkah 3–4: Firebase + HiveMQ | Ivan |
| 3 | Langkah 5: login | Aisya |
| 4 | Langkah 6: data asli (uji pakai HiveMQ web client dulu, sebelum ESP32 siap) | Aisya & Ivan |
| 5 | Langkah 7: firmware kirim MQTT + Firebase | Zhafran |
| 6 | Langkah 8–9: ringkasan energi, CSV Dess Monitor, simulator | Aisya |
| 7 | Langkah 10–11: deploy dan uji | Semua |

Langkah 4–6 bisa dikerjakan **sebelum ESP32 selesai**: cukup kirim pesan palsu dari HiveMQ web client.
