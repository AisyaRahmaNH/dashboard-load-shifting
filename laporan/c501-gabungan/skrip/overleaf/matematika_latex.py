r"""Penulisan matematis LaTeX yang benar untuk Bab 1-7 (versi tim Overleaf).
Masalah: konversi dari draf Word menulis setiap persamaan sebagai teks biasa di dalam
\parbox{0.86\linewidth}{\centering ...} dengan \textsubscript, $\times$, $\div$; variabel di kalimat juga ditulis
sebagai teks (I\textsubscript{B}, P\_cerah). Skrip ini:
1. mengganti isi 42 persamaan bernomor dengan math mode (\frac, \sum, \int, cases, \mathrm, desimal {,});
2. mengubah variabel di kalimat menjadi math inline ($I_\mathrm{B}$, $P_\mathrm{cerah}$, $\bar{P}_d(h)$, $10^5$).
Satuan dan rumus kimia (mm\textsuperscript{2}, CO\textsubscript{2}, LiFePO\textsubscript{4}) dan nama konstanta kode
(RELAY\_PINS, ac\_w) sengaja tidak diubah.
"""
import re
import sys

T = sys.argv[1]  # .../thesis

EQ = {
    # ------------------------------------------------------------------ Bab 1
    "eq:z-1-1": r"k_d = \frac{\sum_{h=7}^{12} \bar{P}_d(h)}{\sum_{h=7}^{12} P_\mathrm{ref}(h)}",
    "eq:z-1-2": r"P_{\mathrm{potensi},d}(h) = k_d \, P_\mathrm{ref}(h)",
    "eq:z-1-3": r"E_{\mathrm{buang},d} = \sum_{h} \frac{n_\mathrm{penuh}}{n} \max\!\left[0,\; P_{\mathrm{potensi},d}(h) - \bar{P}_{\mathrm{penuh},d}(h)\right] \times 1\ \text{jam}",
    "eq:a-1-1": r"\begin{gathered} E_\mathrm{kurtail,Juli} = 36{,}2\ \text{kWh/bulan} \\ E_\mathrm{kurtail} \times \text{tarif} = 36{,}19 \times 1.444{,}70 = \text{Rp}52.283/\text{bulan} \end{gathered}",
    "eq:a-1-2": r"\text{Penghematan} \le 36{,}19 \times 1.444{,}70 = \text{Rp}52.283/\text{bulan}",
    "eq:a-1-3": r"\text{Payback} \ge \frac{12.000.000}{52.283} = 230\ \text{bulan} \quad (\pm 19{,}1\ \text{tahun})",
    "eq:a-1-4": r"\text{Produksi hilang} = 659{,}3 \times \frac{3}{9} = 219{,}8\ \text{kWh/bulan}",
    "eq:a-1-5": r"\frac{219{,}8 - 36{,}2}{36{,}2} = 5{,}1\ \text{kali nilai masalah}",
    "eq:a-1-6": r"c_\mathrm{siklus} = \frac{12.000.000}{6.000 \times 4{,}8} = \text{Rp}416{,}67\ \text{per kWh \textit{throughput}}",
    "eq:a-1-7": r"E_\mathrm{parasit} = \frac{2{,}5\ \text{W} \times 24 \times 31}{1.000} = 1{,}86\ \text{kWh/bulan} \;\rightarrow\; \text{Rp}2.687/\text{bulan}",
    "eq:a-1-8": r"34{,}81 \times 1.444{,}70 - 2.687 = \text{Rp}47.609/\text{bulan}",
    "eq:a-1-9": r"\text{Payback} = \frac{1.001.910}{47.609} = 21{,}0\ \text{bulan} \quad (\pm 1{,}8\ \text{tahun})",
    "eq:a-1-10": r"E_\mathrm{pulih,hari} = \min\!\Big(E_\mathrm{kurtail};\ \sum_i p_i E_i\Big) = \min(\pm 2{,}8;\ 6{,}93) = \pm 2{,}8\ \text{kWh pada hari kurtailmen}",
    "eq:a-1-11": r"\begin{gathered} \mathrm{SCR}_\mathrm{sebelum} = \frac{659{,}3}{659{,}3 + 36{,}2} = 94{,}8\,\% \\ \mathrm{SCR}_\mathrm{sesudah} = \frac{659{,}3 + 0{,}962 \times 36{,}2}{695{,}5} = 99{,}8\,\% \end{gathered}",
    "eq:a-1-12": r"T = \frac{C_0}{A} = \frac{1.001.910}{47.609} = 21{,}0\ \text{bulan}",
    # ------------------------------------------------------------------ Bab 2
    "eq:i-2-1": r"I = I_\mathrm{ph} - I_0 \left[\exp\!\left(\frac{V + I R_\mathrm{s}}{n V_\mathrm{T}}\right) - 1\right] - \frac{V + I R_\mathrm{s}}{R_\mathrm{sh}}",
    "eq:i-2-2": r"P_\mathrm{PWM} \approx V_\mathrm{aki} \, I_\mathrm{panel}(V_\mathrm{aki})",
    "eq:i-2-3": r"Q_{k+1} = \begin{cases} Q_k + \eta_\mathrm{c} \, I \, \Delta t, & I > 0 \\ Q_k - I_\mathrm{ef} \, \Delta t, & I < 0 \end{cases} \qquad \mathrm{SoC} = \frac{Q}{C_\mathrm{n}} \times 100\,\%",
    "eq:i-2-4": r"I_\mathrm{ef} = I_{20} \left(\frac{|I|}{I_{20}}\right)^{k}, \qquad k = 1{,}15",
    "eq:i-2-5": r"c_\mathrm{siklus} = \frac{H_\mathrm{baterai}}{N_\mathrm{siklus} \times E_\mathrm{pakai}}",
    "eq:i-2-6": r"E_\mathrm{kurtail} = \int_{t \in T_\mathrm{penuh}} \big(P_\mathrm{potensi}(t) - P_\mathrm{PV}(t)\big)\, dt",
    "eq:z-2-1": r"u(t) = \begin{cases} 1, & x(t) \ge \alpha_\mathrm{on} \\ 0, & x(t) \le \alpha_\mathrm{off} \\ u(t^-), & \alpha_\mathrm{off} < x(t) < \alpha_\mathrm{on} \end{cases}",
    "eq:z-2-2": r"t_\mathrm{konf} = N \times \Delta t",
    "eq:z-2-3": r"n_\mathrm{siklus} \le \frac{T_\mathrm{surplus}}{t_\mathrm{kunci} + t_\mathrm{tunggu}}, \qquad N_\mathrm{operasi/hari} = 2 \times n_\mathrm{siklus}",
    "eq:z-2-4": r"y_k = \alpha \, x_k + (1 - \alpha) \, y_{k-1}, \qquad \tau = -\frac{\Delta t}{\ln(1 - \alpha)}",
    # ------------------------------------------------------------------ Bab 3
    "eq:h-3-1": r"E_\mathrm{jeda} \le 37\ \text{W} \times \frac{4}{60}\ \text{h} \approx 2{,}5\ \text{Wh per kejadian}",
    "eq:h-3-2": r"E_\mathrm{pinjam,maks} = (100\,\% - 98\,\%) \times C_\mathrm{aki}",
    "eq:z-3-1": r"(0{,}30 \times 5) + (0{,}25 \times 5) + (0{,}15 \times 5) + (0{,}15 \times 4) + (0{,}15 \times 5) = 4{,}85",
    # ------------------------------------------------------------------ Bab 4
    "eq:h-4-1": r"P_\mathrm{D} = (V_\mathrm{in} - V_\mathrm{out}) \times I = (14{,}4 - 5{,}0)\ \text{V} \times 0{,}45\ \text{A} \approx 4{,}2\ \text{W}",
    "eq:h-4-2": r"T_\mathrm{J} = T_\mathrm{A} + P_\mathrm{D} \left(\theta_\mathrm{JC} + \theta_\mathrm{CS} + \theta_\mathrm{SA}\right)",
    "eq:h-4-3": r"\theta_\mathrm{SA} \le \frac{125 - 40}{4{,}2} - 5{,}5 \approx 14{,}7\ {}^{\circ}\text{C/W}",
    "eq:h-4-4": r"P_\mathrm{aki} = V_\mathrm{aki} \times \left(I_\mathrm{5V} + I_\mathrm{3V3} + I_\mathrm{Q}\right)",
    "eq:h-4-5": r"I = 0{,}048 \, \Delta T^{0{,}44} \, A^{0{,}725}, \qquad A \text{ dalam mil}^2",
    "eq:i-4-1": r"I_\mathrm{B} \le I_\mathrm{n} \le I_\mathrm{Z}, \qquad I_2 \le 1{,}45 \, I_\mathrm{Z}",
    "eq:z-4-1": r"\mathrm{CAL} = \frac{0{,}00512}{\text{Current\_LSB} \times R_\mathrm{shunt}}",
    "eq:z-4-2": r"Q_k = Q_{k-1} + \eta \, I \, \Delta t, \qquad \text{untuk } I \ge 0{,}05\ \text{A (mengisi)}",
    "eq:z-4-3": r"Q_k = Q_{k-1} - I_\mathrm{eff} \, \Delta t, \qquad \text{untuk } I \le -0{,}05\ \text{A (membuang)}",
    "eq:z-4-4": r"I_\mathrm{eff} = \begin{cases} I_{20} \left(\dfrac{|I|}{I_{20}}\right)^{k}, & |I| > I_{20} \\ |I|, & |I| \le I_{20} \end{cases}",
    "eq:z-4-5": r"E_\mathrm{trafik} \approx 1.296.000 \times B \times (1 + n)",
    "eq:a-4-1": r"k(t) = \frac{P_\mathrm{PV}(t)}{P_\mathrm{cerah}(s)}, \qquad P_\mathrm{potensi}(t) = P_\mathrm{cerah}(s) \times k_\mathrm{isi}(t)",
    # ------------------------------------------------------------------ Bab 6
    "eq:h-6-1": r"\begin{gathered} E_\mathrm{impas} = \frac{10.437}{8.748} \approx 1{,}2\ \text{kWh/bulan} \\ (\text{atau } 3{,}5\text{--}4{,}2\ \text{kWh/bulan pada Rp}2.500\text{--}3.000/\text{kWh}) \end{gathered}",
    "eq:h-6-2": r"m_{\mathrm{CO}_2} = \left(E_\mathrm{terserap} - E_\mathrm{modul} - E_\mathrm{impor,tambahan}\right) \times \mathrm{FE}_\mathrm{grid}",
}

