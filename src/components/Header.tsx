import { Eye, House, LogOut, UserRound, Wifi, WifiOff } from "lucide-react";
import { fmtClockDetik, fmtDate, fmtUmur } from "../services/dataService";
import { bagianWIB, useJam } from "../services/jam";
import { LABEL_PERAN, keluar, useRumah } from "../services/sesi";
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

export function Header({ online, lastSeen, ready }: { online: boolean; lastSeen: number; ready: boolean }) {
  const now = useJam();
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-card">
          <House className="h-6 w-6 text-brand" strokeWidth={1.9} />
        </div>
        <div className="leading-tight">
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Smart Home &amp; Aquarium</h1>
          <p className="text-sm text-slate-500 sm:text-base">Monitoring &amp; Control System</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Pengguna />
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
      </div>
    </header>
  );
}
