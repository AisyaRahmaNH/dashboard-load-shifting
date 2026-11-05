/**
 * Kartu Filter (SPEC 7.62): menggantikan "Kinerja Load Shifting" di Beranda. Tim masih memilih filter pembacaan sensor:
 * Moving Average (MA) atau Exponential Moving Average (EMA). Kartu ini membandingkan keduanya pada data langsung ESP32
 * (sampai 30 menit terakhir sejak halaman dibuka), dengan panjang jendela N yang sama (α EMA = 2 / (N + 1)).
 * Hanya tampilan: firmware dan logika kendali belum memakai filter apa pun.
 */
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TEGANGAN_SENSOR_MIN_V, ambilTitikLangsung, fmt, fmtClock, fmtClockDetik, type TitikLangsung } from "../services/dataService";
import { useJam } from "../services/jam";
import { Card, CardTitle, Skeleton, cx } from "./ui";

type Sinyal = "i" | "v" | "beban";
const SINYAL: Record<Sinyal, { label: string; satuan: string; desimal: number; ambil: (x: TitikLangsung) => number | null }> = {
  i: { label: "Arus aki", satuan: "A", desimal: 2, ambil: (x) => x.i },
  v: { label: "Tegangan aki", satuan: "V", desimal: 2, ambil: (x) => (x.v >= TEGANGAN_SENSOR_MIN_V ? x.v : null) },
  beban: { label: "Beban (PZEM-004T)", satuan: "W", desimal: 1, ambil: (x) => x.beban },
};
const PILIHAN_N = [5, 10, 30];
const JENDELA_MS = 30 * 60_000;
const WARNA = { mentah: "#94A3B8", ma: "#1E88E5", ema: "#F59E0B" };

interface Baris {
  ts: number;
  mentah: number;
  ma: number;
  ema: number;
}

/** MA = rata-rata N sampel terakhir (sebelum N sampel terkumpul: rata-rata yang ada); EMA = α·x + (1 − α)·EMA sebelumnya. */
export function saring(nilai: { ts: number; x: number }[], n: number): Baris[] {
  const alfa = 2 / (n + 1);
  let jumlah = 0;
  let ema = nilai[0]?.x ?? 0;
  return nilai.map((d, k) => {
    jumlah += d.x;
    if (k >= n) jumlah -= nilai[k - n].x;
    ema = k === 0 ? d.x : alfa * d.x + (1 - alfa) * ema;
    return { ts: d.ts, mentah: d.x, ma: jumlah / Math.min(k + 1, n), ema };
  });
}

/** Rata-rata |Δ| antar sampel berurutan: makin kecil makin halus */
const fluktuasi = (b: Baris[], k: "mentah" | "ma" | "ema") =>
  b.length < 2 ? 0 : b.slice(1).reduce((s, x, j) => s + Math.abs(x[k] - b[j][k]), 0) / (b.length - 1);

