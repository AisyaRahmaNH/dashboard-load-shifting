import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import {
  CHANNEL_IDS,
  CHANNEL_META,
  buildHistory,
  fmtClock,
  fmtDate,
  fmtHour,
  type History,
  type LogEvent,
  type RangeKey,
  type SystemState,
} from "../services/dataService";
import { awalHariWIB, sekarang } from "../services/jam";
import { susunRiwayat, useRiwayat } from "../services/riwayat";
import { tanggalWIB } from "../services/sumberAsli";
import { Card, CardTitle, PageHeading, Skeleton, btnGhost, cx } from "../components/ui";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Hari ini" },
  { key: "7", label: "7 hari" },
  { key: "30", label: "30 hari" },
  { key: "custom", label: "Kustom" },
];
const DAY = 86400000;
const AXIS_W = 52;
/** "YYYY-MM-DD" (tanggal WIB) → pukul 00.00 WIB hari itu */
const awalTanggal = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - 7 * 3600_000;
};
const KOSONG = (days: number): History => ({ days, domain: [0, 1], samples: [], segments: { ch1: [], ch2: [], ch3: [] }, bars: [], logs: [] });
const stamp = (ts: number) => `${fmtDate(ts)} ${fmtClock(ts)}`;
const EVENT_STYLE: Record<string, string> = {
  "AUTO ON": "bg-ok/12 text-[#15803d]",
  "AUTO OFF": "bg-slate-100 text-slate-600",
  "MANUAL ON": "bg-brand/12 text-brand",
  "MANUAL OFF": "bg-slate-200 text-slate-700",
  "Kembali ke AUTO": "bg-brand/12 text-brand",
  "Proteksi aktif": "bg-danger/12 text-danger",
  "Proteksi selesai": "bg-ok/12 text-[#15803d]",
  "Alat offline": "bg-warn/15 text-[#b45309]",
  "Alat online": "bg-ok/12 text-[#15803d]",
};