# variabel di kalimat: indeks huruf tunggal tetap miring, label kata tegak
MIRING = {"k", "d", "h", "i", "m", "t", "k+1", "k$-$1", "k-1"}


def sub(isi):
    isi = isi.replace("$-$", "-")
    if re.fullmatch(r"[0-9]+", isi) or isi in MIRING:
        return isi if len(isi) == 1 else "{" + isi + "}"
    return r"\mathrm{" + isi + "}"


def inline(teks):
    # 1. A $\div$ (1+r_b)^m dan 1,06^(1/12) di Bab 1.5.5
    teks = teks.replace(r"r\textsubscript{b} = 1,06\textasciicircum{}(1/12) $-$ 1 = 0,487 \%", r"$r_\mathrm{b} = 1{,}06^{1/12} - 1 = 0{,}487\,\%$")
    teks = teks.replace(r"nilai kini A $\div$ (1+r\textsubscript{b})\textasciicircum{}m", r"nilai kini $A/(1+r_\mathrm{b})^{m}$")
    # 2. \={P}\textsubscript{x}
    teks = re.sub(r"\\=\{P\}\\textsubscript\{([^}]*)\}", lambda m: r"$\bar{P}_" + sub(m.group(1)) + "$", teks)
    # 3. simbol Yunani + subskrip: $\theta$\textsubscript{JC}
    teks = re.sub(r"\$(\\[A-Za-z]+)\$\\textsubscript\{([^}]*)\}", lambda m: "$" + m.group(1) + "_" + sub(m.group(2)) + "$", teks)
    # 4. NPV_96, FE_grid, SCR_x (singkatan dua-tiga huruf yang memang besaran)
    teks = re.sub(r"(?<![A-Za-z\\])(NPV|FE|SCR|SoC)\\textsubscript\{([^}]*)\}", lambda m: r"$\mathrm{" + m.group(1) + "}_" + sub(m.group(2)) + "$", teks)
    # 5. huruf tunggal + subskrip (+ superskrip): I\textsubscript{B}, m\textsubscript{CO2}
    def satu(m):
        s = m.group(2)
        hasil = "$" + m.group(1) + "_" + (r"{\mathrm{CO}_2}" if s == "CO2" else sub(s))
        if m.group(3):
            hasil += "^{" + m.group(3) + "}"
        return hasil + "$"
    teks = re.sub(r"(?<![A-Za-z\\{])([A-Za-z])\\textsubscript\{([^}]*)\}(?:\\textsuperscript\{([^}]*)\})?", satu, teks)
    # 6. superskrip besaran: I^2, 10^5 (bukan satuan mm^2, m^2, mil^2)
    teks = re.sub(r"(?<![A-Za-z])I\\textsuperscript\{2\}", r"$I^2$", teks)
    teks = re.sub(r"(?<![0-9.,])10\\textsuperscript\{([0-9]+)\}", r"$10^{\1}$", teks)
    # 7. nama variabel bergaris bawah di kalimat (bukan konstanta kode berhuruf besar semua)
    for nama, ganti in (("P\\_cerah", r"$P_\mathrm{cerah}$"), ("P\\_PV", r"$P_\mathrm{PV}$"), ("k\\_hari", r"$k_\mathrm{hari}$"),
                        ("k\\_isi", r"$k_\mathrm{isi}$"), ("E\\_terbuang", r"$E_\mathrm{terbuang}$"), ("E\\_s", r"$E_\mathrm{s}$"),
                        ("E\\_kurtail", r"$E_\mathrm{kurtail}$"), ("E\\_buang", r"$E_\mathrm{buang}$"), ("C\\_0", r"$C_0$")):
        teks = re.sub(r"(?<![A-Za-z\\])" + re.escape(nama) + r"(?![A-Za-z_\\])", lambda m, g=ganti: g, teks)
    # 8. gabungkan $a$ $\leq$ $b$ yang berdempetan tidak perlu; rapikan "$x$$y$"
    teks = teks.replace("$$", "")
    return teks