export function FilterSinyal({ loading }: { loading: boolean }) {
  const [sinyal, setSinyal] = useState<Sinyal>("i");
  const [n, setN] = useState(10);
  const now = useJam();
  const semua = ambilTitikLangsung();
  const akhir = Math.max(now, semua[semua.length - 1]?.ts ?? 0);
  const S = SINYAL[sinyal];
  const baris = useMemo(() => {
    const nilai: { ts: number; x: number }[] = [];
    for (const t of semua) {
      if (t.ts < akhir - JENDELA_MS) continue;
      const x = S.ambil(t);
      if (x !== null && Number.isFinite(x)) nilai.push({ ts: t.ts, x });
    }
    return saring(nilai, n);
  }, [semua.length, akhir, sinyal, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const alfa = 2 / (n + 1);
  const selang = baris.length > 1 ? (baris[baris.length - 1].ts - baris[0].ts) / (baris.length - 1) / 1000 : 2;
  const terakhir = baris[baris.length - 1];
  const fMentah = fluktuasi(baris, "mentah");
  const turun = (k: "ma" | "ema") => (fMentah > 0 ? Math.round((1 - fluktuasi(baris, k) / fMentah) * 100) : 0);
  const nilaiY = baris.flatMap((b) => [b.mentah, b.ma, b.ema]);
  const yMin = Math.min(...nilaiY);
  const yMaks = Math.max(...nilaiY);
  const pad = Math.max((yMaks - yMin) * 0.1, sinyal === "beban" ? 1 : 0.05);
  const tombol = (aktif: boolean) => cx("rounded-lg px-3 py-1.5 text-sm font-bold transition", aktif ? "bg-white text-brand shadow" : "text-slate-500 hover:bg-white");

  return (
    <Card>
      <CardTitle right={<span className="rounded-full bg-warn/15 px-3 py-1 text-xs font-bold text-[#b45309]">MASIH DIDISKUSIKAN</span>}>
        Filter: Moving Average vs Exponential Moving Average
      </CardTitle>
      <p className="-mt-2 mb-4 text-sm text-slate-500">
        Pembanding dua filter untuk menghaluskan bacaan sensor. Belum dipakai firmware maupun logika kendali; grafik memakai data langsung ESP32 sejak halaman
        dibuka (sampai 30 menit terakhir).
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Sinyal yang difilter">
          {(Object.keys(SINYAL) as Sinyal[]).map((k) => (
            <button key={k} role="radio" aria-checked={sinyal === k} onClick={() => setSinyal(k)} className={tombol(sinyal === k)}>
              {SINYAL[k].label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Panjang jendela N">
          <span className="px-2 text-sm font-semibold text-slate-500">N =</span>
          {PILIHAN_N.map((k) => (
            <button key={k} role="radio" aria-checked={n === k} onClick={() => setN(k)} className={tombol(n === k)}>
              {k}
            </button>
          ))}
        </div>
        <span className="text-sm text-slate-500">
          ≈ {fmt(n * selang, 0)} detik data (1 sampel ≈ {fmt(selang, 1)} s) · α = 2 / (N + 1) = {fmt(alfa, 3)}
        </span>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : baris.length < 3 ? (
        <p className="rounded-xl bg-canvas px-4 py-10 text-center text-slate-500">Menunggu data {S.label.toLowerCase()} dari ESP32…</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={baris} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis
                    dataKey="ts"
                    type="number"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(x: number) => fmtClock(x)}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={{ stroke: "#cbd5e1" }}
                    minTickGap={40}
                  />
                  <YAxis
                    domain={[yMin - pad, yMaks + pad]}
                    tickFormatter={(x: number) => fmt(x, S.desimal)}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip
                    formatter={(v, k) => [`${fmt(Number(v), S.desimal)} ${S.satuan}`, k === "mentah" ? "Mentah" : k === "ma" ? "Moving Average" : "EMA"]}
                    labelFormatter={(x) => `${fmtClockDetik(Number(x))} WIB`}
                  />
                  <Line dataKey="mentah" stroke={WARNA.mentah} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  <Line dataKey="ma" stroke={WARNA.ma} strokeWidth={2.5} dot={false} isAnimationActive={false} />
                  <Line dataKey="ema" stroke={WARNA.ema} strokeWidth={2.5} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
              <span className="flex items-center gap-2"><span className="h-0.5 w-5 rounded" style={{ background: WARNA.mentah }} />Mentah ({S.satuan})</span>
              <span className="flex items-center gap-2"><span className="h-1 w-5 rounded" style={{ background: WARNA.ma }} />Moving Average</span>
              <span className="flex items-center gap-2"><span className="h-1 w-5 rounded" style={{ background: WARNA.ema }} />EMA</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 xl:col-span-4">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["Mentah", terakhir.mentah, null],
                  ["MA", terakhir.ma, turun("ma")],
                  ["EMA", terakhir.ema, turun("ema")],
                ] as const
              ).map(([label, x, persen]) => (
                <div key={label} className="rounded-xl bg-canvas p-3">
                  <p className="text-xs font-semibold text-slate-500">{label}</p>
                  <p className="text-lg font-extrabold tabular-nums">
                    {fmt(x, S.desimal)}
                    <span className="ml-1 text-xs font-bold text-slate-400">{S.satuan}</span>
                  </p>
                  <p className="text-xs text-slate-500">{persen === null ? "sekarang" : `fluktuasi −${persen} %`}</p>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 p-3 text-sm text-slate-600">
              <p className="font-bold text-ink">Rumus</p>
              <p className="mt-1 font-mono text-xs">MA(t) = [x(t) + x(t−1) + … + x(t−N+1)] / N</p>
              <p className="mt-1 font-mono text-xs">EMA(t) = α·x(t) + (1 − α)·EMA(t−1)</p>
              <p className="mt-2 text-xs">
                MA memberi bobot sama ke N sampel terakhir dan perlu menyimpan N nilai. EMA memberi bobot lebih besar ke sampel terbaru, cukup menyimpan satu
                nilai, dan biasanya lebih cepat mengikuti perubahan. Fluktuasi = rata-rata |selisih| antar sampel berurutan dibanding data mentah.
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
