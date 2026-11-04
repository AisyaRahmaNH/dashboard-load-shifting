import { House, SlidersHorizontal, Workflow, FlaskConical, History, Settings } from "lucide-react";
import { cx } from "./ui";

export type PageKey = "beranda" | "manual" | "otomatis" | "simulasi" | "riwayat" | "pengaturan";
export const NAV: { key: PageKey; label: string; icon: typeof House }[] = [
  { key: "beranda", label: "Beranda", icon: House },
  { key: "manual", label: "Kontrol Manual", icon: SlidersHorizontal },
  { key: "otomatis", label: "Otomatis", icon: Workflow },
  { key: "simulasi", label: "Simulasi Beban", icon: FlaskConical },
  { key: "riwayat", label: "Riwayat Data", icon: History },
  { key: "pengaturan", label: "Pengaturan", icon: Settings },
];

export function Sidebar({ page, onNavigate }: { page: PageKey; onNavigate: (p: PageKey) => void }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[15rem] flex-col bg-gradient-to-b from-ink to-navy p-4 text-white md:flex">
        <div className="flex items-center gap-3 px-2 pt-2 pb-6">
          {/* Logo A-02, sama dengan favicon mode gelap (public/favicon-gelap.svg, SPEC 7.17) */}
          <img src={`${import.meta.env.BASE_URL}favicon-gelap.svg`} alt="Logo A-02" className="h-12 w-12 shrink-0 rounded-xl ring-1 ring-white/15" />
          <div className="leading-tight">
            <p className="font-display text-2xl leading-none font-extrabold">LSH-A02</p>
            <p className="text-xs text-white/60">Load Shifting Otomatis</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1.5">
          {NAV.map(({ key, label, icon: I }) => (
            <button
              key={key}
              onClick={() => onNavigate(key)}
              className={cx(
                "flex items-center gap-3 rounded-xl px-4 py-3 text-left font-semibold transition",
                page === key ? "bg-brand text-white shadow-lg shadow-brand/30" : "text-white/70 hover:bg-white/8 hover:text-white",
              )}
            >
              <I className="h-5 w-5" strokeWidth={1.9} />
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-white/8 p-4 text-sm ring-1 ring-white/10">
          <p className="font-semibold">PLTS Mini 12 V</p>
          <p className="mt-1 text-white/60">Panel 50 Wp · Aki 12 V · SCC/MPPT · 3 kanal relai</p>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-white/10 bg-gradient-to-r from-ink to-navy px-1 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] text-white md:hidden">
        {NAV.map(({ key, label, icon: I }) => (
          <button
            key={key}
            onClick={() => onNavigate(key)}
            className={cx(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold",
              page === key ? "bg-brand text-white" : "text-white/65",
            )}
          >
            <I className="h-5 w-5" strokeWidth={1.9} />
            <span className="w-full truncate text-center">{label.replace("Kontrol ", "").replace(" Data", "").replace(" Beban", "")}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
