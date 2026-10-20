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
  setPriority,
  type ChannelId,
  type SystemState,
  type TwinResult,
  type TwinRow,
} from "../services/dataService";
import { useAkses } from "../services/sesi";
import { twinDariRows, twinDess } from "../services/hariDess";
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
    // CSTC v2 (SPEC 4): syarat harus bertahan selama waktu tunggu; di luar jendela kanal AUTO OFF
    { n: 1, title: "Aki penuh & SCC membatasi", cond: `V ≥ ${fmt(settings.floatV - 0.1, 1)} V, |I| ≤ 0,15 A selama ${settings.waitSec} s`, act: "Nyalakan 1 kanal AUTO berikutnya (urut prioritas)", tone: "warn" },
    { n: 2, title: "Tahan", cond: `Tidak membatasi & tidak terkuras · jendela ${settings.windowStart}–${settings.windowEnd}`, act: "Pertahankan; di luar jendela kanal AUTO OFF", tone: "ok" },
    { n: 3, title: `Aki terkuras > ${fmt(settings.kurasA, 1)} A`, cond: `Bertahan ${settings.waitSec} s`, act: "Lepas kanal prioritas terendah, kunci 10 menit", tone: "orange" },
    { n: 4, title: `V ≤ ${fmt(settings.protV, 1)} V selama 10 s`, cond: `Lepas lagi di ≥ ${fmt(settings.protV + 0.5, 1)} V`, act: "Semua OFF (proteksi), termasuk MANUAL", tone: "danger" },
  ] as const;
  const toneBg = { warn: "bg-warn", ok: "bg-ok", orange: "bg-orange-500", danger: "bg-danger" };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="Otomatis – Logika CSTC" desc="CSTC v2: kanal dinyalakan satu per satu selama SCC membatasi, dilepas saat aki terkuras, mati di luar jendela dan saat proteksi." />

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

/** Pengisi sesaat selama replay dihitung (supaya grafik tidak berkedip kosong). */
const KOSONG: { rows: TwinRow[]; twin: TwinResult } = {
  rows: [
    { t: 5, pv: 0, soc: 0 },
    { t: 19, pv: 0, soc: 0 },
  ],
  twin: {
    on: [
      { ch1: false, ch2: false, ch3: false },
      { ch1: false, ch2: false, ch3: false },
    ],
    loadW: [0, 0],
    wastedBefore: [0, 0],
    wastedAfter: [0, 0],
  },
};

function Simulator({ sys }: { sys: SystemState }) {
  // Bahan replay = cuaca asli Dess untuk tanggal di header (SPEC 7.8) atau CSV unggahan; dihitung dengan CSTC v2
  // (algoritma yang sama dengan ESP32 palsu & firmware, SPEC 4) memakai pengaturan yang sedang aktif.
  const waktu = useWaktuTampilan(sys);
  const [csv, setCsv] = useState<{ nama: string; rows: TwinRow[] } | null>(null);
  const [hasil, setHasil] = useState<{ rows: TwinRow[]; twin: TwinResult; label: string } | null>(null);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const fileRef = useRef<HTMLInputElement>(null);
  const rows = hasil?.rows ?? KOSONG.rows;
  const twin = hasil?.twin ?? KOSONG.twin;
  const fileName = hasil?.label ?? "Menghitung replay…";
  const last = rows.length - 1;

  useEffect(() => setCsv(null), [waktu.tanggal]); // ganti tanggal → kembali ke cuaca Dess
  const kunci = JSON.stringify([sys.settings.floatV, sys.settings.kurasA, sys.settings.protV, sys.settings.waitSec, sys.settings.windowStart, sys.settings.windowEnd, sys.priority]);
  useEffect(() => {
    let batal = false;
    const label = (t: string) => `${fmtDate(Date.parse(`${t}T12:00:00+07:00`))} ${t.slice(0, 4)}`;
    setHasil(null);
    const janji = csv
      ? twinDariRows(csv.rows, sys.settings, sys.priority).then((r) => ({ ...r, label: `${csv.nama} · CSTC v2` }))
      : twinDess(waktu.tanggal, sys.settings, sys.priority).then((r) => ({
          ...r,
          label: `${label(waktu.tanggal)} · cuaca asli Dess ${r.tanggalData ? label(r.tanggalData) : "-"} · purwarupa 50 Wp · CSTC v2`,
        }));
    janji
      .then((r) => {
        if (batal) return;
        setHasil(r);
        setError("");
        setCursor(0);
        setPlaying(false);
      })
      .catch((e) => !batal && setError(e instanceof Error ? e.message : "Replay gagal dihitung"));
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waktu.tanggal, csv, kunci]);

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
      setCsv({ nama: f.name, rows: parseTwinCsv(await f.text()) });
      setError("");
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
