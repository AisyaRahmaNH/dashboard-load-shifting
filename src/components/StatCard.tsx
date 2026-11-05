import type { ReactNode } from "react";
import { Card, Skeleton, cx } from "./ui";

export function StatCard({
  icon,
  title,
  value,
  unit,
  sub,
  tone = "brand",
  loading,
  offline,
  footer,
  id,
}: {
  icon: ReactNode;
  title: string;
  value: string;
  unit: string;
  sub?: ReactNode;
  tone?: "ok" | "brand" | "warn" | "danger";
  loading?: boolean;
  offline?: boolean;
  footer?: ReactNode;
  id?: string;
}) {
  const tones = {
    ok: "bg-ok/12 text-ok",
    brand: "bg-brand/12 text-brand",
    warn: "bg-warn/15 text-warn",
    danger: "bg-danger/12 text-danger",
  };
  return (
    <Card id={id} offline={offline} compact offlineText="Alat terputus" className="flex flex-col gap-2 !p-4">
      <div className="flex items-center gap-2.5">
        <span className={cx("flex h-9 w-9 items-center justify-center rounded-xl [&_svg]:h-5 [&_svg]:w-5", tones[tone])}>{icon}</span>
        <p className="eyebrow text-slate-600">{title}</p>
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-1 h-12 w-32" />
          <Skeleton className="h-4 w-28" />
        </>
      ) : (
        <>
          <p className="flex items-baseline gap-1.5">
            <span key={value} className="font-display text-[2.9rem] leading-none font-extrabold">
              {value}
            </span>
            <span className="text-xl font-bold text-slate-400">{unit}</span>
          </p>
          <div className="min-h-5 text-sm font-medium text-slate-500">{sub}</div>
          {footer}
        </>
      )}
    </Card>
  );
}
