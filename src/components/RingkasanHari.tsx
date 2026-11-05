/**
 * Kartu Ringkasan di Beranda (SPEC 7.45, 7.74): energi dialihkan (terukur PZEM-004T), estimasi hemat, dan per beban
 * berapa kali menyala & lama menyala. Dihitung dengan `ringkasEnergi` dari baris riwayat yang SAMA dengan grafik Riwayat Data
 * (Firebase + salinan browser), jadi angkanya selalu sama. Mode DEMO memakai angka tiruan lama.
 */
import { ArrowRight, Coins, Zap } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, fmt, fmtDate, fmtInt, type SystemState } from "../services/dataService";
import { useTampilkanUji } from "../services/dataUji";
import { HARI, ringkasEnergi, useHariGrafik, useKejadian } from "../services/riwayat";
import { useWaktuTampilan } from "../services/tampilan";
import { WARNA_KANAL, teksDurasi } from "./RincianEnergi";
import { Card, CardTitle, Skeleton } from "./ui";

export function RingkasanHari({ sys, loading }: { sys: SystemState; loading: boolean }) {
  const waktu = useWaktuTampilan(sys);
  const demo = sys.sumber === "demo" && !waktu.historis;
  const uji = useTampilkanUji();
  const { awal, baris } = useHariGrafik(!demo, waktu.tanggal, { aktif: false, uji, settings: sys.settings, priority: sys.priority, batasTs: null });
  // SPEC 7.75: Log Kejadian hari itu untuk lama menyala sampai detik
  const log = useKejadian(!demo, awal, awal + HARI, uji);
  const r = demo || !baris ? null : ringkasEnergi(baris, awal, awal + HARI, log ?? undefined);
  const totalWh = demo ? sys.today.divertedWh : (r?.totalWh ?? 0);
  const judul = waktu.historis ? `Ringkasan ${fmtDate(awal + 12 * 3600_000)}` : "Ringkasan Hari Ini";

  return (
    <Card className="flex h-full flex-col gap-4">
      <CardTitle>{judul}</CardTitle>
      {loading || (!demo && !r) ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-warn/10 p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600">
                <Zap className="h-4 w-4 text-warn" />
                Energi dialihkan
              </p>
              <p className="mt-1 text-3xl font-extrabold">
                {fmt(totalWh, 1)}
                <span className="ml-1 text-base font-bold text-slate-400">Wh</span>
              </p>
            </div>
            <div className="rounded-xl bg-ok/10 p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600">
                <Coins className="h-4 w-4 text-ok" />
                Estimasi hemat
              </p>
              <p className="mt-1 text-3xl font-extrabold">
                <span className="mr-1 text-base font-bold text-slate-400">Rp</span>
                {fmtInt((totalWh / 1000) * sys.settings.tarif)}
              </p>
            </div>
          </div>

          {/* SPEC 7.73: per beban hanya berapa kali & lama menyala; Wh per kanal dihapus (PZEM-004T hanya mengukur total) */}
          <ul className="divide-y divide-slate-100 text-sm">
            {CHANNEL_IDS.map((k) => (
              <li key={k} className="flex items-center gap-2 py-1.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: WARNA_KANAL[k] }} />
                <span className="flex-1 font-semibold">
                  {CHANNEL_META[k].code} {CHANNEL_META[k].short}
                </span>
                {r ? (
                  <span className="text-slate-500 tabular-nums">
                    {r.kanal[k].nyala}× · {teksDurasi(r.kanal[k].detik)}
                  </span>
                ) : (
                  <span className="text-slate-500 tabular-nums">menyala {teksDurasi(sys.today.runtimeSec[k])}</span>
                )}
              </li>
            ))}
          </ul>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-500">Urutan prioritas beban</p>
            <div className="flex flex-wrap items-center gap-2 font-bold">
              {sys.priority.map((id, k) => (
                <span key={id} className="flex items-center gap-2">
                  <span className="rounded-lg bg-brand/10 px-3 py-1.5 text-brand">{CHANNEL_META[id].short}</span>
                  {k < 2 && <ArrowRight className="h-4 w-4 text-slate-400" />}
                </span>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Energi dialihkan = daya terukur PZEM-004T selama relai menyala dalam mode AUTO. "×" = berapa kali menyala, lalu lama menyala; energi per
            beban tidak ditampilkan karena PZEM-004T hanya mengukur total ketiga beban.
            {r && r.menitTanpaPzem > 0 && <b className="text-[#b45309]"> {r.menitTanpaPzem} menit relai AUTO menyala tanpa data PZEM (tidak dihitung).</b>}
          </p>
        </>
      )}
    </Card>
  );
}
