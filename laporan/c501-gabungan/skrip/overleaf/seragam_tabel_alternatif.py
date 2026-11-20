r"""Penyeragaman Tabel 3.1, 3.2, 3.7, 3.8, 3.9 dan judul S1-S6 di Bab 3 (permintaan Aisya 20 Nov 2026).
- Nama alternatif sama di semua tabel: S1 Tambah baterai, S2 Kurangi modul surya, S3 Ekspor ke jaringan,
  S4 Timer statis, S5 Pengalihan beban IoT, S6 Diverter PV komersial.
- Kriteria Tabel 3.9 = empat parameter Tabel 3.7 (nama sama) + kelayakan pengerjaan.
- Konversi kata -> angka dinyatakan: Baik = 4-5, Sedang = 3, Buruk = 1-2.
- Penilaian sosial S1 dan S6 diselaraskan (Sedang = 3), skor terbobot S1 2,85 dan S6 2,75.
- "aki" -> "baterai" di tabel alternatif.
Dijalankan pada beberapa berkas BAB_03 (versi bersih dan merah) yang isinya sama untuk bagian ini.
"""
import sys

G = [
    # ---- Tabel 3.1 cara kerja
    ("S5 Pengalihan beban IoT (JDSS EMS) & ESP32 membaca", "S5 Pengalihan beban IoT & ESP32 membaca"),
    # ---- Tabel 3.2 perbandingan ekonomi
    ("S1 Tambah baterai 4,8 kWh & Rp12.000.000", "S1 Tambah baterai & Rp12.000.000"),
    ("S2 Kurangi 3 modul PV & $-$Rp1.050.000", "S2 Kurangi modul surya & $-$Rp1.050.000"),
    ("S5 Load shifting IoT (JDSS EMS) & Rp1.001.910", "S5 Pengalihan beban IoT & Rp1.001.910"),
    ("S6 Diverter komersial & Rp7.500.000", "S6 Diverter PV komersial & Rp7.500.000"),
    # ---- judul turunan perhitungan
    (r"\subjudul{S1 -- Ekspansi kapasitas baterai}", r"\subjudul{S1 -- Tambah baterai}"),
    (r"\subjudul{S2 -- Pengurangan jumlah modul surya}", r"\subjudul{S2 -- Kurangi modul surya}"),
    (r"\subjudul{S3 -- Ekspor kelebihan energi ke jaringan}", r"\subjudul{S3 -- Ekspor ke jaringan}"),
    (r"\subjudul{S4 -- Timer statis atau mekanik}", r"\subjudul{S4 -- Timer statis}"),
    (r"\subjudul{S5 -- Pengalihan beban otomatis berbasis IoT (JDSS EMS)}", r"\subjudul{S5 -- Pengalihan beban IoT (JDSS EMS)}"),
    # ---- Tabel 3.7 kualitatif
    (r"Tabel~\ref{tab:a-1-2} menilai keenam alternatif pada empat parameter ukur yang sama dengan C-251. Kolom ekonomi diperbarui; kolom efektivitas teknis kini memakai hasil simulasi \textit{replay} alih-alih estimasi kapasitas serap.",
     r"Langkah pertama menilai keenam alternatif secara kualitatif pada empat parameter ukur yang sama dengan C-251, yaitu efektivitas teknis, ekonomi, sosial dan kepraktisan, serta keselamatan (Tabel~\ref{tab:a-1-2}). Setiap sel diberi penilaian Baik, Sedang, atau Buruk beserta alasannya. Dibanding C-251, kolom ekonomi memakai hasil Subbab~\ref{sec:1.5} dan kolom efektivitas teknis memakai hasil simulasi \textit{replay}. Keempat parameter ini dipakai lagi dengan nama yang sama sebagai kriteria penilaian berbobot pada Subbab~\ref{sec:3.00.3}."),
    (r"\textbf{Sosial / kepraktisan}", r"\textbf{Sosial dan kepraktisan}"),
    (r"\textbf{Sosial / kepraktisan}", r"\textbf{Sosial dan kepraktisan}"),
    (r"S1 Baterai & Baik: dapat menyimpan seluruh kurtailmen & Buruk/mahal: modal tidak kembali dalam umur pakai & Baik: tanpa perubahan perilaku & Baik: tanpa sirkuit AC baru \\ \hline",
     r"S1 Tambah baterai & Baik: dapat menyimpan seluruh kurtailmen & Buruk: modal tidak kembali dalam umur pakai (230 dari 120 bulan) & Sedang: tanpa perubahan perilaku, tetapi surplus tidak dapat diarahkan ke beban produktif & Baik: tanpa sirkuit AC baru \\ \hline"),
    (r"S2 Kurangi PV & Sedang: puncak turun, produksi ikut turun & Buruk: kerugian jauh lebih besar daripada masalah & Sedang & Baik \\ \hline",
     r"S2 Kurangi modul surya & Sedang: puncak turun, produksi ikut turun & Buruk: kerugian jauh lebih besar daripada masalah & Sedang: tanpa perubahan perilaku & Baik: tanpa sirkuit baru \\ \hline"),
    (r"S3 Ekspor & Baik bila legal & Buruk: tidak diperhitungkan dalam tagihan & Baik & Sedang: perlu izin dan proteksi \textit{anti-islanding} \\ \hline",
     r"S3 Ekspor ke jaringan & Baik bila legal & Buruk: tidak diperhitungkan dalam tagihan & Baik: tanpa perubahan perilaku & Sedang: perlu izin dan proteksi \textit{anti-islanding} \\ \hline"),
    (r"S4 Timer & Buruk: buta cuaca dan kondisi aki & Buruk: biaya penggantian dan pemburukan aki lebih besar daripada manfaat & Buruk: perlu setel ulang manual & Sedang: tanpa proteksi \\ \hline",
     r"S4 Timer statis & Buruk: buta cuaca dan kondisi baterai & Buruk: biaya penggantian energi dan keausan baterai lebih besar daripada manfaat & Buruk: perlu setel ulang manual & Sedang: tanpa proteksi baterai \\ \hline"),
    (r"S5 IoT & Baik: hampir seluruh surplus terserap (simulasi) &", r"S5 Pengalihan beban IoT & Baik: hampir seluruh surplus terserap (simulasi) &"),
    (r"& Baik: ada kendali manual dan pemantauan &", r"& Baik: beban jamak berprioritas, kendali manual, dan pemantauan &"),
    (r"S6 Diverter & Sedang: satu beban saja & Buruk/mahal & Baik: \textit{plug and play} & Baik: bersertifikat \\ \hline",
     r"S6 Diverter PV komersial & Sedang: satu beban resistif saja & Buruk: modal kembali setelah umur pakai habis (148 dari 120 bulan) & Sedang: \textit{plug and play}, tetapi hanya satu beban dan tertutup & Baik: bersertifikat \\ \hline"),
    ("\\textbf{Kesimpulan} &  &  &  & \\textbf{S5 paling dipilih} \\\\ \\hline\n", ""),
    (r"S5 tetap menjadi alternatif terbaik secara teknis dan merupakan satu-satunya yang dapat dikembangkan untuk beban jamak serta dipantau dari jarak jauh. Namun keunggulannya tidak lagi bersandar pada penghematan tagihan; alasannya dirinci pada Subbab 3.2.4.",
     r"Penilaian kualitatif ini menjadi dasar dua langkah berikutnya. Kolom ekonomi dan keselamatan dipertajam menjadi syarat wajib pada Subbab~\ref{sec:3.00.2}, sedangkan keempat parameter dikonversi menjadi skor angka pada Subbab~\ref{sec:3.00.3}."),
    # ---- Tabel 3.9 berbobot
    (r"\textbf{Kriteria (bobot)} & \textbf{S1 Baterai} & \textbf{S5 IoT} & \textbf{S6 Diverter} \\ \hline", r"\textbf{Kriteria (bobot)} & \textbf{S1 Tambah baterai} & \textbf{S5 Pengalihan beban IoT} & \textbf{S6 Diverter PV komersial} \\ \hline"),
    (r"\textbf{Kriteria (bobot)} & \textbf{S1 Baterai} & \textbf{S5 IoT} & \textbf{S6 Diverter} \\ \hline", r"\textbf{Kriteria (bobot)} & \textbf{S1 Tambah baterai} & \textbf{S5 Pengalihan beban IoT} & \textbf{S6 Diverter PV komersial} \\ \hline"),
    (r"Kelayakan ekonomi: \textit{payback} terhadap umur pakai (0,30) & 1 & 5 & 2", r"Ekonomi: \textit{payback} terhadap umur pakai (0,30) & 1 & 5 & 2"),
    (r"Efektivitas penyerapan surplus menjadi kerja berguna (0,20) & 5 & 4 & 3", r"Efektivitas teknis: surplus terserap menjadi kerja berguna (0,20) & 5 & 4 & 3"),
    (r"Perlindungan baterai dan keselamatan (0,20) & 4 & 5 & 4", r"Keselamatan: perlindungan baterai dan instalasi (0,20) & 4 & 5 & 4"),
    (r"Fleksibilitas beban dan kendali oleh penghuni (0,15) & 2 & 5 & 2", r"Sosial dan kepraktisan: beban jamak dan kendali penghuni (0,15) & 3 & 5 & 3"),
    (r"Dapat diwujudkan dalam plafon biaya dan waktu Capstone (0,15) & 2 & 5 & 2", r"Kelayakan pengerjaan: plafon biaya dan waktu Capstone (0,15) & 2 & 5 & 2"),
    (r"\textbf{Skor terbobot} & \textbf{2,70} & \textbf{4,80} & \textbf{2,60}", r"\textbf{Skor terbobot} & \textbf{2,85} & \textbf{4,80} & \textbf{2,75}"),
    (r"Empat kriteria lainnya dinilai dari hasil penguraian pada Tabel~\ref{tab:a-3-alt1} dan dari plafon biaya purwarupa Rp3.000.000.",
     r"Tiga kriteria berikutnya, yaitu efektivitas teknis, keselamatan, serta sosial dan kepraktisan, diturunkan dari penilaian kualitatif pada Tabel~\ref{tab:a-1-2} dengan aturan Baik = 4--5, Sedang = 3, dan Buruk = 1--2; angka dalam satu rentang dibedakan oleh alasan yang tertulis pada tabel tersebut. Kriteria kelima, kelayakan pengerjaan, ditambahkan pada tahap ini karena purwarupa harus dapat dibangun dalam plafon Rp3.000.000 dan rentang waktu Capstone."),
]

for p in sys.argv[1:]:
    s = open(p, encoding="utf-8").read()
    for a, b in G:
        n = s.count(a)
        assert n >= 1, (p, a[:80])
        s = s.replace(a, b, 1)
    assert "S5 IoT" not in s and "S1 Baterai" not in s and "Buruk/mahal" not in s, p
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("ok", p)
