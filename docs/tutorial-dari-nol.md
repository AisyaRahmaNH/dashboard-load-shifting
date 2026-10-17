# Tutorial Dashboard Capstone dari Nol

Untuk: Bauldostac (vibe coder pemula). Ditulis 6 Okt 2026.
Pasangan dokumen ini: [`panduan-membangun-dashboard.md`](panduan-membangun-dashboard.md) (gambaran
besar dan semua kode/aturan). Tutorial ini menjelaskan **cara melakukannya, klik demi klik**.

Cara pakai:
- Kerjakan berurutan. Jangan loncat.
- Tiap bagian diakhiri **✅ Titik cek**. Kalau hasilnya tidak sama, berhenti dan kirim screenshot
  atau teks errornya ke thread ini. Lebih cepat memperbaiki satu masalah daripada lima sekaligus.
- Tutorial ini mengasumsikan **laptop Windows**. Kalau kamu pakai Mac, bilang saja.

---

## Peta perjalanan

| Bagian | Isi | Hasil akhir |
|---|---|---|
| 1 | Akun dan alat | Laptop siap ngoding |
| 2 | Kode Figma ke laptop dan GitHub | Dashboard tampil di `localhost`, kodenya aman di GitHub |
| 3 | Firebase | Database + akun anggota rumah siap |
| 4 | HiveMQ | Broker MQTT siap, bisa diuji tanpa ESP32 |
| 5 | Login di website (pakai AI) | Halaman login jalan |
| 6 | Data asli (pakai AI) | Angka di dashboard berasal dari MQTT/Firebase |
| 7 | Firmware ESP32 | Alat mengirim data dan menerima perintah |
| 8 | Online-kan di Vercel | Bisa dibuka dari HP siapa pun di rumah |

Bagian 1–4 ada di file ini. Bagian 5–8 aku tulis setelah kamu selesai Bagian 4, karena prompt
untuk AI harus disesuaikan dengan isi kode Figma kamu yang sebenarnya.

---

## Kamus kecil (baca sekali)

| Istilah | Artinya |
|---|---|
| **Terminal** | Jendela tempat mengetik perintah teks. Di VS Code ada di bagian bawah. |
| **Perintah** | Teks yang diketik di terminal lalu tekan **Enter**. Di tutorial ditulis dalam kotak abu-abu. |
| **Node.js / npm** | Mesin untuk menjalankan kode website di laptop. `npm` = toko paket kode. |
| **Git** | Alat "save game" untuk kode. Setiap *commit* = satu titik simpan yang bisa dikembalikan. |
| **GitHub** | Tempat menyimpan kode di internet, dan tempat tim berbagi kode. |
| **Repo** | Satu folder proyek yang dikelola Git. |
| **localhost** | Website yang hanya jalan di laptopmu sendiri (untuk mencoba). |
| **Deploy** | Mengunggah website supaya bisa dibuka orang lain lewat internet. |

---

# BAGIAN 1. Akun dan Alat

## 1.1 Buat akun (±20 menit)

Pakai **satu email Gmail yang sama** untuk semuanya, supaya tidak bingung.

### a. GitHub
1. Buka https://github.com/signup
2. Isi email, buat password, pilih **username** (ini akan muncul di alamat repo, pilih yang rapi,
   mis. `bauldostac`).
3. Selesaikan teka-teki verifikasi, lalu masukkan **kode** yang dikirim ke email.
4. Kalau ditanya pilihan paket, pilih **Free**.
5. GitHub mungkin meminta **2FA (verifikasi dua langkah)**. Ikuti saja; pakai aplikasi
   *Google Authenticator* di HP. **Simpan recovery codes** yang diberikan (foto atau simpan di
   tempat aman).

### b. Firebase
1. Buka https://console.firebase.google.com
2. Login dengan akun Google. Setujui syarat penggunaan.
3. Berhenti di sini dulu. Proyeknya dibuat di Bagian 3.

### c. HiveMQ Cloud
1. Buka https://console.hivemq.cloud
2. Daftar (boleh "Sign up with Google"), verifikasi email.
3. Kalau langsung ditawari membuat cluster, **jangan dulu**. Kita buat di Bagian 4.

