import { House, SlidersHorizontal, Workflow, FlaskConical, History, Settings, LogOut, Moon, Sun, Eye } from "lucide-react";
import { fmtUmur } from "../services/dataService";
import { useJam } from "../services/jam";
import { LABEL_PERAN, keluar, useRumah } from "../services/sesi";
import { gantiTema, useTema } from "../services/tema";
import { cx } from "./ui";

/** Halaman yang memakai header lengkap (Langsung/History, badge simulasi); halaman lain tanpa header (SPEC 6.1). */
export const HALAMAN_BERHEADER: PageKey[] = ["beranda", "otomatis"];

type InfoAlat = { online: boolean; lastSeen: number; ready: boolean };

/**
 * Status alat + akun + tema (SPEC 6.1, 4 Nov 2026). `gelap` = gaya sidebar navy; selain itu bilah ringkas di atas
 * halaman tanpa header pada layar HP (sidebar disembunyikan di HP).
 */
export function StatusAkun({ online, lastSeen, ready, gelap }: InfoAlat & { gelap?: boolean }) {
  const sesi = useRumah();
  const now = useJam();
  const tema = useTema();
  const tombol = cx(
    "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-semibold transition",
    gelap ? "text-white/75 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-ink",
  );
  return (
    <div className={cx("flex gap-2", gelap ? "flex-col" : "flex-wrap items-center justify-between")}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span className={cx("h-2.5 w-2.5 shrink-0 rounded-full", online ? "pulse-ring bg-ok" : "bg-danger")} />
        <span className={online ? (gelap ? "text-[#4ade80]" : "text-[#15803d]") : gelap ? "text-[#f87171]" : "text-danger"}>{online ? "Online" : "Offline"}</span>
        {ready && <span className={gelap ? "text-white/55" : "text-slate-500"}>· data {fmtUmur(now - lastSeen)}</span>}
      </p>
      {sesi.status === "masuk" && (
        <div className="leading-tight">
          <p className="truncate font-bold">{sesi.nama}</p>
          <p className={cx("flex items-center gap-1.5 text-xs font-semibold", gelap ? "text-white/60" : "text-slate-500")}>
            {LABEL_PERAN[sesi.peran]}
            {sesi.peran === "tamu" && (
              <>
                <Eye className="h-3.5 w-3.5" /> lihat saja
              </>
            )}
          </p>
        </div>
      )}
      <div className="flex items-center gap-1">
        {sesi.status === "masuk" && (
          <button onClick={keluar} className={tombol}>
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        )}
        <button onClick={gantiTema} className={tombol} aria-label={tema === "gelap" ? "Ganti ke mode terang" : "Ganti ke mode gelap"}>
          {tema === "gelap" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />} {tema === "gelap" ? "Terang" : "Gelap"}
        </button>
      </div>
    </div>
  );
}

export type PageKey = "beranda" | "manual" | "otomatis" | "simulasi" | "riwayat" | "pengaturan";
export const NAV: { key: PageKey; label: string; icon: typeof House }[] = [
  { key: "beranda", label: "Beranda", icon: House },
  { key: "manual", label: "Kontrol Manual", icon: SlidersHorizontal },
  { key: "otomatis", label: "Otomatis", icon: Workflow },
  { key: "simulasi", label: "Simulasi Beban", icon: FlaskConical },
  { key: "riwayat", label: "Riwayat Data", icon: History },
  { key: "pengaturan", label: "Pengaturan", icon: Settings },
];

export function Sidebar({ page, onNavigate, alat }: { page: PageKey; onNavigate: (p: PageKey) => void; alat: InfoAlat }) {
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
        {/* Status alat, akun, dan tema selalu ada di sidebar karena header hanya di Beranda & Otomatis */}
        <div className="mt-auto rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
          <StatusAkun {...alat} gelap />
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
