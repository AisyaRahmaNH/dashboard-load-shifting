import { useEffect, useMemo, useRef, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronDown, ChevronUp, Coins, GripVertical, Pause, Play, RotateCcw, Timer, Upload } from "lucide-react";
import {
  CHANNEL_IDS,
  CHANNEL_META,
  fmt,
  fmtDate,
  fmtHour,
  fmtInt,
  logicStep,
  parseTwinCsv,
  runTwin,
  sampleTwinData,
  setPriority,
  type ChannelId,
  type SystemState,
  type TwinRow,
} from "../services/dataService";
import { useAkses } from "../services/sesi";
import { twinDess } from "../services/hariDess";
import { useWaktuTampilan } from "../services/tampilan";
import { Card, CardTitle, ChannelIcon, Countdown, PageHeading, btnGhost, btnPrimary, cx } from "../components/ui";

const LAMP = {
  warn: "bg-warn shadow-[0_0_0_6px_rgba(245,158,11,0.2),0_0_18px_rgba(245,158,11,0.7)]",
  orange: "bg-orange-500 shadow-[0_0_0_6px_rgba(249,115,22,0.2),0_0_18px_rgba(249,115,22,0.7)]",
  danger: "bg-danger shadow-[0_0_0_6px_rgba(239,68,68,0.2),0_0_18px_rgba(239,68,68,0.7)]",
  off: "bg-slate-300",
};

