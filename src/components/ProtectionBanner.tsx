import { ShieldAlert } from "lucide-react";
import type { Status } from "../services/dataService";

/** Batas proteksi bawaan firmware (BATAS_PROTEKSI_SOC / BATAS_PULIH_SOC / PROT_PULIH_DV), dipakai bila firmware tidak mengirim protInfo */
const PROTEKSI_SOC = 50;
const PULIH_SOC = 55;
const PULIH_DV = 0.3; // firmware 18 Nov malam: pulih di protV + 0,3 V (dulu 0,5)
const PUTUS_MANUAL_V = 11.5; // firmware 18 Nov malam: kanal MANUAL diputus bila V <= 11,5 V selama 20 s
const f = (x: number, d: number) => x.toFixed(d).replace(".", ",");

/**
 * Banner proteksi aki (SPEC 7.91, 7.95). Firmware mengaktifkan proteksi bila tegangan ≤ protV ATAU SoC < 50 %, dan baru
 * selesai bila tegangan ≥ protV + 0,3 V DAN SoC ≥ 55 % selama 60 s. Firmware 18 Nov malam mengirim penyebab dan syarat
 * pulih (`protInfo`); bila ada, angka itu yang ditampilkan. Proteksi hanya menghentikan kanal AUTO; kanal MANUAL tetap
 * jalan sampai batas putus keras 11,5 V. `ditahan` = ada kanal MANUAL diminta ON tetapi relainya OFF (firmware lama).
 */
export function ProtectionBanner({ v, protV: protVSetelan, soc: socTele, ditahan, info }: { v: number; protV: number; soc?: number; ditahan?: boolean; info?: Status["protInfo"] }) {
  const protV = info?.protV ?? protVSetelan;
  const soc = info?.soc ?? socTele;
  const pulihV = info?.pulihV ?? protV + PULIH_DV;
  const pulihSoc = info?.pulihSoc ?? PULIH_SOC;
  const adaSoc = soc !== undefined && Number.isFinite(soc);
  const sebabV = info ? info.sebab === "V" : v <= protV;
  const sebabSoc = info ? info.sebab === "SOC" : adaSoc && soc! < PROTEKSI_SOC;
  const sebab = sebabV
    ? `Tegangan aki ${f(v, 2)} V ≤ ambang proteksi ${f(protV, 1)} V.`
    : sebabSoc
      ? `SoC aki${adaSoc ? ` ${f(soc!, 1)} %` : ""} di bawah batas proteksi ${PROTEKSI_SOC} % (tegangan ${f(v, 2)} V).`
      : `Aki sempat di bawah batas proteksi (≤ ${f(protV, 1)} V atau SoC < ${PROTEKSI_SOC} %); sekarang ${f(v, 2)} V${adaSoc ? `, SoC ${f(soc!, 1)} %` : ""}, belum memenuhi syarat pulih.`;
  return (
    <div role="alert" className="pop flex items-center gap-4 rounded-2xl bg-danger px-5 py-4 text-white shadow-lg shadow-danger/30">
      <ShieldAlert className="h-9 w-9 shrink-0 animate-pulse" strokeWidth={1.9} />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-extrabold">
          {ditahan ? "Proteksi aki aktif – semua kanal dimatikan. Perintah manual sementara ditahan." : "Proteksi aki aktif – kanal otomatis dihentikan."}
        </p>
        <p className="text-sm text-white/85">
          {sebab} Kanal otomatis pulih setelah tegangan ≥ {f(pulihV, 1)} V dan SoC ≥ {f(pulihSoc, 0)} % selama 60 detik.
          {!ditahan && ` Kanal manual tetap menyala, tetapi diputus otomatis bila tegangan ≤ ${f(PUTUS_MANUAL_V, 1)} V selama 20 detik.`}
        </p>
      </div>
    </div>
  );
}
