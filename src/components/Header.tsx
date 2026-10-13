import { useEffect, useState } from "react";
import { House, Wifi, WifiOff } from "lucide-react";
import { fmtDateTime } from "../services/dataService";
import { cx } from "./ui";

export function Header({ online }: { online: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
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
      <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-card sm:gap-5">
        <div className="flex items-center gap-2">
          {online ? <Wifi className="h-5 w-5 text-slate-500" /> : <WifiOff className="h-5 w-5 text-danger" />}
          <span className={cx("h-2.5 w-2.5 rounded-full", online ? "pulse-ring bg-ok" : "bg-danger")} />
          <span className={cx("font-bold", online ? "text-ok" : "text-danger")}>{online ? "Online" : "Offline"}</span>
        </div>
        <span className="h-6 w-px bg-slate-200" />
        <span className="font-bold tabular-nums">{fmtDateTime(now)}</span>
      </div>
    </header>
  );
}
