import { useMemo } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Coins, FlaskConical } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, fmt, fmtHour, fmtInt, type ChannelId, type SystemState } from "../services/dataService";
import { jamDesimalWIB } from "../services/jam";
import { tanggalWIB } from "../services/sumberAsli";
import { MENIT_LANGKAH, hariReplay, indeksLangkah, mulaiRequest, useReplay } from "../services/replay";
import { Card, CardTitle, Skeleton, btnPrimary } from "./ui";

const TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

/**
 * Detail "digital twin" halaman Otomatis (SPEC 7.15–7.16): hari yang sedang diputar mode Request — daya panel dari
 * cuaca asli Dess (bukan prediksi), beban & relai dari CSTC v2, SoC aki, dan energi terbuang sebelum/sesudah.
 * Dikendalikan bilah Request di bawah header (satu mesin replay untuk seluruh dashboard). Tidak menyentuh relai.
 */
export function ReplaySimulator({ sys }: { sys: SystemState }) {
  const r = useReplay();
  const tanggal = tanggalWIB(r.ts);
  const h = r.mode === "request" ? hariReplay(tanggal) : null;
  const idx = h ? indeksLangkah(h, r.ts) : 0;
  const jam = jamDesimalWIB(r.ts);

  const data = useMemo(
    () => (h ? h.langkah.map((l, k) => ({ t: jamDesimalWIB(l.ts), penuh: l.pv, pv: k <= idx ? l.pv : null, beban: k <= idx ? l.beban : null, soc: k <= idx ? l.soc * 100 : null })) : []),
    [h, idx],
  );

  const judul = (
    <CardTitle right={<span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">DIGITAL TWIN</span>}>Simulator – Replay Data Dess Monitor</CardTitle>
  );

  if (r.mode !== "request")
    return (
      <Card>
        {judul}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-l-4 border-slate-200 border-l-warn bg-slate-50 p-4">
          <FlaskConical className="h-8 w-8 shrink-0 text-[#b45309]" />
          <p className="min-w-0 flex-1 text-sm text-slate-600">
            Putar simulasi purwarupa 50 Wp dengan <b>cuaca asli Dess</b> (langkah 5 menit, bisa dipercepat 1×–16×, berlanjut ke hari berikutnya). Seluruh
            dashboard ikut menampilkan simulasi; <b>Kontrol Perangkat tetap alat asli</b> dan simulasi tidak mengirim perintah ke relai.
          </p>
          <button className={btnPrimary} onClick={() => mulaiRequest()}>
            <FlaskConical className="h-4 w-4" /> Mulai mode Request
          </button>
        </div>
      </Card>
    );

  if (!h)
    return (
      <Card>
        {judul}
        <Skeleton className="h-72 w-full" />
      </Card>
    );

  const l = h.langkah[idx];
  let terbuangTanpa = 0;
  let terbuang = 0;
  for (let j = 0; j <= idx; j++) {
    terbuangTanpa += (h.langkah[j].terbuangTanpa * MENIT_LANGKAH) / 60 / 1000;
    terbuang += (h.langkah[j].terbuang * MENIT_LANGKAH) / 60 / 1000;
  }
  const saved = terbuangTanpa - terbuang;
  const surplus = l.pv - (l.beban ? l.beban / 0.9 + 4 : 0); // beban AC ÷ η inverter + daya diam (SPEC 5.1)
  const keX = (t: number) => (t / 24) * 100;
  const yMaks = Math.max(60, ...h.langkah.map((x) => Math.max(x.pv, x.beban)));
  const runs = (id: ChannelId) => {
    const out: [number, number][] = [];
    let start = -1;
    for (let k = 0; k <= idx; k++) {
      const on = h.langkah[k].on[id];
      if (on && start < 0) start = k;
      if ((!on || k === idx) && start >= 0) {
        out.push([jamDesimalWIB(h.langkah[start].ts), jamDesimalWIB(h.langkah[on && k === idx ? k : k - 1].ts) + MENIT_LANGKAH / 60]);
        start = -1;
      }
    }
    return out;
  };
  const tooltip = (v: unknown, n: unknown) => [
    `${String(Math.round(Number(v) * 10) / 10).replace(".", ",")} ${n === "soc" ? "%" : "W"}`,
    n === "pv" ? "Panel" : n === "beban" ? "Beban CSTC" : "SoC aki",
  ];

  return (
    <Card>
      {judul}
      <p className="-mt-2 mb-3 text-sm text-slate-500">
        Hari yang sedang diputar mode Request (<b>{tanggal}</b>, cuaca asli Dess {h.tanggalData ?? "-"}). Dikendalikan bilah Request di bawah header;
        <b> tidak terhubung ke alat dan tidak menggerakkan relai</b>. Daya panel dari cuaca terukur (bukan prediksi); beban dinyalakan oleh logika CSTC v2.
      </p>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <div className="mb-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold">
            <span className="flex items-center gap-2"><span className="h-1 w-4 rounded bg-ok" />Daya panel (W)</span>
            <span className="flex items-center gap-2"><span className="h-1 w-4 rounded bg-brand" />Beban dinyalakan CSTC (W)</span>
            <span className="flex items-center gap-2 text-slate-500"><span className="h-3 w-4 rounded-sm bg-ok/15" />Sisa hari (belum diputar)</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="t" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={(x) => fmtHour(x)} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} />
                <YAxis width={44} domain={[0, Math.ceil(yMaks / 10) * 10]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip formatter={tooltip} labelFormatter={(x) => fmtHour(Number(x))} />
                <Area dataKey="penuh" stroke="#22C55E" strokeOpacity={0.35} strokeDasharray="3 3" fill="#22C55E" fillOpacity={0.08} isAnimationActive={false} tooltipType="none" />
                <Area dataKey="pv" stroke="#22C55E" strokeWidth={2} fill="#22C55E" fillOpacity={0.22} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="beban" type="stepAfter" stroke="#1E88E5" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <ReferenceLine x={jam} stroke="#64748b" strokeDasharray="3 3" />
                <ReferenceDot x={jam} y={l.pv} r={5} fill="#22C55E" stroke="#fff" strokeWidth={2} />
                <ReferenceDot x={jam} y={l.beban} r={5} fill="#1E88E5" stroke="#fff" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 ml-[44px] text-xs font-semibold text-slate-500">SoC aki (%)</p>
          <div className="h-20">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="t" type="number" domain={[0, 24]} hide />
                <YAxis width={44} domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip formatter={tooltip} labelFormatter={(x) => fmtHour(Number(x))} />
                <Line dataKey="soc" stroke="#F59E0B" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <ReferenceLine x={jam} stroke="#64748b" strokeDasharray="3 3" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-col gap-1.5">
            {CHANNEL_IDS.map((id) => (
              <div key={id} className="relative mr-[12px] ml-[44px] h-6 rounded-md bg-slate-100">
                <span className="absolute top-1/2 -left-11 -translate-y-1/2 text-xs font-bold text-slate-500">{CHANNEL_META[id].code}</span>
                {runs(id).map(([a, b], k) => (
                  <span key={k} className="absolute inset-y-0.5 rounded bg-ok/85" style={{ left: `${keX(a)}%`, width: `${Math.max(0.6, keX(b) - keX(a))}%` }} />
                ))}
                <span className="absolute inset-y-0 w-px bg-slate-500" style={{ left: `${keX(jam)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500">
            <span>Waktu: <b className="text-ink">{fmtHour(jam)}</b></span>
            <span>Panel: <b className="text-ink">{fmt(l.pv, 1)} W</b></span>
            <span>Beban CSTC: <b className="text-ink">{fmtInt(l.beban)} W</b></span>
            <span>{surplus >= 0 ? "Surplus" : "Defisit"}: <b className="text-ink">{fmt(Math.abs(surplus), 1)} W</b></span>
            <span>SoC: <b className="text-ink">{fmt(l.soc * 100, 0)} %</b></span>
          </div>
        </div>

        <div className="grid grid-cols-1 content-start gap-3 sm:grid-cols-3 xl:col-span-4 xl:grid-cols-1">
          <div className="rounded-xl bg-danger/8 p-4">
            <p className="text-sm font-semibold text-slate-600">Energi terbuang – sebelum</p>
            <p className="text-3xl font-extrabold text-danger">{fmt(terbuangTanpa, 3)}<span className="ml-1 text-base text-slate-400">kWh</span></p>
            <p className="text-xs text-slate-500">SCC membatasi, tanpa load shifting (hari ini s.d. {fmtHour(jam)})</p>
          </div>
          <div className="rounded-xl bg-ok/10 p-4">
            <p className="text-sm font-semibold text-slate-600">Energi terbuang – sesudah</p>
            <p className="text-3xl font-extrabold text-[#15803d]">{fmt(terbuang, 3)}<span className="ml-1 text-base text-slate-400">kWh</span></p>
            <p className="text-xs text-slate-500">Dengan logika CSTC</p>
          </div>
          <div className="rounded-xl bg-brand/10 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600"><Coins className="h-4 w-4 text-brand" />Rupiah terselamatkan</p>
            <p className="text-3xl font-extrabold text-brand"><span className="mr-1 text-base text-slate-400">Rp</span>{fmtInt(saved * sys.settings.tarif)}</p>
            <p className="text-xs text-slate-500">{fmt(saved, 3)} kWh × Rp {fmtInt(sys.settings.tarif)}/kWh</p>
          </div>
        </div>
      </div>
    </Card>
  );
}
