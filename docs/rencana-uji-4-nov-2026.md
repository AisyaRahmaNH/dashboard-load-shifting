# Rencana Uji Alat · Rabu, 4 November 2026 (1 hari)

Tujuan: membuktikan **(1) sistem otomatis bekerja dengan benar** dan **(2) load shifting mengurangi energi yang terbuang**.
Yang diuji hanya **beban dan sistem**. Akurasi sensor (INA226, PZEM-015, PZEM-004T) **sudah diuji sebelumnya** dan tidak
diulang. Catatan proyek: SPEC bagian 7.35.

- **Tanpa otomatis (pembanding)** = **dihitung** dari laju energi terbuang yang diukur di Blok A (aki penuh, semua beban
  mati), lalu dikalikan lama Blok B.
- **Dengan otomatis** = **diukur dan dicatat** penuh di Blok B.
- Sumber energi = **charger aki 2 ampere 13,8 volt**, dayanya tetap dan tidak bergantung cuaca.

> Tidak ada password di file ini. Tegangan 220 volt ada di sisi AC: jangan membuka terminal AC saat inverter menyala.

---

## 1. Kondisi setiap komponen saat uji

| Komponen | Kondisi saat uji | Cara memastikan | Harapan keluaran | Alasan |
|---|---|---|---|---|
| **Panel surya** | **Tidak dipakai**: lepas **fuse F1** (panel ke SCC) | fuse F1 dicabut dan disimpan | tidak ada arus dari panel | Daya panel berubah-ubah dan tidak bisa diukur (tidak ada sensor di sisi panel). Kalau panel ikut mengisi, perbandingan Blok A dan Blok B tidak adil dan perhitungan energi terbuang salah. |
| **SCC** | tetap terpasang seperti biasa (fuse F2 terpasang) | — | SCC menyala, tetapi tidak mengisi karena panel dilepas | Kabel SCC bagian dari BUS; tidak perlu dibongkar. |
| **Aki VRLA 12 volt 9 Ah** | **ketiganya tersambung paralel** seperti terpasang (total 27 Ah), fuse F3 terpasang | ukur tegangan masing-masing aki sebelum fuse F3 dipasang | selisih tegangan antar-aki **tidak lebih dari 0,1 volt** | Firmware menghitung SoC dengan kapasitas 27 Ah. Kalau satu aki dilepas, persentase SoC salah. Aki yang tegangannya beda jauh akan saling mengisi dengan arus besar saat disambung. |
| **Charger aki 2 ampere 13,8 volt** | tersambung ke **BUS plus dan BUS minus** (bukan ke kutub aki), dicolok lewat **stopkontak bersaklar** | semua beban mati, charger dicolok: kartu **Arus Aki** di dashboard bernilai **positif** | arus aki ±+1,5 sampai +2 ampere saat aki belum penuh | Sensor arus (INA226) ada di kabel negatif aki. Kalau charger dipasang langsung di kutub aki, arusnya tidak terbaca dan semua hitungan salah. Stopkontak bersaklar memudahkan cabut-colok di Blok C. |
| **Inverter 300 watt** | **menyala terus** seharian | lampu indikator inverter menyala | — | Beban berupa peralatan 220 volt. Inverter sendiri memakai ±10 watt; daya ini tercatat di uji T3. |
| **Pompa akuarium (kanal 1)** | terhubung ke stopkontak kanal 1, **terendam air** | pompa di dalam air akuarium | — | Pompa yang menyala kering bisa rusak. |
| **Pemanas akuarium (kanal 2)** | terhubung ke stopkontak kanal 2, **terendam air** | pemanas di dalam air, batas air di atas garis minimum pemanas | — | **Pemanas tidak boleh menyala di luar air** (bisa pecah atau terbakar). |
| **Lampu LED (kanal 3)** | terhubung ke stopkontak kanal 3 | — | — | Beban paling kecil (10 watt). |
| **PCB ESP32** | fuse F4 terpasang, firmware terbaru sudah diunggah | dashboard menulis **Online** | Serial Monitor: `[FB] Riwayat tersimpan.` tiap 60 detik | Riwayat Firebase menjadi cadangan kalau rekaman di dashboard hilang. |
| **Sensor INA226** | fuse F5 terpasang | tegangan aki di dashboard terbaca 12–14 volt | bukan 0 volt | Fuse F5 memberi tegangan ke pin pembaca tegangan INA226 (SPEC 7.30). |
| **PZEM-004T (beban AC)** | terbaca | kartu Beban Saat Ini menampilkan angka watt | saat beban menyala angka watt naik | Mengukur daya beban sebenarnya. |
| **Layar PZEM-015** | menyala, hanya pembanding | — | angka volt dan ampere mirip dashboard | Tidak dibaca alat; cukup untuk dicek mata. |
| **Internet** | hotspot HP + powerbank | dashboard Online | — | ESP32 dan laptop sama-sama butuh internet. |
| **Dashboard** | laptop admin, **Mode DEMO mati**, header **Langsung**, **tab tidak pernah ditutup atau dimuat ulang** | tulisan "data … detik lalu" terus berganti | tombol **Unduh CSV** menunjukkan jumlah baris yang terus bertambah | Rekaman CSV di dashboard hilang kalau tab ditutup atau dimuat ulang. |

