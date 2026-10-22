import { Hand, Power, PowerOff, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { tutupNotifikasi, type Notifikasi } from "../services/dataService";
import { cx } from "./ui";

/** Notifikasi pojok kanan bawah (perubahan kanal oleh CSTC/pengguna/proteksi), hilang sendiri ±6 detik. */
const GAYA: Record<Notifikasi["nada"], { kotak: string; ikon: string }> = {
  ok: { kotak: "border-ok/40", ikon: "bg-ok/15 text-[#15803d]" },
  warn: { kotak: "border-warn/50", ikon: "bg-warn/15 text-[#b45309]" },
  danger: { kotak: "border-danger/50", ikon: "bg-danger/12 text-danger" },
  info: { kotak: "border-brand/40", ikon: "bg-brand/10 text-brand" },
};

function Ikon({ n }: { n: Notifikasi }) {
  const c = "h-5 w-5";
  if (n.nada === "danger") return <ShieldAlert className={c} />;
  if (n.judul.startsWith("Proteksi")) return <ShieldCheck className={c} />;
  if (n.nada === "info") return <Hand className={c} />;
  return n.nada === "ok" ? <Power className={c} /> : <PowerOff className={c} />;
}

export function DaftarNotifikasi({ daftar }: { daftar: Notifikasi[] }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-24 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-6">
      {daftar.map((n) => (
        <div key={n.id} role="status" className={cx("pop pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3 shadow-xl", GAYA[n.nada].kotak)}>
          <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", GAYA[n.nada].ikon)}>
            <Ikon n={n} />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-sm font-bold text-ink">{n.judul}</p>
            {n.isi && <p className="mt-0.5 text-xs text-slate-500">{n.isi}</p>}
          </div>
          <button aria-label="Tutup notifikasi" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" onClick={() => tutupNotifikasi(n.id)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
