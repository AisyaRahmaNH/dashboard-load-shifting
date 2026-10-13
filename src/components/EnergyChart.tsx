import { Area, AreaChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DAY_CURVE, WINDOW_END_LABEL, WINDOW_START_LABEL } from "../services/dataService";
import { Card, CardTitle, Skeleton } from "./ui";

function Tip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
          {p.name}: <b>{String(p.value).replace(".", ",")} W</b>
        </p>
      ))}
    </div>
  );
}

export function EnergyChart({ loading }: { loading: boolean }) {
  return (
    <Card className="flex h-full flex-col">
      <CardTitle
        right={
          <div className="flex items-center gap-4 text-sm font-semibold">
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-ok" />Produksi</span>
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-brand" />Konsumsi</span>
            <span className="flex items-center gap-2 text-slate-500"><span className="h-3 w-5 rounded-sm bg-warn/25" />Jendela load shifting</span>
          </div>
        }
      >
        Produksi &amp; Konsumsi Energi
      </CardTitle>
      {loading ? (
        <Skeleton className="h-72 w-full flex-1" />
      ) : (
        <div className="min-h-64 w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={DAY_CURVE} margin={{ top: 8, right: 28, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gProd" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22C55E" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#22C55E" stopOpacity={0.03} />
                </linearGradient>
                <linearGradient id="gCons" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E88E5" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#1E88E5" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
              <ReferenceArea x1={WINDOW_START_LABEL} x2={WINDOW_END_LABEL} fill="#F59E0B" fillOpacity={0.12} stroke="#F59E0B" strokeOpacity={0.35} strokeDasharray="4 4" />
              <XAxis dataKey="label" interval={3} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
              <YAxis domain={[0, 60]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} width={48} label={{ value: "Watt", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 12 }} />
              <Tooltip content={<Tip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
              <Area type="monotone" dataKey="produksi" name="Produksi" stroke="#22C55E" strokeWidth={2.5} fill="url(#gProd)" isAnimationActive={false} />
              <Area type="stepAfter" dataKey="konsumsi" name="Konsumsi" stroke="#1E88E5" strokeWidth={2.5} fill="url(#gCons)" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