### Pengaturan di dashboard (menu Pengaturan)

| Pengaturan | Nilai | Alasan |
|---|---|---|
| Tegangan float | **13,8 volt** (sesuai charger; pastikan dengan langkah I-7) | Firmware menganggap aki penuh pada float − 0,1 = **13,7 volt**. Kalau angka ini lebih tinggi dari tegangan charger, beban tidak akan pernah menyala otomatis. |
| Waktu tunggu keputusan | **60 detik** | Supaya keputusan otomatis terlihat dalam hitungan menit. |
| Sumber pengisian aki | **Charger aki** | Label kartu dan Alur Energi menjadi "Charger Aki". |
| Kapasitas aki | **27 Ah** | Tiga aki 9 Ah paralel. |
| Prioritas beban (menu Otomatis) | **Pompa → Pemanas → Lampu LED** (bawaan) | Urutan menyala dan urutan dilepas di skenario uji mengikuti ini. |

### Perkiraan perilaku dengan charger 2 ampere

| Keadaan | Perkiraan daya | Yang akan terjadi | Alasan |
|---|---|---|---|
| Daya charger | 2 ampere × ±13,4 volt ≈ **27 watt** | diukur pasti di uji T3 | Angka di label charger adalah batas; daya sebenarnya diukur. |
| Inverter + PCB saja (semua beban mati) | ±10 watt | sisa daya charger untuk aki dan beban ±17 watt | Data 3 November: beban 20,6 watt membuat aki mengeluarkan 31,5 watt, jadi inverter memakai ±10 watt. |
| Aki penuh, beban mati | aki hanya menyerap ±3–4 watt | **±13 watt terbuang** (charger menganggur) | Inilah energi terbuang yang ingin dikurangi load shifting. |
| Pompa menyala otomatis | sistem memakai ±38 watt, charger hanya 27 watt | **tidak ada energi terbuang**, tetapi **aki ikut menyuplai ±11 watt** | Pompa lebih besar dari sisa daya charger. Firmware baru melepas beban kalau tegangan di bawah 12,7 volt, jadi pompa tetap menyala sementara aki pelan-pelan turun. |
| Pemanas dan lampu | kemungkinan **tidak ikut menyala** | setelah pompa menyala tegangan turun di bawah 13,7 volt, jadi firmware berhenti menambah beban | Perilaku yang benar menurut logika firmware, bukan kerusakan. |

---

## 2. Langkah inisialisasi (berurutan)