### d. Vercel
1. Buka https://vercel.com/signup
2. Pilih **Hobby** (gratis), isi nama.
3. Pilih **Continue with GitHub** → **Authorize Vercel**.

## 1.2 Pasang alat di laptop (±40 menit)

Pasang **berurutan**. Setelah semua terpasang, **restart laptop** sekali.

### a. Node.js
1. Buka https://nodejs.org → klik tombol **LTS** (bukan "Current").
2. Jalankan file `.msi` yang terunduh → **Next** terus.
3. Di layar "Tools for Native Modules", **jangan centang** "Automatically install the necessary
   tools" (tidak perlu, dan lama).
4. **Install** → **Finish**.

### b. VS Code
1. Buka https://code.visualstudio.com → **Download for Windows**.
2. Jalankan installer. Di layar "Select Additional Tasks" **centang semua**, terutama:
   - *Add "Open with Code" action…* (dua-duanya)
   - *Add to PATH*
3. **Install** → **Finish**.

### c. Git
1. Buka https://git-scm.com/downloads/win → **64-bit Git for Windows Setup**.
2. Jalankan installer. Hampir semua layar cukup **Next**, kecuali dua ini:
   - **"Choosing the default editor used by Git"** → pilih **Use Visual Studio Code as Git's
     default editor**.
   - **"Adjusting the name of the initial branch"** → pilih **Override the default branch name**
     dan biarkan isinya `main`.
3. **Install** → **Finish**.

### d. Python
1. Buka https://www.python.org/downloads → **Download Python 3.x**.
2. Jalankan installer. **PENTING:** di layar pertama, **centang "Add python.exe to PATH"** di bagian
   bawah, baru klik **Install Now**.
3. Kalau muncul "Disable path length limit", klik itu juga. **Close**.

Python dipakai untuk skrip pembersih Excel Dess Monitor
([`data/bersihkan_dess.py`](data/bersihkan_dess.py)).

### e. Asisten AI untuk ngoding (pilih satu)

| Pilihan | Kapan dipilih | Cara pasang |
|---|---|---|
| **Claude Code** | Kamu punya langganan Claude (Pro/Max) | VS Code → ikon kotak-kotak (Extensions) di kiri → cari **Claude Code** → **Install** → login dengan akun Claude |
| **Cursor** | Belum berlangganan dan mau yang gratis dulu | https://cursor.com → Download → pasang. Cursor itu VS Code yang sudah ada AI-nya, jadi tampilannya sama |

Sisa tutorial menyebut "AI". Artinya Claude Code atau Cursor, mana pun yang kamu pakai.

## 1.3 Kenalan dengan terminal

1. Buka **VS Code**.
2. Menu atas **Terminal → New Terminal** (atau tekan `Ctrl` + `` ` ``, tombol di bawah Esc).
3. Panel muncul di bawah dengan tulisan seperti `PS C:\Users\NamaKamu>`. Itu terminal (PowerShell).
4. Ketik perintah berikut **satu per satu**, tekan **Enter** setelah tiap baris:

```powershell
node -v
npm -v
git --version
python --version
```powershell


Contoh hasil yang benar (angka versinya boleh berbeda):
```
v22.20.0
10.9.3
git version 2.51.0.windows.1
Python 3.13.7
```

### Kalau muncul error

| Pesan | Penyebab | Solusi |
|---|---|---|
| `'node' is not recognized…` (atau git/python) | Terminal dibuka sebelum instalasi selesai | Tutup VS Code, buka lagi. Masih error? Restart laptop. Masih? Ulangi instalasinya. |
| `npm : File ... npm.ps1 cannot be loaded because running scripts is disabled` | Pengaturan keamanan PowerShell | Jalankan `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, ketik `Y`, Enter. Lalu coba lagi. |
| `python` membuka Microsoft Store | Centang "Add to PATH" terlewat | Coba `py --version`. Kalau jalan, pakai `py` sebagai ganti `python`. Kalau tidak, pasang ulang Python dan centang PATH. |

## 1.4 Kenalkan dirimu ke Git (sekali saja)

Di terminal (ganti dengan nama dan **email yang sama dengan akun GitHub**):

```powershell
git config --global user.name "Bauldostac"
git config --global user.email "email-github-kamu@gmail.com"
```

Tidak ada balasan apa-apa = berhasil.

## 1.5 Buat folder kerja

```powershell
mkdir C:\capstone
```

Semua proyek kita taruh di folder ini, supaya tidak tercecer di Downloads.

### ✅ Titik cek Bagian 1
- [ ] Punya akun GitHub, Firebase, HiveMQ, Vercel.
- [ ] Keempat perintah versi di 1.3 keluar angka, tidak ada error.
- [ ] AI (Claude Code / Cursor) sudah terpasang dan sudah login.
- [ ] Folder `C:\capstone` ada.

**Kirim screenshot hasil 1.3 ke thread ini** sebelum lanjut, supaya aku bisa cek versinya.

---

# BAGIAN 2. Kode Figma ke Laptop dan GitHub

## 2.1 Unduh kode dari Figma Make

1. Buka https://www.figma.com, login, buka file **Figma Make** dashboard kamu (bukan alamat
   `figma.site`-nya; itu hanya hasil publikasi).
