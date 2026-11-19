r"""Revisi teks anggota lain di laporan gabungan (19 Nov 2026): basis laporan hanya data Juli 2026.
Setiap pasangan (lama, baru) diterapkan ke teks LaTeX bab gabungan setelah konversi; skrip gagal bila teks lama tidak ditemukan,
supaya perubahan draf anggota yang menggeser teks langsung ketahuan."""

REVISI_BAB = {
    1: [
        # Ivan 1.1.1
        (r"Data DESS-monitor rumah ini tersedia untuk rentang Agustus 2025--Agustus 2026 \cite{i-2}. Surplus siang",
         r"Data diperoleh dari ekspor DESS-monitor rumah ini \cite{i-2}. Surplus siang"),
        (r"Metode dan rinciannya dijelaskan pada Subbab~??.", r"Metode dan rinciannya dijelaskan pada Subbab~1.1.2."),
        # Ivan 1.1.3
        (r"Hari seperti 1 Juli 2026 tidak mewakili satu tahun. Sepanjang data, baterai mulai penuh antara pukul 12.41 dan 16.43 dengan median pukul 14.43 \cite{i-2}. Jendela surplus karena itu sempit, $\pm$2 jam pada sore hari ketika produksi PV sudah menurun. Juli 2026 sendiri menyumbang 12 hari penuh.",
         r"Hari seperti 1 Juli 2026 tidak terjadi setiap hari: pada Juli 2026 baterai mencapai penuh pada 13 dari 31 hari, dan pada hari-hari itu baterai baru penuh setelah tengah hari \cite{i-2}. Jendela surplus karena itu sempit, $\pm$2 jam pada sore hari ketika produksi PV sudah menurun."),
        (r"koreksinya dibahas pada Subbab~??.", r"koreksinya dibahas pada Subbab~1.1.2."),
        (r"Data satu tahun menunjukkan tafsiran itu keliru.", r"Data logger menunjukkan tafsiran itu keliru."),
        # Heikmal 1.5.6
        (r"kuantifikasi masalah turun dari 936 menjadi paling banyak $\pm$180 kWh/tahun setelah data setahun penuh diolah.",
         r"kuantifikasi masalah turun dari 936 menjadi $\pm$434 kWh/tahun (proyeksi data Juli 2026 $\times$ 12) setelah data logger satu bulan penuh diolah."),
    ],
}

REF_TEKS_JULI = {
    "i-2": r"Kelompok Capstone A-02, ``Analisis data DESS-monitor rumah studi kasus Juli 2026 dan simulasi \textit{replay} logika firmware,'' laporan dan skrip internal (bukti-analisis), Yogyakarta, Okt.--Nov. 2026.",
}

from revisi_heikmal import BAB4, BAB6, LAMPIRAN, INTISARI, RINGKASAN, BAB1_TAMBAH  # noqa: E402
REVISI_BAB[1] += BAB1_TAMBAH
REVISI_BAB[4] = BAB4
REVISI_BAB[6] = BAB6
REVISI_LAIN = {"lampiran": LAMPIRAN, "intisari": INTISARI, "ringkasan": RINGKASAN}