| No | Waktu | Langkah | Harapan keluaran | Alasan |
|---|---|---|---|---|
| I-1 | Malam ini | **Unggah firmware terbaru** ke ESP32 (cabut fuse F4 saat mengunggah lewat kabel USB, pasang lagi setelah selesai) | Serial Monitor (115200): `[FB] Riwayat tersimpan.` setiap 60 detik | Firmware ini sudah berisi kunci Firebase, jadi riwayat tersimpan walau dashboard ditutup. |
| I-2 | Malam ini | **Lepas fuse F1** (panel) | panel tidak mengisi | Sumber hanya charger. |
| I-3 | Malam ini | Pastikan **ketiga aki tersambung** dan fuse F3 terpasang | tegangan tiap aki selisih ≤ 0,1 volt | Kapasitas 27 Ah sesuai firmware. |
| I-4 | Malam ini | Sambungkan **charger ke BUS plus dan BUS minus**, colok ke stopkontak bersaklar; semua kanal di Kontrol Manual dibuat **MANUAL OFF** | kartu Arus Aki **positif** | Memastikan arus charger terbaca sensor. |
| I-5 | Malam ini sampai pagi | **Biarkan charger mengisi semalaman** | pagi hari: arus aki < 0,3 ampere, tegangan ±13,8 volt; Serial Monitor menulis `SoC = 100%` | Aki penuh dan SoC terkalibrasi; semua uji dimulai dari keadaan yang sama. |
| I-6 | 07.30 | Urutan menyalakan: **hotspot → ESP32 → laptop**; buka dashboard, login admin | header **Online**, "data … detik lalu" berganti | Data mengalir sebelum uji dimulai. |
| I-7 | 07.40 | Baca **tegangan aki** di dashboard saat arus < 0,3 ampere | ±13,8 volt | Inilah tegangan float charger yang sebenarnya. Isi angka ini di Pengaturan → Tegangan float. |
| I-8 | 07.45 | Isi **Pengaturan** (tabel di bagian 1) → Simpan | Serial Monitor `[CONFIG] (dashboard) … tunggu 60 s` | Firmware memakai nilai yang sama. |
| I-9 | 07.50 | Kontrol Manual: semua kanal **MANUAL OFF**, lalu klik **AUTO** satu per satu | ketiga relai mati, mode AUTO | Mulai dari keadaan bersih; mengubah ke AUTO tidak menyalakan relai. |
| I-10 | 07.55 | **Foto awal**: Beranda dashboard, layar PZEM-015, isi box (relai dan lampu indikator), akuarium | 4 foto | Bukti kondisi awal untuk laporan. |

---

## 3. Kapan charger dicolok dan beban terhubung pada setiap uji

Semua beban **selalu tersambung secara fisik**. Yang berubah hanya **mode kanal** (AUTO atau MANUAL) dan **charger**.

| Uji | Jam | Charger | Panel | Beban (mode kanal) | Alasan |
|---|---|---|---|---|---|
| Inisialisasi | malam – 08.00 | **dicolok** | dilepas | semua MANUAL OFF, lalu AUTO | Mengisi aki sampai penuh. |
| T2 Waktu respons tombol | 08.00–08.15 | dicolok | dilepas | kanal yang diuji MANUAL | Mengukur kecepatan perintah dari dashboard. |
| S1 Surplus → beban menyala | 08.15–09.00 | **dicolok** | dilepas | semua **AUTO**, relai mati di awal | Aki penuh dan charger menahan 13,8 volt adalah kondisi "surplus". |
| S4 Mode MANUAL dihormati | 09.00–09.15 | dicolok | dilepas | **pemanas MANUAL OFF**, lainnya AUTO | Memastikan otomatis tidak menimpa pilihan pengguna. |
| S2 Tegangan turun → beban dilepas | 09.15–09.40 | **dicabut** | dilepas | ketiganya **menyala dalam mode AUTO** (MANUAL ON lalu AUTO) | Tanpa charger, tegangan turun di bawah 12,7 volt sehingga beban harus dilepas mulai prioritas terendah. |
| S3 Kunci 10 menit | 09.40–09.55 | **dicolok lagi** | dilepas | AUTO | Setelah melepas beban, firmware tidak boleh menambah beban selama 10 menit. |
| T3a Profil daya sistem | 09.55–10.05 | **dicabut** | dilepas | MANUAL bertahap: semua OFF → pompa → pompa + pemanas → semua | Tanpa charger, daya yang keluar dari aki sama dengan pemakaian sistem pada tiap keadaan. |
| T3b Daya charger | 10.05–10.10 | **dicolok** | dilepas | semua MANUAL ON | Beban lebih besar dari charger, jadi charger pasti bekerja penuh dan dayanya bisa dihitung. |
| S5 Pengaman sensor | 10.10–10.20 | dicolok | dilepas | pompa menyala dalam mode AUTO | Mencabut fuse F5 harus mematikan semua kanal AUTO. |
| S6 Internet putus | 10.20–10.35 | dicolok | dilepas | AUTO | Alat harus tetap bekerja walau internet putus. |
| **Blok A** (tanpa load shifting) | 10.35–11.35 | **dicolok terus** | dilepas | semua **MANUAL OFF** | Aki kembali penuh, lalu energi charger terbuang. Ini dasar perhitungan pembanding. |
| **Blok B** (dengan load shifting) | 11.45–13.45 | **dicolok terus** | dilepas | semua **AUTO** | Kondisi sama dengan Blok A, hanya otomatis dinyalakan. |
| **Blok C** (sumber naik-turun) | 13.45–15.00 | **dicabut 10 menit → dicolok 15 menit**, diulang 3 kali | dilepas | semua AUTO | Menirukan awan lewat (lihat bagian 5). |
| Penutup | 15.00 | dicolok | dilepas | semua AUTO | Aki kembali diisi. |