2. Cari menu untuk mengunduh kode. Biasanya ada di salah satu tempat ini:
   - ikon kode `</>` atau tab **Code** di atas pratinjau, lalu tombol **Download**;
   - menu nama file / ikon ⋯ di kiri atas, lalu **Download code** atau **Export**.
3. Hasilnya file **.zip**.

> Menu Figma Make cukup sering berubah. Kalau tidak ketemu, kirim screenshot layar Figma Make-mu
> ke thread ini dan aku tunjukkan tombolnya.

## 2.2 Taruh di folder kerja dan buka di VS Code

1. Klik kanan file zip → **Extract All…** → ke folder `C:\capstone`.
2. Ganti nama folder hasil ekstrak menjadi **`dashboard-load-shifting`** (huruf kecil, tanpa spasi).
   Pastikan di dalamnya langsung ada file `package.json` (bukan di dalam sub-folder lagi). Kalau
   ternyata ada folder di dalam folder, pindahkan isinya satu tingkat ke atas.
3. VS Code → **File → Open Folder…** → pilih `C:\capstone\dashboard-load-shifting` →
   **Select Folder**. Kalau ditanya "Do you trust the authors…", klik **Yes, I trust**.
4. Panel kiri (Explorer) sekarang menampilkan isi proyek: `package.json`, folder `src`, dst.

## 2.3 Jalankan di laptop

Buka terminal baru (**Terminal → New Terminal**). Perhatikan terminal sekarang sudah berada di
folder proyek (`PS C:\capstone\dashboard-load-shifting>`).

```powershell
npm install
```
Ini mengunduh semua paket yang dibutuhkan ke folder `node_modules` (bisa 1–5 menit). Peringatan
kuning `WARN` atau `vulnerabilities` boleh diabaikan untuk sekarang. Yang penting tidak ada `ERR!`.

```powershell
npm run dev
```
Akan muncul kira-kira:
```
  VITE v6.x  ready in 800 ms
  ➜  Local:   http://localhost:5173/
```
Tahan **Ctrl** lalu klik alamat itu. Dashboard kamu terbuka di browser, sama seperti di Figma.

- Selama server ini jalan, terminal "sibuk". Untuk menghentikan: klik terminal, tekan **Ctrl + C**,
  lalu `Y` kalau ditanya.
- Kalau `npm run dev` error `Missing script: "dev"`, buka `package.json`, lihat bagian `"scripts"`,
  dan kirim isinya ke aku.
- Kalau ada error merah lain, **salin seluruh teks errornya**, tempel ke AI dengan kalimat:
  *"Saya menjalankan npm run dev dan muncul error ini. Tolong perbaiki."*

## 2.4 Siapkan file `.gitignore`

File ini memberi tahu Git file mana yang **tidak boleh** diunggah (paket yang besar dan file rahasia).

1. Di Explorer VS Code, cek apakah ada file bernama `.gitignore`. Kalau tidak ada: klik ikon
   **New File** di Explorer, beri nama `.gitignore`.
2. Pastikan isinya minimal:
   ```
   node_modules
   dist
   .env
   .env.local
   .DS_Store
   ```
3. Simpan (**Ctrl + S**).

## 2.5 Buat repo di GitHub

