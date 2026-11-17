import { FlaskConical, History, Radio } from "lucide-react";
import { fmtClock, fmtClockDetik, fmtDate, type InfoSimulasi } from "../services/dataService";
import { bagianWIB, sekarang, useJam } from "../services/jam";
import { setModeWaktu, usePilihanWaktu } from "../services/tampilan";
import { keLangsung, useReplay } from "../services/replay";
import { tanggalWIB } from "../services/sumberAsli";
import { cx } from "./ui";

/**
 * Badge jam simulasi ESP32 palsu (SPEC 5.1 topik `simulasi`), terpisah dari jam asli supaya juri tidak mengira
 * itu waktu sekarang. Jam simulasi diteruskan sendiri di antara pesan: tsSim + (sekarang − ts) × percepat.
 */
function BadgeSimulasi({ simulasi, now }: { simulasi: InfoSimulasi | null; now: number }) {
  if (!simulasi || now - simulasi.ts > 20_000) return null;
  const jamSim = simulasi.tsSim + Math.max(0, now - simulasi.ts) * simulasi.percepat;
  return (
    <div title={`Sumber: ${simulasi.sumber}`} className="flex items-center gap-2.5 border-l-4 border-warn bg-warn/12 px-3 py-1.5 text-[#92400e]">
      <FlaskConical className="h-5 w-5 shrink-0" />
      <div className="leading-tight">
        <p className="text-xs font-extrabold tracking-wide">SIMULASI · ×{simulasi.percepat}</p>
        <p className="font-bold tabular-nums">
          {fmtDate(jamSim)} {bagianWIB(jamSim).tahun} {fmtClock(jamSim)}
        </p>
      </div>
    </div>
  );
}

/**
 * Dua mode tampilan (SPEC 7.26): Langsung = data alat sekarang; History = grafik menampilkan riwayat tanggal pilihan
 * (bawaan kemarin, tanggal diganti di bilah biru di bawah header). Tombol Request dihapus sejak ada menu Simulasi Beban;
 * Simulator replay dihapus 5 Nov 2026 (SPEC 7.63), jadi mode Request tidak bisa dimulai lagi dari layar. Keduanya tidak mengubah mode AUTO/MANUAL alat.
 */
function PilihanWaktu() {
  const r = useReplay();
  const w = usePilihanWaktu();
  const request = r.mode === "request";
  const tombol = (aktif: boolean, warna: string) =>
    cx("flex items-center gap-1.5 px-3.5 py-2 text-sm font-bold transition", aktif ? `${warna} text-white` : "text-slate-600 hover:bg-slate-100");
  return (
    <div className="flex items-stretch divide-x divide-slate-300 overflow-hidden rounded-md border border-slate-300 bg-white" role="group" aria-label="Mode tampilan">
      <button
        className={tombol(!request && w.mode === "langsung", "bg-ok")}
        onClick={() => {
          keLangsung();
          setModeWaktu("langsung");
        }}
      >
        <Radio className="h-4 w-4" /> Langsung
      </button>
      <button
        className={tombol(!request && w.mode === "historis", "bg-brand")}
        onClick={() => {
          keLangsung();
          setModeWaktu("historis", w.mode === "historis" ? w.tanggal : tanggalWIB(sekarang() - 86_400_000));
        }}
      >
        <History className="h-4 w-4" /> History
      </button>
    </div>
  );
}

/**
 * Judul halaman + pilihan Langsung/History + badge simulasi + jam (SPEC 6.1). Status alat, akun, dan tema ada di
 * navigasi atas (NavAtas), jadi tidak diulang di sini. Gaya datar: tanpa kotak kartu, garis tipis saja.
 */
export function Header({ simulasi }: { simulasi: InfoSimulasi | null }) {
  const now = useJam();
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-slate-300 pb-4">
      <div className="leading-tight">
        <p className="eyebrow text-slate-500">Rumah &amp; Akuarium · Pemantauan &amp; Kendali</p>
        <h1 className="mt-1 text-3xl leading-none font-extrabold sm:text-4xl">Load Shifter PLTS 50 Wp</h1>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {/* SPEC 7.82: badge simulasi disembunyikan; penguji hanya melihat data ESP32 asli */}
        <PilihanWaktu />
        <div className="leading-tight sm:border-l sm:border-slate-300 sm:pl-5 sm:text-right">
          <p className="text-lg font-bold tabular-nums">
            {fmtClockDetik(now)} <span className="text-xs font-semibold text-slate-500">WIB</span>
          </p>
          <p className="text-xs font-semibold text-slate-500">
            {fmtDate(now)} {bagianWIB(now).tahun}
          </p>
        </div>
      </div>
    </header>
  );
}