---

## 4. Tugas tim saat uji (siaga foto dan pencatatan)

| Peran | Kapan | Yang dilakukan | Lewat apa | Simpan dengan nama | Alasan |
|---|---|---|---|---|---|
| **Operator alat** | setiap pergantian uji | mencabut/mencolok charger, mencabut/memasang fuse F5, memastikan pompa dan pemanas tetap di dalam air | tangan + stopkontak bersaklar | — | Satu orang yang menyentuh alat supaya tidak ada aksi ganda. |
| **Operator dashboard** | setiap pergantian uji | mengubah mode kanal dan Pengaturan sesuai bagian 3 | dashboard di laptop | — | Semua perintah tercatat di log kejadian. |
| **Operator dashboard** | akhir Blok A, akhir Blok C, dan setiap ada masalah | **Unduh CSV** (data sensor) dan **Unduh log kejadian** (menu Riwayat Data) | tombol di dashboard | `data-lsh-a02-…csv` (otomatis), lalu ganti nama menjadi `blokA.csv`, `blokB-C.csv` | Rekaman CSV hilang kalau tab tertutup; unduh berkala mencegah kehilangan data. |
| **Pencatat** | setiap uji S dan T | mengisi jam mulai, jam kejadian, tegangan saat itu, hasil (bagian 6) | lembar catatan + stopwatch HP | `catatan-uji-4nov.jpg` (foto lembar) | Waktu respons dihitung dari catatan ini. |
| **Pencatat** | awal dan akhir setiap uji | **tangkapan layar** Beranda dashboard (kartu Baterai, Arus Aki, Beban, Alur Energi) | laptop: tombol Windows + Shift + S | `S1-awal.png`, `S1-akhir.png`, dan seterusnya | Bukti visual untuk laporan dan poster. |
| **Pencatat** | saat relai berpindah (S1, S2, Blok C) | **foto/video pendek** isi box dan akuarium (relai, pompa, lampu) | kamera HP | `S2-relai-lepas.mp4`, dan seterusnya | Membuktikan relai benar-benar bergerak, bukan hanya tampilan. |
| **Semua** | 15.10 | mengumpulkan semua file ke satu folder Google Drive kelompok | — | folder `Uji 4 Nov 2026` | Bahan olah data dan laporan di satu tempat. |

---

## 5. Jadwal dan cara menilai

Singkatan kolom **Kondisi**: **Sumber** = charger dicolok atau dicabut · **Mode** = mode kanal di Kontrol Manual ·
**Aki** = keadaan awal aki. Trik **"nyalakan lalu AUTO"**: buat kanal **MANUAL ON**, lalu kembalikan ke **AUTO**; relai
tetap menyala tetapi sekarang dikendalikan logika otomatis (dipakai di S2 dan S5).

