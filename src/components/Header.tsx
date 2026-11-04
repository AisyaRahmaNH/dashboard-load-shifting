import { Eye, FlaskConical, History, House, LogOut, Moon, Radio, Sun, UserRound, Wifi, WifiOff } from "lucide-react";
import { fmtClock, fmtClockDetik, fmtDate, fmtUmur, type InfoSimulasi } from "../services/dataService";
import { bagianWIB, sekarang, useJam } from "../services/jam";
import { setModeWaktu, usePilihanWaktu } from "../services/tampilan";
import { keLangsung, useReplay } from "../services/replay";
import { tanggalWIB } from "../services/sumberAsli";
import { LABEL_PERAN, keluar, useRumah } from "../services/sesi";
import { gantiTema, useTema } from "../services/tema";
import { cx } from "./ui";

function Pengguna() {
  const sesi = useRumah();
  if (sesi.status !== "masuk") return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2 shadow-card">
      <UserRound className="h-5 w-5 text-slate-400" />
      <div className="leading-tight">
        <p className="max-w-[12rem] truncate font-bold">{sesi.nama}</p>
        <p className="text-xs font-semibold text-slate-500">{LABEL_PERAN[sesi.peran]}</p>
      </div>
      {sesi.peran === "tamu" && (
        <span className="flex items-center gap-1.5 rounded-full bg-warn/12 px-2.5 py-1 text-xs font-bold text-[#92400e]">
          <Eye className="h-3.5 w-3.5" /> Mode lihat saja
        </span>
      )}
      <button
        onClick={keluar}
        title="Keluar"
        className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-ink"
      >
        <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Keluar</span>
      </button>
    </div>
  );
}

/**
 * Badge jam simulasi ESP32 palsu (SPEC 5.1 topik `simulasi`), terpisah dari jam asli supaya juri tidak mengira
 * itu waktu sekarang. Jam simulasi diteruskan sendiri di antara pesan: tsSim + (sekarang − ts) × percepat.
 */
function BadgeSimulasi({ simulasi, now }: { simulasi: InfoSimulasi | null; now: number }) {
  if (!simulasi || now - simulasi.ts > 20_000) return null;
  const jamSim = simulasi.tsSim + Math.max(0, now - simulasi.ts) * simulasi.percepat;
  return (
    <div title={`Sumber: ${simulasi.sumber}`} className="flex items-center gap-2.5 rounded-2xl bg-warn/15 px-4 py-2 text-[#92400e] shadow-card">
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
 * replay Request masih bisa dimulai dari Simulator di halaman Otomatis. Keduanya tidak mengubah mode AUTO/MANUAL alat.
 */
function PilihanWaktu() {
  const r = useReplay();
  const w = usePilihanWaktu();
  const request = r.mode === "request";
  const tombol = (aktif: boolean, warna: string) =>
    cx("flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition", aktif ? `${warna} text-white shadow` : "text-slate-500 hover:bg-slate-50");
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-white p-1 shadow-card" role="group" aria-label="Mode tampilan">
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

/** Tombol mode terang / gelap (SPEC 7.15), disimpan per browser. */
export function TombolTema() {
  const tema = useTema();
  const gelap = tema === "gelap";
  return (
    <button
      onClick={gantiTema}
      aria-label={gelap ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      title={gelap ? "Mode terang" : "Mode gelap"}
      className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-600 shadow-card transition hover:text-brand"
    >
      {gelap ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function Header({ online, lastSeen, ready, simulasi }: { online: boolean; lastSeen: number; ready: boolean; simulasi: InfoSimulasi | null }) {
  const now = useJam();
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-card">
          <House className="h-6 w-6 text-brand" strokeWidth={1.9} />
        </div>
        <div className="leading-tight">
          <h1 className="text-2xl leading-none font-extrabold sm:text-3xl">Load Shifter PLTS 50 Wp</h1>
          <p className="text-sm text-slate-500 sm:text-base">Rumah &amp; Akuarium · Pemantauan &amp; Kendali</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Pengguna />
        <PilihanWaktu />
        <BadgeSimulasi simulasi={simulasi} now={now} />
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-card sm:gap-5">
          <div className="flex items-center gap-2">
            {online ? <Wifi className="h-5 w-5 text-slate-500" /> : <WifiOff className="h-5 w-5 text-danger" />}
            <span className={cx("h-2.5 w-2.5 rounded-full", online ? "pulse-ring bg-ok" : "bg-danger")} />
            <div className="leading-tight">
              <p className={cx("font-bold", online ? "text-ok" : "text-danger")}>{online ? "Online" : "Offline"}</p>
              {ready && <p className="text-xs font-semibold text-slate-400 tabular-nums">data {fmtUmur(now - lastSeen)}</p>}
            </div>
          </div>
          <span className="h-6 w-px bg-slate-200" />
          <div className="text-right leading-tight">
            <p className="font-bold tabular-nums">{fmtClockDetik(now)} <span className="text-xs text-slate-400">WIB</span></p>
            <p className="text-xs font-semibold text-slate-400">{fmtDate(now)} {bagianWIB(now).tahun}</p>
          </div>
        </div>
        <TombolTema />
      </div>
    </header>
  );
}
