import { createContext, useContext, type ReactNode } from "react";
import { Droplets, Lightbulb, Thermometer, WifiOff } from "lucide-react";
import clsx from "clsx";
import { CHANNEL_META, type ChannelId, type Command } from "../services/dataService";
import { useJam } from "../services/jam";

export const cx = clsx;

export const CommandContext = createContext<(c: Command) => void>(() => {});
export const useCommand = () => useContext(CommandContext);

export function ChannelIcon({ id, className }: { id: ChannelId; className?: string }) {
  const k = CHANNEL_META[id].icon;
  const I = k === "pump" ? Droplets : k === "heater" ? Thermometer : Lightbulb;
  return <I className={className} strokeWidth={1.9} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-slate-200/80", className)} />;
}

export function Card({
  children,
  className,
  offline,
  offlineText,
  compact,
  id,
}: {
  children: ReactNode;
  className?: string;
  offline?: boolean;
  offlineText?: string;
  compact?: boolean;
  /** id = jangkar anak menu atas (SPEC 7.62); scroll-mt supaya tidak tertutup navigasi lengket */
  id?: string;
}) {
  return (
    <section id={id} className={cx("relative overflow-hidden rounded-2xl bg-white p-5 shadow-card", id && "scroll-mt-28", className)}>
      {children}
      {offline && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-500/65 p-4 text-center text-white backdrop-blur-[2px]">
          <WifiOff className={compact ? "h-6 w-6" : "h-9 w-9"} />
          <p className={cx("font-semibold leading-snug", compact ? "text-sm" : "text-lg")}>{offlineText ?? "Alat terputus"}</p>
        </div>
      )}
    </section>
  );
}

export function CardTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="text-xl font-bold whitespace-nowrap text-ink">{children}</h2>
      {right}
    </div>
  );
}

export function PageHeading({ title, desc, right }: { title: string; desc?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-3xl leading-none font-extrabold sm:text-4xl">{title}</h2>
        {desc && <p className="mt-2 text-slate-500">{desc}</p>}
      </div>
      {right}
    </div>
  );
}

export function Toggle({
  on,
  onChange,
  disabled,
  size = "md",
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  size?: "md" | "lg";
  label: string;
}) {
  const lg = size === "lg";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cx(
        "relative shrink-0 rounded-full transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-50",
        lg ? "h-10 w-[4.5rem]" : "h-7 w-12",
        on ? "bg-ok" : "bg-slate-300",
      )}
    >
      <span
        className={cx(
          "absolute top-1 left-1 rounded-full bg-white shadow transition-transform duration-300",
          lg ? "h-8 w-8" : "h-5 w-5",
          on && (lg ? "translate-x-8" : "translate-x-5"),
        )}
      />
    </button>
  );
}

export function ModeChip({ mode }: { mode: "AUTO" | "MANUAL" }) {
  return (
    <span
      className={cx(
        "rounded-md px-2 py-0.5 text-xs font-bold tracking-wider text-white",
        mode === "AUTO" ? "bg-brand" : "bg-slate-600",
      )}
    >
      {mode}
    </span>
  );
}

export function RelayDot({ on, blocked }: { on: boolean; blocked?: boolean }) {
  return (
    <span
      title={on ? "Relai aktif" : "Relai mati"}
      className={cx(
        "inline-block h-3.5 w-3.5 shrink-0 rounded-full",
        on ? "pulse-ring bg-ok" : blocked ? "bg-danger" : "bg-slate-300",
      )}
    />
  );
}

/** Selalu dihitung dari "target − sekarang" (tidak bergeser walau tab sempat tidak aktif); berdetak bersama jam header. */
export function Countdown({ target }: { target: number }) {
  useJam();
  return <>{Math.max(0, Math.ceil((target - Date.now()) / 1000))}</>;
}

export function Modal({
  open,
  title,
  children,
  actions,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="pop w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="text-xl font-bold">{title}</h3>
        <div className="mt-2 text-slate-600">{children}</div>
        <div className="mt-6 flex justify-end gap-3">{actions}</div>
      </div>
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-md bg-brand px-4 py-2.5 font-bold text-white transition hover:bg-[#1976d2] active:scale-[0.98] disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 font-bold text-ink transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50";