export function RiwayatData({ sys }: { sys: SystemState }) {
  const [range, setRange] = useState<RangeKey>("today");
  const [from, setFrom] = useState(() => tanggalWIB(sekarang() - 13 * DAY));
  const [to, setTo] = useState(() => tanggalWIB(sekarang()));
  const [shown, setShown] = useState(12);
  const now = useMemo(() => sekarang(), []);
  const demo = sys.sumber === "demo";

  // Data asli dibatasi 31 hari supaya unduhan Firebase tidak terlalu besar (±200 KB per hari)
  const days = range === "today" ? 1 : range === "7" ? 7 : range === "30" ? 30 : Math.min(demo ? 90 : 31, Math.max(1, Math.round((awalTanggal(to) - awalTanggal(from)) / DAY) + 1));
  const awal = (range === "custom" ? awalTanggal(to) : awalHariWIB(now)) - (days - 1) * DAY;
  const riwayat = useRiwayat(!demo, awal, days);
  const hDemo = useMemo(() => (demo ? buildHistory(days, range === "custom" ? new Date(to).getTime() + 18 * 3600000 : now) : null), [demo, days, range, to, now]);
  const hAsli = useMemo(() => {
    if (demo || !riwayat.baris || !riwayat.log) return null;
    // "Alat online/offline" hanya dicatat di layar ini (tidak di Firebase), gabungkan dengan kejadian Firebase
    const lokal = sys.events.filter((l) => (l.event === "Alat online" || l.event === "Alat offline") && l.ts >= awal && l.ts < awal + days * DAY);
    return susunRiwayat(riwayat.baris, awal, days, [...lokal, ...riwayat.log].sort((a, b) => b.ts - a.ts));
  }, [demo, riwayat.baris, riwayat.log, sys.events, awal, days]);
  const h = hDemo ?? hAsli ?? KOSONG(days);
  const memuat = !sys.ready || (!demo && !hAsli);

  const single = days === 1;
  const [d0, d1] = h.domain;
  const span = d1 - d0;
  const endTs = range === "custom" ? new Date(to).getTime() : now;
  const keTs = (x: number) => (h.startTs ?? 0) + x * DAY;
  const xFmt = (x: number) => (single ? fmtHour(x) : h.startTs !== undefined ? fmtDate(keTs(x)) : fmtDate(endTs - (days - x) * DAY));
  const tipLabel = (x: number) => (single ? `${fmtHour(x)} WIB` : h.startTs !== undefined ? `${fmtDate(keTs(x))} ${fmtClock(keTs(x))} WIB` : xFmt(x));
  const ticks = single ? (h.startTs !== undefined ? [0, 3, 6, 9, 12, 15, 18, 21, 24] : [6, 8, 10, 12, 14, 16, 18, 20, 22]) : Array.from({ length: Math.min(days, 10) + 1 }, (_, k) => (k * days) / Math.min(days, 10));

  const logs: LogEvent[] = useMemo(() => {
    if (!demo) return h.logs;
    const live = range === "today" || range === "7" || range === "30" ? sys.events : [];
    return [...live, ...h.logs];
  }, [h, sys.events, demo, range]);

  const download = () => {
    const csv = ["waktu,kanal,kejadian,sumber", ...logs.map((l) => `${new Date(l.ts).toISOString()},${l.channel},${l.event},${l.source}`)].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `log-lsh-a02-${tanggalWIB(sekarang())}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Riwayat Data"
        desc={demo ? "Mode DEMO: data contoh, bukan data alat." : "Dari riwayat Firebase (satu baris per menit, waktu WIB). Bagian grafik yang kosong = alat mati."}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {range === "custom" && (
              <div className="flex items-center gap-2 text-sm font-semibold">
                <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                <span className="text-slate-400">–</span>
                <input type="date" value={to} min={from} max={tanggalWIB(sekarang())} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
              </div>
            )}
            <div className="flex rounded-xl bg-white p-1 shadow-card">
              {RANGES.map((r) => (
                <button key={r.key} onClick={() => { setRange(r.key); setShown(12); }} className={cx("rounded-lg px-4 py-2 font-semibold transition", range === r.key ? "bg-brand text-white shadow" : "text-slate-500 hover:bg-slate-50")}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <Card>
        <CardTitle
          right={
            <div className="flex items-center gap-4 text-sm font-semibold">
              <span className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-brand" />Tegangan aki (V)</span>
              <span className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-warn" />Arus aki (A)</span>
            </div>
          }
        >
          Tegangan &amp; Arus Aki
        </CardTitle>
        {memuat ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={h.samples} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="t" type="number" domain={h.domain} ticks={ticks} tickFormatter={xFmt} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} />
                  <YAxis yAxisId="v" width={AXIS_W} domain={[11.5, 14.5]} tickFormatter={(x) => String(x).replace(".", ",")} tick={{ fontSize: 12, fill: "#1E88E5" }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="i" orientation="right" width={AXIS_W} domain={[-3, 3]} tick={{ fontSize: 12, fill: "#d97706" }} tickLine={false} axisLine={false} />
                  <Tooltip
                    labelFormatter={(x) => tipLabel(Number(x))}
                    formatter={(v, n) => [v === null || v === undefined ? "– (tidak ada data)" : `${Number(v).toFixed(2).replace(".", ",")} ${n === "v" ? "V" : "A"}`, n === "v" ? "Tegangan" : "Arus"]}
                  />
                  <Line yAxisId="v" dataKey="v" stroke="#1E88E5" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                  <Line yAxisId="i" dataKey="i" stroke="#F59E0B" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="h-24">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={[{ t: d0, y: 0 }, { t: d1, y: 0 }]} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                  <XAxis dataKey="t" type="number" domain={h.domain} ticks={ticks} tick={false} height={2} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="g" width={AXIS_W} domain={[0, 3]} ticks={[0.5, 1.5, 2.5]} tickFormatter={(x) => ["CH3", "CH2", "CH1"][Math.floor(x)]} tick={{ fontSize: 12, fontWeight: 700, fill: "#64748b" }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="g2" orientation="right" width={AXIS_W} domain={[0, 3]} tick={false} axisLine={false} />
                  <Line yAxisId="g" dataKey="y" stroke="none" dot={false} isAnimationActive={false} />
                  {[0, 1, 2].map((r) => (
                    <ReferenceArea key={`bg${r}`} yAxisId="g" x1={d0} x2={d1} y1={r + 0.12} y2={r + 0.88} fill="#f1f5f9" ifOverflow="hidden" />
                  ))}
                  {CHANNEL_IDS.flatMap((id, r) =>
                    h.segments[id].map(([a, b], k) => (
                      <ReferenceArea key={`${id}${k}`} yAxisId="g" x1={a} x2={Math.max(b, a + span * 0.004)} y1={2 - r + 0.12} y2={2 - r + 0.88} fill="#22C55E" fillOpacity={0.85} ifOverflow="hidden" />
                    )),
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-slate-400" style={{ marginLeft: AXIS_W }}>Timeline nyala-mati kanal (hijau = relai ON), sejajar dengan sumbu waktu grafik di atas.</p>
          </>
        )}
      </Card>

      <Card>
        <CardTitle>Energi Teralihkan per Kanal per Hari (Wh)</CardTitle>
        {memuat ? (
          <Skeleton className="h-64 w-full" />
        ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={h.bars} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} interval={h.bars.length > 14 ? 2 : 0} />
              <YAxis width={AXIS_W} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "rgba(30,136,229,0.06)" }} />
              <Legend verticalAlign="top" align="right" height={30} iconType="circle" />
              <Bar dataKey="ch1" name="CH1 Pompa" stackId="a" fill="#1E88E5" isAnimationActive={false} />
              <Bar dataKey="ch2" name="CH2 Pemanas" stackId="a" fill="#22C55E" isAnimationActive={false} />
              <Bar dataKey="ch3" name="CH3 Lampu" stackId="a" fill="#F59E0B" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}
        {!demo && !memuat && <p className="mt-2 text-xs text-slate-400">Energi dialihkan = rating kanal × lama menyala dalam mode AUTO (dinyalakan CSTC saat surplus).</p>}
      </Card>

      <Card>
        <CardTitle
          right={
            <button className={btnGhost} onClick={download}>
              <Download className="h-4 w-4" /> Unduh CSV
            </button>
          }
        >
          Log Kejadian
        </CardTitle>
        {!demo && !memuat && !logs.length && <p className="py-6 text-center font-semibold text-slate-400">Tidak ada kejadian pada rentang ini.</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left">
            <thead>
              <tr className="border-b border-slate-200 text-sm text-slate-400">
                <th className="py-2 font-semibold">Waktu</th>
                <th className="py-2 font-semibold">Kanal</th>
                <th className="py-2 font-semibold">Kejadian</th>
                <th className="py-2 font-semibold">Sumber</th>
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, shown).map((l, k) => (
                <tr key={`${l.ts}-${k}`} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 font-medium tabular-nums">{stamp(l.ts)}</td>
                  <td className="py-2.5 font-bold">{l.channel}</td>
                  <td className="py-2.5"><span className={cx("rounded-md px-2.5 py-1 text-sm font-bold", EVENT_STYLE[l.event])}>{l.event}</span></td>
                  <td className="py-2.5 text-slate-500">{l.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown < logs.length && (
          <button className={cx(btnGhost, "mt-4 w-full")} onClick={() => setShown((x) => x + 20)}>
            Tampilkan lebih banyak ({logs.length - shown} lagi)
          </button>
        )}
      </Card>
    </div>
  );
}
