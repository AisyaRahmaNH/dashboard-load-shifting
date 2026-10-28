import { useEffect, useMemo, useRef, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Coins, Pause, Play, RotateCcw, Upload } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, fmt, fmtDate, fmtHour, fmtInt, parseTwinCsv, type ChannelId, type SystemState, type TwinResult, type TwinRow } from "../services/dataService";
import { twinDariRows, twinDess } from "../services/hariDess";
import { useWaktuTampilan } from "../services/tampilan";
import { Card, CardTitle, btnGhost, btnPrimary, cx } from "./ui";

/** Pengisi sesaat selama replay dihitung (supaya grafik tidak berkedip kosong). */
const KOSONG: { rows: TwinRow[]; twin: TwinResult } = {
  rows: [
    { t: 0, pv: 0, soc: 0 },
    { t: 24, pv: 0, soc: 0 },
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

/**
 * Kecepatan replay (SPEC 7.15), seperti dashboard kelompok: 1× = satu langkah 10 menit tiap 4 detik (1 jam simulasi =
 * 24 detik, satu hari ±9,6 menit). Replay langsung berjalan dan berulang (siklus) supaya grafik selalu terlihat bergeser.
 */
const KECEPATAN = [1, 2, 4, 8, 16] as const;
const DETIK_PER_LANGKAH = 4;
const TICK_MS = 100;

/**
 * Replay "digital twin" halaman Otomatis: cuaca asli Dess untuk tanggal di header (SPEC 7.8) atau CSV unggahan,
 * dihitung dengan CSTC v2 (SPEC 4) memakai pengaturan aktif. Hanya tampilan: tidak mengirim apa pun ke MQTT/relai,
 * dan tidak ada prediksi (forecasting) beban — daya panel dari cuaca terukur, beban dari keputusan CSTC.
 */
export function ReplaySimulator({ sys }: { sys: SystemState }) {
  const waktu = useWaktuTampilan(sys);
  const [csv, setCsv] = useState<{ nama: string; rows: TwinRow[] } | null>(null);
  const [hasil, setHasil] = useState<{ rows: TwinRow[]; twin: TwinResult; label: string } | null>(null);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof KECEPATAN)[number]>(1);
  const [siklus, setSiklus] = useState(1);
  const cursorRef = useRef(0);
  const [seret, setSeret] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const jalurRef = useRef<HTMLDivElement>(null);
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
        cursorRef.current = 0;
        setCursor(0);
        setSiklus(1);
        setPlaying(true); // langsung berjalan, seperti contoh kelompok
      })
      .catch((e) => !batal && setError(e instanceof Error ? e.message : "Replay gagal dihitung"));
    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waktu.tanggal, csv, kunci]);

  useEffect(() => {
    if (!playing) return;
    // Maju sesuai waktu nyata yang berlalu (bukan jumlah ketukan), supaya kecepatan tetap tepat walau browser sibuk
    let sebelum = performance.now();
    const id = setInterval(() => {
      const kini = performance.now();
      const dt = Math.min(1000, kini - sebelum);
      sebelum = kini;
      let n = cursorRef.current + (speed * dt) / 1000 / DETIK_PER_LANGKAH;
      if (n >= last) {
        n = 0; // akhir hari → ulang dari 00.00 (siklus berikutnya)
        setSiklus((s) => s + 1);
      }
      cursorRef.current = n;
      setCursor(n);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [playing, speed, last]);

  // Posisi pecahan di antara dua baris → jam & nilai dihaluskan, garis "sekarang" berjalan mulus
  const idx = Math.min(last, Math.floor(cursor));
  const f = Math.min(1, cursor - idx);
  const nxt = Math.min(last, idx + 1);
  const antara = (a: number, b: number) => a + (b - a) * f;
  const tNow = antara(rows[idx].t, rows[nxt].t);
  const pvNow = antara(rows[idx].pv, rows[nxt].pv);
  const socNow = antara(rows[idx].soc, rows[nxt].soc);
  const bebanNow = twin.loadW[idx];
  const surplusNow = pvNow - (bebanNow ? bebanNow / 0.9 + 4 : 0); // beban AC ÷ η inverter + daya diam (SPEC 5.1)
  // Sumbu dibulatkan ke jam penuh: replay Dess 00.00–23.50 digambar pada 00.00–24.00
  const t0 = Math.floor(rows[0].t);
  const t1 = Math.ceil(rows[last].t);
  const keX = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  const data = useMemo(
    () => rows.map((r, k) => ({ t: r.t, penuh: r.pv, pv: k <= idx ? r.pv : null, beban: k <= idx ? twin.loadW[k] : null, soc: k <= idx ? r.soc : null })),
    [rows, twin, idx],
  );
  const before = twin.wastedBefore[idx] / 1000;
  const after = twin.wastedAfter[idx] / 1000;
  const saved = before - after;
  const ticks = Array.from({ length: t1 - t0 + 1 }, (_, k) => t0 + k).filter((x) => x % 3 === 0);
  const yMaks = Math.max(60, ...rows.map((r) => r.pv), ...twin.loadW);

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

  const onFile = async (file?: File) => {
    if (!file) return;
    try {
      setCsv({ nama: file.name, rows: parseTwinCsv(await file.text()) });
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "File tidak dapat dibaca");
    }
  };

  // Menggeser waktu hanya saat jeda (titik oranye), seperti dashboard kelompok
  const keKursor = (clientX: number) => {
    const r = jalurRef.current?.getBoundingClientRect();
    if (!r) return;
    const c = Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * last;
    cursorRef.current = c;
    setCursor(c);
  };
  const keLangkah = (c: number) => {
    cursorRef.current = c;
    setCursor(c);
  };
  const putar = () => setPlaying((p) => !p);
  const tooltip = (v: unknown, n: unknown) => [
    `${String(Math.round(Number(v) * 10) / 10).replace(".", ",")} ${n === "soc" ? "%" : "W"}`,
    n === "pv" ? "Panel" : n === "beban" ? "Beban CSTC" : "SoC aki",
  ];
  const posisi = `${keX(tNow)}%`;

  return (
    <Card>
      <CardTitle right={<span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">DIGITAL TWIN</span>}>Simulator – Replay Data Dess Monitor</CardTitle>
      <p className="-mt-2 mb-3 text-sm text-slate-500">
        Hitungan terpisah ("digital twin") untuk tanggal di header: <b>tidak terhubung ke alat dan tidak menggerakkan relai</b>. Daya panel dari cuaca
        asli Dess yang terukur (bukan prediksi); beban dinyalakan oleh logika CSTC v2.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <button className={btnGhost} onClick={() => fileRef.current?.click()}>
          <Upload className="h-4 w-4" /> Unggah CSV
        </button>
        <span className="text-sm text-slate-500">{fileName}</span>
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-danger">{error}. Pastikan ada kolom waktu (HH:MM), daya panel, dan SoC.</p>}

      {/* Bilah replay: jam simulasi · jalur waktu (geser saat jeda) · putar/ulang · kecepatan */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-l-4 border-slate-200 border-l-brand bg-slate-50 px-4 py-3">
        <div className="min-w-[5.5rem] text-center">
          <p className="text-3xl leading-none font-extrabold tabular-nums">{fmtHour(tNow)}</p>
          <p className="mt-1 text-xs text-slate-500">jam simulasi · siklus ke-{siklus}</p>
        </div>
        <div className="min-w-[12rem] flex-1">
          <div
            ref={jalurRef}
            role="slider"
            tabIndex={0}
            aria-label="Waktu replay (panah kiri/kanan saat dijeda)"
            aria-valuemin={t0}
            aria-valuemax={t1}
            aria-valuenow={Math.round(tNow * 100) / 100}
            aria-valuetext={fmtHour(tNow)}
            className={cx("relative touch-none rounded-full bg-slate-200", playing ? "h-2" : "h-2.5 cursor-grab", seret && "cursor-grabbing")}
            onPointerDown={(e) => {
              if (playing) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setSeret(true);
              keKursor(e.clientX);
            }}
            onPointerMove={(e) => seret && keKursor(e.clientX)}
            onPointerUp={() => setSeret(false)}
            onKeyDown={(e) => {
              if (playing) return;
              if (e.key === "ArrowRight") keLangkah(Math.min(last, Math.floor(cursor) + 1));
              if (e.key === "ArrowLeft") keLangkah(Math.max(0, Math.ceil(cursor) - 1));
            }}
          >
            <div className={cx("absolute inset-y-0 left-0 rounded-full", playing ? "bg-brand" : "bg-warn")} style={{ width: posisi }} />
            {!playing && <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-warn shadow-md" style={{ left: posisi }} />}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-slate-400">
            {[0, 0.25, 0.5, 0.75, 1].map((q) => (
              <span key={q}>{fmtHour(t0 + q * (t1 - t0))}</span>
            ))}
          </div>
          {!playing && <p className="mt-0.5 text-xs font-semibold text-[#b45309]">↔ Saat dijeda, geser titik oranye untuk memindahkan waktu simulasi</p>}
        </div>
        <div className="flex items-center gap-2">
          <button className={cx(btnPrimary, "px-3")} onClick={putar} aria-label={playing ? "Jeda" : "Putar"}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span className="hidden sm:inline">{playing ? "Jeda" : "Putar"}</span>
          </button>
          <button
            className={cx(btnGhost, "px-3")}
            onClick={() => {
              keLangkah(0);
              setSiklus(1);
            }}
            aria-label="Ulang dari awal"
            title="Ulang dari awal"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
        <div className="flex rounded-xl bg-white p-1 shadow-card" role="group" aria-label="Kecepatan replay">
          {KECEPATAN.map((v) => (
            <button
              key={v}
              aria-pressed={speed === v}
              onClick={() => setSpeed(v)}
              className={cx("rounded-lg px-2.5 py-1.5 text-sm font-bold tabular-nums transition", speed === v ? "bg-brand text-white" : "text-slate-500 hover:text-ink")}
            >
              {v}×
            </button>
          ))}
        </div>
        <p className="w-full text-xs text-slate-400">
          Berjalan otomatis dan berulang tiap hari selesai. 1× = langkah 10 menit tiap {DETIK_PER_LANGKAH} detik (1 jam simulasi = 24 detik, satu hari
          ±9,6 menit); 16× = satu hari dalam ±36 detik.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-12">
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
                <XAxis dataKey="t" type="number" domain={[t0, t1]} ticks={ticks} tickFormatter={(x) => fmtHour(x)} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} />
                <YAxis width={44} domain={[0, Math.ceil(yMaks / 10) * 10]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip formatter={tooltip} labelFormatter={(x) => fmtHour(Number(x))} />
                <Area dataKey="penuh" stroke="#22C55E" strokeOpacity={0.35} strokeDasharray="3 3" fill="#22C55E" fillOpacity={0.08} isAnimationActive={false} tooltipType="none" />
                <Area dataKey="pv" stroke="#22C55E" strokeWidth={2} fill="#22C55E" fillOpacity={0.22} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="beban" type="stepAfter" stroke="#1E88E5" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <ReferenceLine x={tNow} stroke="#64748b" strokeDasharray="3 3" />
                <ReferenceDot x={tNow} y={pvNow} r={5} fill="#22C55E" stroke="#fff" strokeWidth={2} />
                <ReferenceDot x={tNow} y={bebanNow} r={5} fill="#1E88E5" stroke="#fff" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 ml-[44px] text-xs font-semibold text-slate-500">SoC aki (%)</p>
          <div className="h-20">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="t" type="number" domain={[t0, t1]} hide />
                <YAxis width={44} domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip formatter={tooltip} labelFormatter={(x) => fmtHour(Number(x))} />
                <Line dataKey="soc" stroke="#F59E0B" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <ReferenceLine x={tNow} stroke="#64748b" strokeDasharray="3 3" />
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
                <span className="absolute inset-y-0 w-px bg-slate-500" style={{ left: `${keX(tNow)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500" aria-live="off">
            <span>Waktu: <b className="text-ink">{fmtHour(tNow)}</b></span>
            <span>Panel: <b className="text-ink">{fmt(pvNow, 1)} W</b></span>
            <span>Beban CSTC: <b className="text-ink">{fmtInt(bebanNow)} W</b></span>
            <span>{surplusNow >= 0 ? "Surplus" : "Defisit"}: <b className="text-ink">{fmt(Math.abs(surplusNow), 1)} W</b></span>
            <span>SoC: <b className="text-ink">{fmt(socNow, 0)} %</b></span>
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