1. Buka https://github.com/new
2. **Repository name**: `dashboard-load-shifting`
3. Pilih **Private**.
4. **Jangan** centang "Add a README", ".gitignore", atau "license" (kita sudah punya kodenya).
5. **Create repository**. Biarkan halaman yang muncul tetap terbuka.

## 2.6 Unggah kode pertama kali

Hentikan dulu `npm run dev` (Ctrl + C). Lalu ketik satu per satu (ganti `<username>`):

```powershell
git init
git add .
git commit -m "Kode awal dari Figma Make"
git branch -M main
git remote add origin https://github.com/<username>/dashboard-load-shifting.git
git push -u origin main
```

Penjelasan singkat:
| Perintah | Artinya |
|---|---|
| `git init` | Jadikan folder ini repo Git |
| `git add .` | Pilih semua file yang berubah untuk disimpan |
| `git commit -m "..."` | Buat titik simpan dengan catatan |
| `git remote add origin ...` | Kenalkan alamat repo GitHub-mu |
| `git push` | Unggah titik simpan ke GitHub |

Saat `git push` pertama, akan muncul jendela login GitHub → pilih **Sign in with your browser** →
**Authorize**. Ini hanya sekali.

Refresh halaman repo di GitHub. File-file proyekmu sekarang ada di sana, tanpa folder `node_modules`.

## 2.7 Kebiasaan harian (hafalkan tiga baris ini)

Setiap kali ada yang berhasil (mis. AI selesai menambah fitur dan kamu sudah cek jalan):

```powershell
git add .
git commit -m "Tambah halaman login"
git push
```

Kalau AI merusak sesuatu dan kamu ingin **kembali ke titik simpan terakhir**:
```powershell
git checkout .
```
(Ini membuang semua perubahan yang belum di-commit. Hati-hati.)

Di VS Code juga ada versi klik-klik: ikon cabang (Source Control) di kiri → tulis pesan → **Commit**
→ **Sync Changes**.

## 2.8 Undang tim

Repo GitHub → **Settings → Collaborators → Add people** → masukkan username GitHub Aisya, Ivan,
dan Zhafran. Mereka akan dapat email undangan.

Untuk anggota tim yang ingin mengambil kode ke laptopnya sendiri:
```powershell
cd C:\capstone
git clone https://github.com/<username>/dashboard-load-shifting.git
cd dashboard-load-shifting
npm install
npm run dev
```
Setelah itu mereka cukup `git pull` sebelum mulai kerja untuk mengambil perubahan terbaru.

### ✅ Titik cek Bagian 2
- [ ] `npm run dev` menampilkan dashboard di `http://localhost:5173`.
- [ ] Kode terlihat di repo GitHub, dan **tidak ada** folder `node_modules` di sana.
- [ ] Tim sudah diundang.

**Kirim ke thread ini:** screenshot dashboard di localhost, dan screenshot daftar file di Explorer
VS Code (folder `src` dibuka). Dari situ aku menyesuaikan prompt untuk Bagian 5–6.

---

# BAGIAN 3. Firebase (login + database)

Urutannya penting: **database dibuat sebelum mendaftarkan web app**, supaya alamat database
otomatis ikut di konfigurasi.

## 3.1 Buat proyek
1. https://console.firebase.google.com → **Create a project** (atau "Add project").
2. Nama: `dashboard-load-shifting` → centang persetujuan → **Continue**.
3. Kalau ada tawaran Gemini/AI assistance, boleh dimatikan → **Continue**.
4. **Google Analytics: matikan** → **Create project** → tunggu → **Continue**.
5. Di kiri bawah pastikan tertulis paket **Spark** (gratis). **Jangan** klik Upgrade.

## 3.2 Nyalakan login email/password
1. Menu kiri → **Build** (atau "Security") → **Authentication** → **Get started**.
2. Tab **Sign-in method** → **Email/Password**.
3. Nyalakan toggle **pertama** saja (Email/Password). Toggle "Email link" biarkan mati. **Save**.
4. Tab **Settings → User actions**: **matikan "Enable create (sign-up)"** → **Save**. Artinya orang
   asing tidak bisa mendaftar sendiri; hanya kamu yang membuatkan akun.

## 3.3 Buat Realtime Database
1. Menu kiri → **Build** (atau "Databases & Storage") → **Realtime Database** → **Create Database**.
   (Pastikan yang dipilih **Realtime Database**, bukan Firestore.)