| Jam | Kode | Uji | Kondisi | Langkah | Data diambil | Cara menilai (lulus bila) |
|---|---|---|---|---|---|---|
| 07.30–08.00 | — | **Inisialisasi** | lihat bagian 2 | langkah I-6 sampai I-10 | foto awal | header **Online**; kartu Baterai "coulomb counting ESP32" |
| 08.00–08.15 | **T2** | Waktu respons tombol | Sumber dicolok · kanal yang diuji MANUAL · aki penuh | 5 kali klik MANUAL ON/OFF; stopwatch dari klik sampai bunyi "klik" relai dan sampai dashboard berubah; akhiri dengan MANUAL OFF lalu AUTO | lembar T2 | rata-rata **≤ 2 detik** |
| 08.15–09.00 | **S1** | Surplus → beban menyala | Sumber dicolok · semua AUTO, relai mati · aki penuh | tunggu; catat jam tiap kanal menyala dan tegangan saat itu | log kejadian + CSV | **pompa menyala ≤ 64 detik** setelah tegangan ≥ 13,7 volt; kanal berikutnya hanya menyala bila tegangan tetap ≥ 13,7 volt selama 60 detik lagi; bila tegangan turun, penambahan **berhenti** (benar) |
| 09.00–09.15 | **S4** | Mode MANUAL dihormati | Sumber dicolok · pemanas MANUAL OFF, lainnya AUTO · aki penuh | tunggu 10 menit | log kejadian | pemanas **tidak pernah** menyala |
| 09.15–09.40 | **S2** | Tegangan turun → beban dilepas | Sumber **dicabut** · ketiganya menyala dalam AUTO · aki penuh | cabut charger; catat jam saat tegangan < 12,7 volt dan jam tiap kanal dilepas | CSV + log kejadian | dilepas **lampu dulu, lalu pemanas, lalu pompa**; tiap pelepasan **≤ 8 detik** setelah tegangan < 12,7 volt; berhenti melepas bila tegangan kembali ≥ 12,7 volt |
| 09.40–09.55 | **S3** | Kunci 10 menit | Sumber dicolok lagi · AUTO · aki sedikit turun | amati 10 menit sejak pelepasan terakhir | log kejadian | **tidak ada** kanal yang menyala selama 10 menit |
| 09.55–10.10 | **T3** | Profil daya sistem + daya charger | lihat tabel T3 | T3a: charger dicabut, MANUAL bertahap tiap 1 menit; T3b: charger dicolok, semua tetap menyala 2 menit | tabel T3 | didapat daya sistem tiap keadaan dan **daya charger** |
| 10.10–10.20 | **S5** | Pengaman sensor | Sumber dicolok · pompa menyala dalam AUTO | cabut **fuse F5** selama 30 detik, pasang lagi | log kejadian + tangkapan layar | semua kanal AUTO **mati ≤ 10 detik**; dashboard menulis "tegangan tidak terbaca" |
| 10.20–10.35 | **S6** | Internet putus | Sumber dicolok · AUTO | matikan hotspot 2 menit, nyalakan lagi | log setelah online | header **Online lagi ≤ 30 detik** |
| 10.35–11.35 | **Blok A** | **Tanpa load shifting** | Sumber dicolok terus · semua MANUAL OFF · aki sedikit turun → penuh | biarkan 60 menit, jangan disentuh | CSV Blok A | dicatat **laju energi terbuang** saat aki sudah penuh |
| 11.35–11.45 | — | Simpan data | — | Unduh CSV + log kejadian; semua kanal **AUTO** (relai mati) | file CSV | file tersimpan |
| 11.45–13.45 | **Blok B** | **Dengan load shifting** | Sumber dicolok terus · semua AUTO · aki **penuh** | biarkan 2 jam, jangan disentuh | CSV Blok B | energi terbuang turun **≥ 50 %**; tegangan terendah **≥ 12,0 volt**; penurunan SoC **dicatat** |
| 13.45–15.00 | **Blok C** | Sumber naik-turun | charger dicabut 10 menit → dicolok 15 menit, 3 kali · semua AUTO · aki penuh | catat jam tiap cabut dan colok | CSV + log kejadian | lihat bagian "Tujuan Blok C" |
| 15.00–15.10 | — | Simpan data | — | Unduh CSV + log kejadian; semua kanal AUTO | file CSV | file tersimpan |
| 15.10–16.30 | — | Olah data | — | isi Tabel Hasil (bagian 8) dengan rumus bagian 7 | laporan | — |

Kalau waktu tidak cukup: lewati Blok C, perpendek Blok A menjadi 30 menit (aki harus sudah penuh minimal 15 menit) dan
Blok B menjadi 1 jam.

### Tujuan Blok C (cabut-colok charger)

Mencabut dan mencolok charger menirukan **awan lewat** atau **sore hari**: sumber hilang lalu kembali. Blok B hanya
menguji sumber yang stabil.

| Yang diuji | Saat **dicabut** (10 menit) | Saat **dicolok** (15 menit) | Lulus bila |
|---|---|---|---|
| **Melindungi aki** | aki menanggung beban; bila tegangan < 12,7 volt selama 6 detik, kanal dilepas mulai prioritas terendah | — | tegangan terendah **≥ 12,0 volt**. Bila tegangan tetap ≥ 12,7 volt (aki masih kuat), **tidak melepas adalah benar** |
| **Kembali memanfaatkan surplus** | — | setelah **kunci 10 menit** (bila tadi ada pelepasan) + 60 detik waktu tunggu, kanal menyala lagi | kanal menyala lagi sebelum charger dicabut berikutnya |
| **Tidak bergetar** | tidak ada nyala-mati bolak-balik | tidak ada nyala-mati bolak-balik | tiap kanal **paling banyak 2 perubahan per siklus** |