berkas = ["BAB_01", "BAB_02", "BAB_03", "BAB_04", "BAB_05", "BAB_06", "BAB_07", "LAMPIRAN"]
sisa = 0
for b in berkas:
    p = f"{T}/Isi_Laporan/{b}.tex"
    s = open(p, encoding="utf-8").read()
    # persamaan bernomor
    def ganti_eq(m):
        lab = m.group(1)
        assert lab in EQ, lab
        return "\\begin{equation}\\label{" + lab + "}\n" + EQ.pop(lab) + "\n\\end{equation}"
    s = re.sub(r"\\begin\{equation\}\\label\{([^}]*)\}\n\\parbox\{0\.86\\linewidth\}\{\\centering .*?\}\n\\end\{equation\}", ganti_eq, s, flags=re.S)
    assert "parbox{0.86" not in s, b
    # variabel di kalimat (di luar persamaan)
    bagian = re.split(r"(\\begin\{equation\}.*?\\end\{equation\})", s, flags=re.S)
    s = "".join(x if x.startswith("\\begin{equation}") else inline(x) for x in bagian)
    sisa += len(re.findall(r"(?<![A-Za-z\\{])[A-Za-z]\\textsubscript", s))
    open(p, "w", encoding="utf-8", newline="\n").write(s)
assert not EQ, list(EQ)
print("ok; sisa subskrip huruf tunggal:", sisa)