2. Lokasi: **Singapore (asia-southeast1)** → **Next**.
3. Pilih **Start in locked mode** → **Enable**.
4. Di atas tabel data terlihat alamat seperti
   `https://dashboard-load-shifting-default-rtdb.asia-southeast1.firebasedatabase.app/`. Catat.

## 3.4 Pasang aturan keamanan (Rules)
1. Masih di Realtime Database → tab **Rules**.
2. Hapus semua isinya, lalu tempel blok JSON dari
   [`panduan-membangun-dashboard.md`](panduan-membangun-dashboard.md) **bagian 3c**.
3. **Publish**. Kalau ada garis merah/error, berarti ada karakter yang terpotong saat menyalin;
   salin ulang seluruh blok.

## 3.5 Buat akun anggota rumah
1. **Authentication → Users → Add user**.
2. Buat akun-akun ini (password minimal 6 karakter, tapi pakai yang panjang):

| Email | Untuk |
|---|---|
| email kamu sendiri | admin |
| email Ibu/Ayah/anggota lain | anggota |
| mis. `juri.expo@rumah.local` | tamu (lihat saja) |
| mis. `esp32-a02@rumah.local` | perangkat (dipakai ESP32) |

   Email boleh palsu (`@rumah.local`) untuk tamu dan ESP32 karena tidak akan dipakai menerima
   email. Untuk anggota sungguhan pakai email asli supaya fitur "lupa password" berfungsi.
3. Setelah dibuat, di tabel Users ada kolom **User UID** (huruf-angka acak panjang). Salin UID tiap
   akun ke Notepad, beri label.

## 3.6 Isi data awal
1. Buka Notepad, tempel JSON dari
   [`panduan-membangun-dashboard.md`](panduan-membangun-dashboard.md) **bagian 3d langkah 4**.
2. Ganti `UID_KAMU`, `UID_IBU`, `UID_JURI`, `UID_ESP32` dengan UID asli dari 3.5 (ada di dua tempat
   untuk tiap akun: di `pengguna` dan di `anggota`). Ganti nama sesuai orangnya.
3. Biarkan bagian `rahasia/mqtt` dulu; diisi di Bagian 4.
4. **File → Save As** → nama `data-awal.json`, "Save as type: **All Files**", Encoding **UTF-8**.
5. Realtime Database → tab **Data** → ikon ⋮ (kanan atas tabel) → **Import JSON** → pilih
   `data-awal.json` → **Import**.

> **Peringatan:** Import JSON **menimpa seluruh database**. Lakukan hanya sekali di awal. Setelah itu
> ubah data dengan mengklik langsung nilai di tab Data, atau tombol `+` untuk menambah.

## 3.7 Daftarkan website ke Firebase
1. Klik ikon ⚙️ di sebelah **Project Overview** → **Project settings**.
2. Bagian **Your apps** → klik ikon **`</>`** (Web).
3. Nickname: `dashboard` → **jangan** centang Firebase Hosting (kita pakai Vercel) → **Register app**.
4. Muncul kode berisi `const firebaseConfig = { apiKey: ..., authDomain: ..., databaseURL: ..., ... }`.
   Salin bagian `firebaseConfig` ke Notepad → **Continue to console**.
5. Cek ada baris `databaseURL`. Kalau tidak ada, salin manual alamat dari 3.3.

## 3.8 Simpan konfigurasi di proyek
Di VS Code, buat file baru di folder paling atas proyek bernama **`.env.local`**, isi dari 3.7:

```
VITE_FB_API_KEY=AIza...
VITE_FB_AUTH_DOMAIN=dashboard-load-shifting.firebaseapp.com
VITE_FB_DATABASE_URL=https://dashboard-load-shifting-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FB_PROJECT_ID=dashboard-load-shifting
VITE_FB_APP_ID=1:1234567890:web:abcdef...
```

Karena `.env.local` sudah ada di `.gitignore` (2.4), file ini tidak ikut ke GitHub. Kirim isinya
ke anggota tim lewat chat pribadi, bukan lewat repo.