Waktu colok dibuat **15 menit** karena ada kunci 10 menit ditambah 60 detik waktu tunggu. Dengan 10 menit, beban belum
sempat menyala lagi.

---

## 6. Lembar catatan lapangan

**T2 · Waktu respons tombol** (5 percobaan)

| No | Kanal | Klik → bunyi relai (detik) | Klik → dashboard berubah (detik) |
|---|---|---|---|
| 1–5 | | | |

**S1–S6 · Skenario**

| Kode | Jam mulai | Jam kejadian dan tegangan saat itu | Hasil sebenarnya | Waktu respons (detik) | Lulus? |
|---|---|---|---|---|---|
| S1 | | | | | |
| S2 | | | | | |
| S3 | | | | | |
| S4 | | | | | |
| S5 | | | | | |
| S6 | | | | | |

**T3 · Profil daya sistem dan daya charger** (baca dashboard atau CSV; daya aki negatif berarti aki mengeluarkan daya)

| Langkah | Charger | Kanal menyala (MANUAL) | Daya aki `aki_w` (watt) | Daya beban `ac_w` (watt) | Daya sistem = − daya aki (watt) |
|---|---|---|---|---|---|
| T3a-1 | dicabut | semua mati (inverter + PCB saja) | | | **daya dasar** = |
| T3a-2 | dicabut | pompa | | | |
| T3a-3 | dicabut | pompa + pemanas | | | |
| T3a-4 | dicabut | pompa + pemanas + lampu | | | |
| T3b | **dicolok** | pompa + pemanas + lampu | | | **daya charger** = daya sistem (T3a-4) + daya aki (T3b) = |

Contoh: T3a-4 daya aki −70 watt (daya sistem 70 watt); T3b daya aki −43 watt → daya charger = 70 − 43 = **27 watt**.

---

## 7. Rumus olah data (dari CSV; Δt = selisih `ts_ms` antar-baris ÷ 1000, dalam detik)

| Besaran | Rumus | Kolom CSV |
|---|---|---|
| Daya sistem saat itu | nilai tabel T3a sesuai kanal yang menyala | `ch1`, `ch2`, `ch3` |
| Daya terbuang (tiap baris) | max(0, daya charger − `aki_w` − daya sistem) | `aki_w` |
| **Laju terbuang pembanding** (Blok A) | rata-rata daya terbuang pada baris Blok A dengan `limit = 1` (aki sudah penuh) | `limit`, `aki_w` |
| **Energi terbuang tanpa otomatis** (dihitung) | laju terbuang Blok A × lama Blok B (jam) | — |
| **Energi terbuang dengan otomatis** (diukur) | Σ daya terbuang × Δt ÷ 3600 | `aki_w`, `ch1..3` |
| **Pengurangan energi terbuang** | (tanpa otomatis − dengan otomatis) ÷ tanpa otomatis × 100 % | — |
| Energi dialihkan ke beban (Blok B) | Σ `ac_w` × Δt ÷ 3600, hanya baris dengan kanal AUTO menyala | `ac_w`, `chX`, `chX_mode` |
| Energi yang ditutup aki (Blok B) | Σ max(0, −`aki_w`) × Δt ÷ 3600 | `aki_w` |
| Perubahan SoC | `soc_pct` akhir − `soc_pct` awal blok | `soc_pct` |
| Tegangan terendah | nilai terkecil `aki_v` | `aki_v` |
| Perubahan nyala-mati | jumlah perubahan `chX` 0↔1 per siklus Blok C | `ch1..3` |
| Waktu alat tersambung | 1 − (total jeda lebih dari 10 detik antar-baris) ÷ lama blok | `ts_ms` |

### Contoh perhitungan (angka contoh, ganti dengan hasil sebenarnya)

1. **T3**: daya charger 27 watt; daya dasar (semua mati) 10 watt; daya sistem saat pompa menyala 38 watt.
2. **Blok A** (aki penuh, beban mati): aki hanya menyerap ±4 watt → daya terbuang = 27 − 4 − 10 = **13 watt**.
   Energi terbuang **tanpa otomatis** selama 2 jam = 13 × 2 = **26 Wh**.
