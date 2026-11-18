import { ShieldAlert } from "lucide-react";

/** Batas SoC proteksi di firmware (BATAS_PROTEKSI_SOC / BATAS_PULIH_SOC / PROT_PULIH_DV, firmware/lsh_a02) */
const PROTEKSI_SOC = 50;
const PULIH_SOC = 55;
const PULIH_DV = 0.5;
const f = (x: number, d: number) => x.toFixed(d).replace(".", ",");

/**
 * Banner proteksi aki (SPEC 7.91). Firmware mengaktifkan proteksi bila tegangan ≤ protV ATAU SoC < 50 %, dan baru selesai
 * bila tegangan ≥ protV + 0,5 V DAN SoC ≥ 55 % selama 60 s. Dulu banner selalu menulis "tegangan ≤ ambang" walau
 * penyebabnya SoC (mis. 12,31 V ≤ 11,9 V). Kalimat MANUAL mengikuti status firmware: `ditahan` = ada kanal MANUAL yang
 * diminta ON tetapi relainya OFF (firmware Ivan menahan MANUAL; firmware repo 18 Nov hanya menghentikan kanal AUTO).
 */
export function ProtectionBanner({ v, protV, soc, ditahan }: { v: number; protV: number; soc?: number; ditahan?: boolean }) {
  const adaSoc = soc !== undefined && Number.isFinite(soc);
  const sebab =
    v <= protV
      ? `Tegangan aki ${f(v, 2)} V ≤ ambang proteksi ${f(protV, 1)} V.`
      : adaSoc && soc! < PROTEKSI_SOC
        ? `SoC aki ${f(soc!, 1)} % di bawah batas proteksi ${PROTEKSI_SOC} % (tegangan ${f(v, 2)} V).`
        : `Aki sempat di bawah batas proteksi (≤ ${f(protV, 1)} V atau SoC < ${PROTEKSI_SOC} %); sekarang ${f(v, 2)} V${adaSoc ? `, SoC ${f(soc!, 1)} %` : ""}, belum memenuhi syarat pulih.`;
  return (
    <div role="alert" className="pop flex items-center gap-4 rounded-2xl bg-danger px-5 py-4 text-white shadow-lg shadow-danger/30">
      <ShieldAlert className="h-9 w-9 shrink-0 animate-pulse" strokeWidth={1.9} />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-extrabold">
          {ditahan ? "Proteksi aki aktif – semua kanal dimatikan. Perintah manual sementara ditahan." : "Proteksi aki aktif – kanal otomatis dihentikan."}
        </p>
        <p className="text-sm text-white/85">
          {sebab} Kanal pulih otomatis setelah tegangan ≥ {f(protV + PULIH_DV, 1)} V dan SoC ≥ {PULIH_SOC} % selama 60 detik.
        </p>
      </div>
    </div>
  );
}