export function Otomatis({ sys }: { sys: SystemState }) {
  const { telemetry: t, status: s, settings } = sys;
  const step = logicStep(t, s);
  const loading = !sys.ready;
  const steps = [
    { n: 1, title: "Aki penuh & SCC membatasi", cond: `V ≥ float − 0,1 V (${fmt(settings.floatV - 0.1, 1)} V), arus ≈ 0`, act: `Nyalakan ${CHANNEL_META[sys.priority[0]].code}`, tone: "warn" },
    { n: 2, title: "Aki tidak terkuras", cond: `Arus aki ≥ −${fmt(settings.kurasA, 1)} A`, act: `Coba ${CHANNEL_META[sys.priority[1]].code} lalu ${CHANNEL_META[sys.priority[2]].code} bergiliran`, tone: "ok" },
    { n: 3, title: `Aki terkuras > ${fmt(settings.kurasA, 1)} A`, cond: "Beban melebihi produksi panel", act: "Lepas kanal prioritas terendah", tone: "orange" },
    { n: 4, title: `V ≤ ${fmt(settings.protV, 1)} V`, cond: "Tegangan aki kritis", act: "Semua OFF (proteksi)", tone: "danger" },
  ] as const;
  const toneBg = { warn: "bg-warn", ok: "bg-ok", orange: "bg-orange-500", danger: "bg-danger" };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="Otomatis – Logika CSTC" desc="Keputusan dievaluasi berkala; kanal dinyalakan saat surplus dan dilepas saat aki terkuras." />

      <Card>
        <CardTitle
          right={
            <span className="flex items-center gap-2 rounded-full bg-canvas px-3.5 py-1.5 text-sm font-semibold text-slate-600">
              <Timer className="h-4 w-4 text-brand" /> Keputusan berikutnya dalam{" "}
              <b className="min-w-[2ch] text-right text-base text-ink">{loading ? "–" : <Countdown target={sys.nextDecisionAt} />}</b> detik
            </span>
          }
        >
          Status Logika
        </CardTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((st) => {
            const active = loading ? false : step === st.n;
            return (
              <div key={st.n} className={cx("relative rounded-xl border-2 p-4 transition-all duration-500", active ? "border-brand bg-brand/5 shadow-lg shadow-brand/10" : "border-slate-100 bg-slate-50/60 opacity-70")}>
                <div className="flex items-center gap-3">
                  <span className={cx("flex h-9 w-9 items-center justify-center rounded-full font-extrabold text-white", active ? toneBg[st.tone] : "bg-slate-300")}>{st.n}</span>
                  <p className="leading-tight font-bold">{st.title}</p>
                </div>
                <p className="mt-2 text-sm text-slate-500">{st.cond}</p>
                <p className={cx("mt-2 text-sm font-bold", active ? "text-brand" : "text-slate-500")}>→ {st.act}</p>
                {active && <span className="absolute top-3 right-3 rounded-full bg-brand px-2 py-0.5 text-[0.65rem] font-bold text-white">AKTIF</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-slate-100 pt-4">
          {[
            { label: "SCC membatasi (surplus)", on: t.limit && !s.proteksi, lamp: LAMP.warn },
            { label: "Aki terkuras", on: t.kuras && !s.proteksi, lamp: LAMP.orange },
            { label: "Proteksi aktif", on: s.proteksi, lamp: LAMP.danger },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-3 font-semibold">
              <span className={cx("h-4 w-4 rounded-full transition-all", l.on ? l.lamp : LAMP.off)} />
              <span className={l.on ? "text-ink" : "text-slate-400"}>{l.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <PriorityCard priority={sys.priority} />
      <Simulator sys={sys} />
    </div>
  );
}

function PriorityCard({ priority }: { priority: ChannelId[] }) {
  const [drag, setDrag] = useState<number | null>(null);
  const { bisaAtur } = useAkses();
  const move = (from: number, to: number) => {
    if (!bisaAtur || to < 0 || to >= priority.length || from === to) return;
    const next = [...priority];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setPriority(next);
  };
  return (
    <Card>
      <CardTitle right={<span className="text-sm text-slate-500">{bisaAtur ? "Seret untuk mengurutkan" : "Hanya admin yang bisa mengubah urutan"}</span>}>Prioritas Kanal</CardTitle>
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {priority.map((id, k) => (
          <li
            key={id}
            draggable={bisaAtur}
            onDragStart={() => setDrag(k)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag !== null) move(drag, k);
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
            className={cx(
              "flex items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-white p-3 transition",
              bisaAtur && "cursor-grab active:cursor-grabbing",
              drag === k && "opacity-40",
            )}
          >
            {bisaAtur && <GripVertical className="h-5 w-5 text-slate-400" />}
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-extrabold text-white">{k + 1}</span>
            <ChannelIcon id={id} className="h-5 w-5 text-slate-500" />
            <div className="flex-1 leading-tight">
              <p className="font-bold">{CHANNEL_META[id].name}</p>
              <p className="text-xs text-slate-500">{CHANNEL_META[id].code} · {CHANNEL_META[id].watt} W · {k === 0 ? "dinyalakan pertama" : k === 2 ? "dilepas pertama" : "tengah"}</p>
            </div>
            <div className={cx("flex flex-col", !bisaAtur && "hidden")}>
              <button aria-label="Naikkan" onClick={() => move(k, k - 1)} disabled={k === 0} className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ChevronUp className="h-4 w-4" /></button>
              <button aria-label="Turunkan" onClick={() => move(k, k + 1)} disabled={k === 2} className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ChevronDown className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Simulator({ sys }: { sys: SystemState }) {
  // Bahan replay = cuaca asli Dess untuk tanggal tampilan di header (SPEC 7.8); data contoh hanya pengisi sesaat
  const [rows, setRows] = useState<TwinRow[]>(() => sampleTwinData());
  const [fileName, setFileName] = useState("Memuat cuaca asli Dess…");
  const waktu = useWaktuTampilan(sys);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const fileRef = useRef<HTMLInputElement>(null);
  const twin = useMemo(() => runTwin(rows, sys.priority), [rows, sys.priority]);
  const last = rows.length - 1;

  useEffect(() => {
    let batal = false;
    const label = (t: string) => `${fmtDate(Date.parse(`${t}T12:00:00+07:00`))} ${t.slice(0, 4)}`;
    setFileName("Memuat cuaca asli Dess…");
    twinDess(waktu.tanggal)
      .then((r) => {
        if (batal) return;
        setRows(r.rows);
        setFileName(`${label(waktu.tanggal)} · cuaca asli Dess ${r.tanggalData ? label(r.tanggalData) : "-"} · purwarupa 50 Wp`);
        setError("");
        setCursor(0);
        setPlaying(false);
      })
      .catch(() => !batal && setFileName("Profil langit gagal dimuat; menampilkan data contoh"));
    return () => {
      batal = true;
    };
  }, [waktu.tanggal]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setCursor((c) => {
        const n = c + speed * 0.25;
        if (n >= last) {
          setPlaying(false);
          return last;
        }
        return n;
      });
    }, 100);
    return () => clearInterval(id);
  }, [playing, speed, last]);

  const idx = Math.min(last, Math.floor(cursor));
  const t0 = rows[0].t;
  const t1 = rows[last].t;
  const data = useMemo(
    () => rows.map((r, k) => ({ t: r.t, full: r.pv, pv: k <= idx ? r.pv : null, soc: k <= idx ? r.soc : null })),
    [rows, idx],
  );
  const before = twin.wastedBefore[idx] / 1000;
  const after = twin.wastedAfter[idx] / 1000;
  const saved = before - after;
  const ticks = Array.from({ length: Math.floor(t1 - t0) + 1 }, (_, k) => Math.ceil(t0) + k).filter((x) => x <= t1);

  const runs = (id: ChannelId) => {
    const out: [number, number][] = [];
    let start = -1;
    for (let k = 0; k <= idx; k++) {
      const on = twin.on[k][id];
      if (on && start < 0) start = k;
      if ((!on || k === idx) && start >= 0) {
        out.push([rows[start].t, rows[on && k === idx ? k : k - 1].t]);
        start = -1;
      }
    }
    return out;
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const parsed = parseTwinCsv(await f.text());
      setRows(parsed);
      setFileName(f.name);
      setError("");
      setCursor(0);
      setPlaying(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "File tidak dapat dibaca");
    }
  };

  return (
    <Card>
      <CardTitle
        right={
          <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">DIGITAL TWIN</span>
        }
      >
        Simulator – Replay Data Dess Monitor
      </CardTitle>
      <p className="-mt-2 mb-3 text-sm text-slate-500">
        Hitungan terpisah ("digital twin") untuk tanggal di header: <b>tidak terhubung ke alat dan tidak menggerakkan relai</b>.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <button className={btnGhost} onClick={() => fileRef.current?.click()}>
          <Upload className="h-4 w-4" /> Unggah CSV
        </button>
        <span className="text-sm text-slate-500">{fileName}</span>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
            Kecepatan putar
            <input type="range" min={1} max={12} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="w-32 accent-brand" />
            <b className="w-9 text-ink">{speed}×</b>
          </label>
          <button className={btnGhost} onClick={() => { setCursor(0); setPlaying(false); }}>
            <RotateCcw className="h-4 w-4" /> Ulang
          </button>
          <button
            className={btnPrimary}
            onClick={() => {
              if (cursor >= last) setCursor(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? <><Pause className="h-4 w-4" /> Jeda</> : <><Play className="h-4 w-4" /> Putar</>}
          </button>
        </div>
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-danger">{error}. Pastikan ada kolom waktu (HH:MM), daya panel, dan SoC.</p>}

      <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <div className="mb-1 flex items-center gap-5 text-sm font-semibold">
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-ok" />Daya panel (W)</span>
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-brand" />SoC (%)</span>
            <span className="ml-auto text-slate-500">Waktu replay: <b className="text-ink">{fmtHour(rows[idx].t)}</b></span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="t" type="number" domain={[t0, t1]} ticks={ticks} tickFormatter={(x) => fmtHour(x)} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} />
                <YAxis yAxisId="w" width={44} domain={[0, 60]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="s" orientation="right" width={44} domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v, n) => [String(Math.round(Number(v) * 10) / 10).replace(".", ","), n === "pv" ? "Panel (W)" : "SoC (%)"]} labelFormatter={(x) => fmtHour(Number(x))} />
                <Area yAxisId="w" dataKey="full" stroke="none" fill="#22C55E" fillOpacity={0.08} isAnimationActive={false} />
                <Area yAxisId="w" dataKey="pv" stroke="#22C55E" strokeWidth={2.5} fill="#22C55E" fillOpacity={0.25} isAnimationActive={false} connectNulls={false} />
                <Line yAxisId="s" dataKey="soc" stroke="#1E88E5" strokeWidth={2.5} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-col gap-1.5">
            {CHANNEL_IDS.map((id) => (
              <div key={id} className="relative mr-[44px] ml-[44px] h-6 rounded-md bg-slate-100">
                <span className="absolute top-1/2 -left-11 -translate-y-1/2 text-xs font-bold text-slate-500">{CHANNEL_META[id].code}</span>
                {runs(id).map(([a, b], k) => (
                  <span
                    key={k}
                    className="absolute inset-y-0.5 rounded bg-ok/85"
                    style={{ left: `${((a - t0) / (t1 - t0)) * 100}%`, width: `${Math.max(0.6, ((b - a) / (t1 - t0)) * 100)}%` }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 content-start gap-3 sm:grid-cols-3 xl:col-span-4 xl:grid-cols-1">
          <div className="rounded-xl bg-danger/8 p-4">
            <p className="text-sm font-semibold text-slate-600">Energi terbuang – sebelum</p>
            <p className="text-3xl font-extrabold text-danger">{fmt(before, 3)}<span className="ml-1 text-base text-slate-400">kWh</span></p>
            <p className="text-xs text-slate-500">SCC membatasi, tanpa load shifting</p>
          </div>
          <div className="rounded-xl bg-ok/10 p-4">
            <p className="text-sm font-semibold text-slate-600">Energi terbuang – sesudah</p>
            <p className="text-3xl font-extrabold text-[#15803d]">{fmt(after, 3)}<span className="ml-1 text-base text-slate-400">kWh</span></p>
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