3. **Blok B**: pompa menyala dari surplus. Contoh satu baris: daya charger 27 watt, daya aki −11 watt, daya sistem 38 watt
   → 27 − (−11) − 38 = 0 → **tidak ada yang terbuang**. Jumlah seluruh Blok B misalnya **2 Wh** (saat pompa belum menyala).
4. **Pengurangan** = (26 − 2) ÷ 26 = **92 %** → lulus (target paling sedikit 50 %).
5. **Energi yang ditutup aki** ±11 watt × 2 jam ≈ **22 Wh** (SoC turun ±6–7 %). Ini terjadi karena pompa (±38 watt)
   lebih besar dari charger 2 ampere (±27 watt). Tulis sebagai **temuan**: dengan sumber kecil, firmware berbasis tegangan
   tetap menyalakan beban yang lebih besar dari surplus, dan aki menutup selisihnya. Dengan panel 50 Wp pada siang cerah
   (±40 watt), selisih ini mengecil.

---

## 8. Tabel hasil dan ukuran lulus

| Ukuran | Target lulus | Hasil | Lulus? |
|---|---|---|---|
| Waktu respons tombol manual | ≤ 2 detik | | |
| S1: kanal menyala sesuai prioritas dan syarat tegangan | pompa ≤ 64 detik; berikutnya hanya bila tegangan tetap ≥ 13,7 volt | | |
| S2: kanal prioritas terendah dilepas dulu | ≤ 8 detik setelah tegangan < 12,7 volt | | |
| S3: kunci 10 menit | tidak ada kanal menyala selama 10 menit | | |
| S4: mode MANUAL dihormati | pemanas tidak pernah menyala | | |
| S5: pengaman sensor | semua kanal AUTO mati ≤ 10 detik | | |
| S6: tahan internet putus | Online lagi ≤ 30 detik | | |
| Daya charger (T3) | tercatat | | — |
| Laju terbuang pembanding (Blok A, aki penuh) | tercatat | | — |
| **Pengurangan energi terbuang** (Blok B dibanding pembanding) | ≥ 50 % | | |
| Energi dialihkan ke beban (Blok B) | lebih dari 0 Wh | | |
| Energi yang ditutup aki dan perubahan SoC (Blok B) | dicatat dan dijelaskan | | — |
| Tegangan terendah (Blok B dan C) | ≥ 12,0 volt | | |
| Blok C: perubahan nyala-mati per kanal per siklus | paling banyak 2 | | |
| Blok C: kanal menyala lagi saat charger dicolok | ya, setiap siklus | | |
| Waktu alat tersambung seharian | ≥ 95 % | | |

## 9. Risiko dan antisipasi

| Risiko | Antisipasi |
|---|---|
| Tab dashboard tertutup atau dimuat ulang sehingga rekaman CSV hilang | **Unduh CSV di setiap akhir blok**; riwayat Firebase (tiap 60 detik) tetap ada bila langkah I-1 berhasil |
| Tidak ada kanal yang menyala di S1 atau Blok B | cek **Tegangan float di Pengaturan = tegangan charger (langkah I-7)**; tegangan aki harus ≥ float − 0,1 volt |
| Kartu Arus Aki ±0 ampere saat charger dicolok | charger tersambung di kutub aki; pindahkan ke BUS (langkah I-4) |
| Tegangan aki 0 volt di dashboard | fuse F5 lepas atau putus (SPEC 7.30) |
| Pemanas atau pompa keluar dari air | matikan kanal tersebut (MANUAL OFF), perbaiki posisi, catat jamnya |
| Hotspot mati di luar uji S6 | powerbank untuk HP; catat jamnya sebagai gangguan |
| Charger panas | sentuh sebentar setiap jam; cabut bila terlalu panas |

## 10. Kalimat hasil (diisi setelah uji)

> "Dari 6 skenario uji, __ lulus dengan waktu respons rata-rata __ detik. Dengan sumber charger __ watt, load shifting
> mengalihkan __ Wh ke beban dan mengurangi energi terbuang __ % dibanding tanpa load shifting (laju terbuang __ watt saat
> aki penuh tanpa beban). Aki menutup __ Wh karena beban lebih besar dari sumber, dengan tegangan terendah __ volt."
