import { BatteryMedium, Plug } from "lucide-react";
import type { ReactNode } from "react";
import { fmt, teganganValid, type Telemetry } from "../services/dataService";
import { Card, CardTitle, Skeleton, cx } from "./ui";

/**
 * Dua meter, dua fungsi (SPEC 3): sisi DC aki dibaca ESP32 lewat INA226 (layar PZEM-015 di pintu box memakai shunt
 * yang sama, hanya pembanding di alat); sisi AC beban dibaca ESP32 lewat PZEM-004T + CT (`ac_*`, SPEC 5.1).
 */
export function PengukuranListrik({ t, offline, loading }: { t: Telemetry; offline: boolean; loading: boolean }) {
  const adaAc = t.ac_w !== undefined && t.ac_v !== undefined;
  const pf = t.ac_pf ?? 0;
  const acA = adaAc && t.ac_v! > 0 && pf > 0 ? t.ac_w! / (t.ac_v! * pf) : 0;
  const ac = (n: number | undefined, d: number) => (adaAc && n !== undefined ? fmt(n, d) : "—");
  const vOk = teganganValid(t); // SPEC 7.30

  return (
    <Card offline={offline}>
      <CardTitle right={<span className="text-xs text-slate-500">diperbarui tiap 2 detik</span>}>Pengukuran Listrik</CardTitle>
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel
            icon={<BatteryMedium className="h-5 w-5" />}
            judul="Sisi DC · Aki 12 V"
            sumber="INA226 + shunt 50 A/75 mV"
            warna="ok"
            nilai={[
              ["Tegangan", vOk ? fmt(t.v, 2) : "—", "V"],
              ["Arus", `${t.i >= 0 ? "+" : "−"}${fmt(Math.abs(t.i), 2)}`, "A"],
              ["Daya", vOk ? `${t.p >= 0 ? "+" : "−"}${fmt(Math.abs(t.p), 1)}` : "—", "W"],
            ]}
            catatan={
              vOk
                ? "+ = aki mengisi, − = aki terkuras. Layar PZEM-015 di pintu box membaca shunt yang sama sebagai pembanding langsung di alat (tidak dikirim ke dashboard)."
                : `Tegangan INA226 terbaca ${fmt(t.v, 2)} V: pin VBS tidak mendapat tegangan (cek fuse F5 dan kabel W12b F5 → VBS). Arus tetap terbaca. Bandingkan dengan layar PZEM-015.`
            }
          />
          <Panel
            icon={<Plug className="h-5 w-5" />}
            judul="Sisi AC · Beban 220 V"
            sumber="PZEM-004T + CT"
            warna="brand"
            nilai={[
              ["Tegangan", ac(t.ac_v, 0), "V"],
              ["Arus", adaAc ? fmt(acA, 2) : "—", "A"],
              ["Daya", ac(t.ac_w, 1), "W"],
              ["Energi", ac(t.ac_kwh, 3), "kWh"],
              ["Faktor daya", ac(t.ac_pf, 2), ""],
            ]}
            catatan={
              adaAc
                ? "Total ketiga beban (CT di kabel L sebelum relai). Arus = daya ÷ (tegangan × faktor daya). Energi dihitung PZEM-004T sejak alat dinyalakan."
                : "Belum ada data PZEM-004T: inverter mati (PZEM-004T mendapat daya dari sisi AC) atau firmware belum mengirim kolom ac_*."
            }
          />
        </div>
      )}
    </Card>
  );
}

function Panel({
  icon,
  judul,
  sumber,
  warna,
  nilai,
  catatan,
}: {
  icon: ReactNode;
  judul: string;
  sumber: string;
  warna: "ok" | "brand";
  nilai: [string, string, string][];
  catatan: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cx("flex items-center gap-2 font-bold", warna === "ok" ? "text-[#15803d]" : "text-brand")}>
          {icon}
          {judul}
        </p>
        <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", warna === "ok" ? "bg-ok/12 text-[#15803d]" : "bg-brand/10 text-brand")}>{sumber}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {nilai.map(([label, angka, satuan]) => (
          <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="text-xl font-extrabold tabular-nums">
              {angka}
              {satuan && <span className="ml-1 text-sm font-bold text-slate-400">{satuan}</span>}
            </p>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">{catatan}</p>
    </div>
  );
}
