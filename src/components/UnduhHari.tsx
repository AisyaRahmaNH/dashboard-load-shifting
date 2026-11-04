/**
 * UnduhHari — tombol di banner Beranda mode History (SPEC 7.39): unduh data per menit & log kejadian tanggal pilihan,
 * dan tautan ke halaman Riwayat Data (rentang lebih panjang, zoom, timeline relai).
 */
import { useMemo } from "react";
import { ArrowRight, Download } from "lucide-react";
import type { SystemState } from "../services/dataService";
import { useTampilkanUji } from "../services/dataUji";
import { HARI, csvBaris, csvLog, useHariGrafik, useKejadian } from "../services/riwayat";
import { unduhTeks } from "../services/unduh";

const tombol = "flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-brand shadow-card hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

export function UnduhHari({ sys, tanggal, onRiwayat }: { sys: SystemState; tanggal: string; onRiwayat: () => void }) {
  const uji = useTampilkanUji();
  // Hanya data alat (Firebase + salinan browser), tanpa simulasi Dess
  const { awal, baris } = useHariGrafik(true, tanggal, { aktif: false, uji, settings: sys.settings, priority: sys.priority, batasTs: null });
  const logFb = useKejadian(true, awal, awal + HARI, uji);
  const alat = useMemo(() => (baris ?? []).filter((b) => b.asal !== undefined), [baris]);
  const logs = useMemo(() => {
    // "Alat online/offline" hanya dicatat di layar ini (tidak di Firebase)
    const lokal = sys.events.filter((l) => (l.event === "Alat online" || l.event === "Alat offline") && l.ts >= awal && l.ts < awal + HARI);
    return [...lokal, ...(logFb ?? [])];
  }, [sys.events, logFb, awal]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        className={tombol}
        disabled={!alat.length}
        title="Satu baris per menit: tegangan, arus, daya aki, SoC, beban, status relai"
        onClick={() => unduhTeks(`riwayat-lsh-a02-${tanggal}.csv`, csvBaris(alat))}
      >
        <Download className="h-4 w-4" /> {baris === null ? "Memuat data…" : alat.length ? `Data (${alat.length.toLocaleString("id-ID")} menit)` : "Tidak ada data alat"}
      </button>
      <button className={tombol} disabled={!logs.length} onClick={() => unduhTeks(`log-lsh-a02-${tanggal}.csv`, csvLog(logs))}>
        <Download className="h-4 w-4" /> Log kejadian ({logs.length})
      </button>
      <button className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-sm font-bold text-white shadow-card hover:opacity-90" onClick={onRiwayat}>
        Buka di Riwayat Data <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
