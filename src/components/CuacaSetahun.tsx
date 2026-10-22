import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, fmtInt } from "../services/dataService";
import { Card, CardTitle, Skeleton } from "./ui";

/**
 * Cuaca setahun (SPEC 5.3): indeks langit `k` dari inverter Dess vs rasio cerah satelit NASA POWER (CERES) dan hujan
 * MERRA-2. Sumber: data/pembanding-harian.csv (hasil data/bandingkan_satelit.py). Statis, tidak bergantung pada alat.
 */
const DESS = "#1E88E5";
const NASA = "#F59E0B";
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MIN_HARI = 10; // bulan dengan hari lengkap Dess lebih sedikit dari ini tidak digambar (Agu–Sep 2025)

type Hari = { tanggal: string; lengkap: boolean; k: number | null; rasio: number | null; hujan: number | null };
type Bulan = { label: string; dess: number | null; nasa: number | null; hujan: number | null; nDess: number };

const angka = (s: string) => (s === "" || s === "nan" ? null : Number(s));

function baca(teks: string): Hari[] {
  const [kepala, ...baris] = teks.trim().split(/\r?\n/);
  const kol = kepala.split(",");
  const i = (n: string) => kol.indexOf(n);
  return baris.map((b) => {
    const c = b.split(",");
    return { tanggal: c[i("tanggal")], lengkap: c[i("lengkap")] === "True", k: angka(c[i("k_harian")]), rasio: angka(c[i("nasa_rasio_cerah")]), hujan: angka(c[i("nasa_hujan_mm")] ?? "") };
  });
}

const rata = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

function korelasi(xy: [number, number][]) {
  const n = xy.length;
  const mx = xy.reduce((a, [x]) => a + x, 0) / n;
  const my = xy.reduce((a, [, y]) => a + y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of xy) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

function Tip({ active, payload, label, satuan }: { active?: boolean; payload?: { name: string; value: number | null; color: string }[]; label?: string; satuan?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
          {p.name}: <b>{p.value === null ? "—" : satuan === "mm" ? `${fmtInt(p.value)} mm` : fmt(p.value, 2)}</b>
        </p>
      ))}
    </div>
  );
}

function TipTitik({ active, payload }: { active?: boolean; payload?: { payload: { tanggal: string; x: number; y: number } }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">{d.tanggal}</p>
      <p>Rasio cerah NASA: <b>{fmt(d.x, 2)}</b></p>
      <p>Indeks langit Dess: <b>{fmt(d.y, 2)}</b></p>
    </div>
  );
}

const sumbu = { tick: { fontSize: 12, fill: "#64748b" }, tickLine: false } as const;