### ✅ Titik cek Bagian 3
- [ ] Rules sudah di-Publish tanpa error.
- [ ] Tab Data menampilkan `pengguna` dan `rumah/rumah1/...` dengan UID asli.
- [ ] Uji di **Rules → Rules Playground**: Type **read**, Location `/rumah/rumah1/telemetri`,
      **Authenticated** dengan UID tamu → hasilnya **Allowed**. Ganti Location ke
      `/rumah/rumah1/rahasia` dengan UID tamu → **Denied**. Dengan UID kamu → **Allowed**.
- [ ] File `.env.local` ada di proyek.

---

# BAGIAN 4. HiveMQ Cloud (broker MQTT)

> **⚠️ Tidak berlaku lagi (13 Okt 2026).** Paket gratis HiveMQ Serverless sudah tidak bisa dibuat.
> Ikuti [`tutorial-bagian-4-emqx.md`](tutorial-bagian-4-emqx.md) (EMQX Cloud Serverless).
> Teks di bawah disimpan hanya sebagai arsip.

## 4.1 Buat cluster gratis
1. https://console.hivemq.cloud → **Create New Cluster** (atau "Manage Cluster" kalau sudah ada).
2. Pilih **Serverless** → paket **Free**. **Jangan pilih Starter**: itu uji coba 15 hari dan
   clusternya dihapus otomatis kalau tidak dibayar.
3. Tunggu sampai status **Running**.

## 4.2 Catat alamat
Klik cluster → tab **Overview**. Catat **Cluster URL**, mis. `abcd1234.s1.eu.hivemq.cloud`.

| Dipakai oleh | Alamat lengkap |
|---|---|
| ESP32 | host `abcd1234.s1.eu.hivemq.cloud`, port **8883** (TLS) |
| Browser/website | `wss://abcd1234.s1.eu.hivemq.cloud:8884/mqtt` |

## 4.3 Buat dua akun MQTT
Tab **Access Management** → **Credentials** → buat:
1. Username `esp32-a02`, password panjang, permission **Publish and Subscribe**.
2. Username `dashboard-a02`, password panjang **berbeda**, permission **Publish and Subscribe**.

Simpan keduanya di Notepad. Password `esp32-a02` nanti diberikan ke Zhafran untuk firmware.

## 4.4 Simpan akun dashboard ke Firebase
Firebase → Realtime Database → tab **Data** → buka `rumah` → `rumah1` → `rahasia` → `mqtt`. Klik
tiap nilai lalu ganti:
- `url` → `wss://abcd1234.s1.eu.hivemq.cloud:8884/mqtt`
- `username` → `dashboard-a02`
- `password` → password dashboard dari 4.3

## 4.5 Uji coba tanpa ESP32
1. HiveMQ console → cluster → tab **Web Client**.
2. Isi username `dashboard-a02` + password → **Connect**. Status jadi hijau "Connected".
3. **Add New Topic Subscription** → topik `lsh/a02-demo/#` → **Subscribe**. (`#` artinya "semua topik
   di bawah lsh/a02-demo".)
4. Di bagian **Send Message**: Topic `lsh/a02-demo/telemetri`, Message:
   ```json
   {"v":13.42,"i":0.84,"p":11.3,"limit":false,"kuras":false}
   ```
   → **Send**.
5. Pesan itu muncul di daftar **Messages** di bawah. Berarti broker jalan.

Web Client ini nanti jadi "ESP32 palsu" untuk menguji dashboard sebelum alatnya selesai.

### ✅ Titik cek Bagian 4
- [ ] Cluster **Serverless Free** berstatus Running.
- [ ] Pesan uji di 4.5 terkirim dan diterima.
- [ ] `rahasia/mqtt` di Firebase sudah berisi alamat dan akun dashboard.

---

# Setelah ini

Kirim ke thread ini:
1. Screenshot hasil Titik cek 1 (versi alat).
2. Screenshot dashboard di localhost dan isi folder `src` (Titik cek 2).
3. Kabar bahwa Bagian 3 dan 4 sudah beres, atau di langkah mana kamu tersangkut.

Lalu aku tuliskan **Bagian 5 (halaman login)** dan **Bagian 6 (data asli)** dengan prompt AI yang
pas untuk struktur kode Figma kamu, plus cara mengecek hasil kerja AI-nya. Bagian 7 (firmware) dan
8 (Vercel) menyusul.