export function CuacaSetahun() {
  const [hari, setHari] = useState<Hari[] | null>(null);
  useEffect(() => {
    let hidup = true;
    import("../../data/pembanding-harian.csv?raw").then((m) => hidup && setHari(baca(m.default)));
    return () => {
      hidup = false;
    };
  }, []);

  const { bulan, titik, r, rentang } = useMemo(() => {
    if (!hari) return { bulan: [] as Bulan[], titik: [], r: 0, rentang: "" };
    const kelompok = new Map<string, Hari[]>();
    for (const h of hari) {
      const b = h.tanggal.slice(0, 7);
      kelompok.set(b, [...(kelompok.get(b) ?? []), h]);
    }
    const bulan: Bulan[] = [...kelompok].map(([b, hs]) => {
      const kDess = hs.filter((h) => h.lengkap && h.k !== null).map((h) => h.k!);
      const hujan = hs.filter((h) => h.hujan !== null).map((h) => h.hujan!);
      return {
        label: `${BULAN[Number(b.slice(5)) - 1]} ${b.slice(2, 4)}`,
        dess: kDess.length >= MIN_HARI ? rata(kDess) : null,
        nasa: rata(hs.filter((h) => h.rasio !== null).map((h) => h.rasio!)),
        hujan: hujan.length ? hujan.reduce((a, x) => a + x, 0) : null,
        nDess: kDess.length,
      };
    });
    const titik = hari.filter((h) => h.lengkap && h.k !== null && h.rasio !== null).map((h) => ({ tanggal: h.tanggal, x: h.rasio!, y: h.k! }));
    return { bulan, titik, r: korelasi(titik.map((t) => [t.x, t.y])), rentang: `${bulan[0]?.label} – ${bulan[bulan.length - 1]?.label}` };
  }, [hari]);

  return (
    <Card>
      <CardTitle right={<span className="text-xs text-slate-500">{rentang} · Yogyakarta</span>}>Cuaca Setahun: Data Inverter vs Satelit NASA</CardTitle>
      {!hari ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div>
            <p className="font-bold">Kecerahan langit per bulan</p>
            <p className="mb-2 text-xs text-slate-500">1 = cerah penuh, &lt; 0,5 = mendung tebal</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bulan} margin={{ top: 6, right: 24, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="label" {...sumbu} interval={2} />
                  <YAxis domain={[0.4, 1]} ticks={[0.4, 0.6, 0.8, 1]} tickFormatter={(v: number) => fmt(v, 1)} width={36} {...sumbu} axisLine={false} />
                  <Tooltip content={<Tip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                  <Legend verticalAlign="top" align="right" height={26} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Line dataKey="dess" name="Inverter Dess (k)" stroke={DESS} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} connectNulls={false} />
                  <Line dataKey="nasa" name="Satelit NASA" stroke={NASA} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <p className="font-bold">Curah hujan per bulan (mm)</p>
            <p className="mb-2 text-xs text-slate-500">NASA POWER (MERRA-2): musim hujan Nov–Feb, kemarau Jun–Agu</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bulan} margin={{ top: 32, right: 24, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="label" {...sumbu} interval={2} />
                  <YAxis width={40} {...sumbu} axisLine={false} />
                  <Tooltip content={<Tip satuan="mm" />} cursor={{ fill: "rgba(30,136,229,0.06)" }} />
                  <Bar dataKey="hujan" name="Hujan" fill={NASA} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <p className="font-bold">
              Cocok hari per hari? <span className="ml-1 rounded-md bg-ok/12 px-2 py-0.5 text-sm text-[#15803d]">r = {fmt(r, 2)}</span>
            </p>
            <p className="mb-2 text-xs text-slate-500">{titik.length} hari · dekat garis = inverter &amp; satelit sepakat</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 6, right: 12, left: 0, bottom: 14 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" />
                  <XAxis type="number" dataKey="x" domain={[0, 1.1]} ticks={[0, 0.5, 1]} tickFormatter={(v: number) => fmt(v, 1)} {...sumbu} label={{ value: "Rasio cerah NASA", position: "insideBottom", offset: -10, fontSize: 12, fill: "#64748b" }} />
                  <YAxis type="number" dataKey="y" domain={[0, 1.1]} ticks={[0, 0.5, 1]} tickFormatter={(v: number) => fmt(v, 1)} width={36} {...sumbu} axisLine={false} />
                  <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1.1, y: 1.1 }]} stroke="#94a3b8" strokeDasharray="4 4" />
                  <Tooltip content={<TipTitik />} cursor={false} />
                  <Scatter data={titik} name="Hari" fill={DESS} fillOpacity={0.55} isAnimationActive={false} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-400">
        Indeks langit k = daya panel Dess ÷ daya langit cerah bulan itu (hanya hari dengan data ≥ 22 jam; Agu–Sep 2025 kosong karena data siang Dess
        hilang). Rasio cerah NASA = radiasi nyata ÷ radiasi langit cerah satelit CERES (tersedia s.d. Jul 2026). r = koefisien korelasi Pearson: 1 = naik-turun
        persis bersamaan, 0 = tidak berhubungan.
      </p>
    </Card>
  );
}
