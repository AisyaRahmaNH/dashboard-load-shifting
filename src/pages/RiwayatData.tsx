import { useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowLeft, Crosshair, Download, History as IkonHistory, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { TombolUnduhRekaman } from "../components/EnergyChart";
import { unduhTeks } from "../services/unduh";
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
import { sekarang } from "../services/jam";
import { setModeWaktu, useWaktuTampilan } from "../services/tampilan";
import { useTampilkanUji } from "../services/dataUji";
import { csvBaris, csvLog, sampelVI, susunRiwayat, useRiwayat } from "../services/riwayat";
import { tanggalWIB } from "../services/sumberAsli";
import { Card, CardTitle, PageHeading, Skeleton, btnGhost, cx } from "../components/ui";
import { CuacaSetahun } from "../components/CuacaSetahun";
import { BebanAkiDess } from "../components/BebanAkiDess";
import { TabelEnergi, TipEnergi } from "../components/RincianEnergi";
import { HapusData } from "../components/HapusData";
import { useAkses } from "../services/sesi";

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
const btnZoom = cx(btnGhost, "!rounded-lg !px-3 !py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40");

/** Titik sumbu waktu yang "rapi" (±6–9 titik) untuk rentang [d0, d1]; x dalam jam (1 hari) atau hari. */
function buatTicks(d0: number, d1: number, single: boolean) {
  const langkah = single ? [5 / 60, 0.25, 0.5, 1, 2, 3, 6] : [1 / 24, 2 / 24, 3 / 24, 6 / 24, 12 / 24, 1, 2, 3, 5, 7, 10];
  const s = langkah.find((x) => (d1 - d0) / x <= 9) ?? langkah[langkah.length - 1];
  const hasil: number[] = [];
  for (let k = Math.ceil(d0 / s - 1e-9); k * s <= d1 + 1e-9; k++) hasil.push(Math.round(k * s * 1e6) / 1e6);
  return hasil;
}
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

export function RiwayatData({ sys, onNavigate }: { sys: SystemState; onNavigate?: (p: "beranda") => void }) {
  const [range, setRange] = useState<RangeKey>("today");
  const [from, setFrom] = useState(() => tanggalWIB(sekarang() - 13 * DAY));
  const [to, setTo] = useState(() => tanggalWIB(sekarang()));
  const [shown, setShown] = useState(12);
  const now = useMemo(() => sekarang(), []);
  // Pilihan waktu di header (SPEC 7.8): "Hari ini / 7 / 30 hari" berakhir di tanggal tampilan (hari ini menurut jam
  // alat, atau tanggal historis). Data tiruan hanya di Mode DEMO + Langsung.
  const waktu = useWaktuTampilan(sys);
  const demo = sys.sumber === "demo" && !waktu.historis;

  // Data asli dibatasi 31 hari supaya unduhan Firebase tidak terlalu besar (±200 KB per hari)
  const days = range === "today" ? 1 : range === "7" ? 7 : range === "30" ? 30 : Math.min(demo ? 90 : 31, Math.max(1, Math.round((awalTanggal(to) - awalTanggal(from)) / DAY) + 1));
  const awal = awalTanggal(range === "custom" ? to : waktu.tanggal) - (days - 1) * DAY;
  const uji = useTampilkanUji();
  const { bisaAtur } = useAkses();
  const riwayat = useRiwayat(!demo, awal, days, {
    aktif: waktu.historis || waktu.simulasiProfil,
    uji,
    settings: sys.settings,
    priority: sys.priority,
    batasTs: waktu.historis ? now : waktu.jamAlat,
  });
  // SPEC 7.39: riwayat.baris sudah gabungan Firebase + salinan per menit di browser ini (data ESP32 asli via MQTT)
  const dalamRentang = useMemo(() => (riwayat.baris ?? []).filter((b) => b.ts >= awal && b.ts < awal + days * DAY), [riwayat.baris, awal, days]);
  const nBrowser = dalamRentang.filter((b) => b.asal === "browser").length;
  const nFirebase = dalamRentang.filter((b) => b.asal === "firebase").length;
  // Baris alat saja (bukan simulasi Dess) untuk diunduh
  const barisAlat = useMemo(() => dalamRentang.filter((b) => b.asal !== undefined), [dalamRentang]);
  const nHari = (s: string) => Object.entries(riwayat.sumberHari).filter(([t, x]) => x === s && awalTanggal(t) >= awal && awalTanggal(t) < awal + days * DAY).length;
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
  const satuan = single ? 3600_000 : DAY; // x dalam jam (1 hari) atau hari (beberapa hari)

  // Zoom: [x0, x1] pada sumbu yang sama dengan h.domain; null = tampilkan semua. Seret = pilihan saat drag.
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const [seret, setSeret] = useState<{ a: number; b: number } | null>(null);
  const seretRef = useRef<{ a: number; b: number; kotak: DOMRect } | null>(null); // nilai terbaru untuk handler mouse
  useEffect(() => setZoom(null), [range, from, to, demo]);
  const [D0, D1] = h.domain;
  const [d0, d1] = zoom ?? h.domain;
  const span = d1 - d0;
  const minSpan = single ? 0.25 : 1 / 24; // paling dekat 15 menit / 1 jam
  /** Rentang [a, b] dijaga di dalam h.domain dan tidak lebih sempit dari minSpan; null bila sudah semua. */
  const batasi = (a: number, b: number): [number, number] | null => {
    const w = Math.max(b - a, minSpan);
    if (w >= D1 - D0) return null;
    const x0 = Math.max(D0, Math.min(a, D1 - w));
    return [x0, x0 + w];
  };
  const tengah = (d0 + d1) / 2;
  /** Posisi mouse → nilai sumbu-x. Area plot = lebar kotak grafik dikurangi dua sumbu-y (masing-masing AXIS_W). */
  const xDari = (clientX: number, kotak: DOMRect) => {
    const r = Math.min(1, Math.max(0, (clientX - kotak.left - AXIS_W) / Math.max(1, kotak.width - 2 * AXIS_W)));
    return d0 + r * span;
  };
  // Tombol mouse dilepas didengar di seluruh jendela (fase capture, sebelum elemen grafik menerimanya):
  // seret tetap selesai walau mouse dilepas di luar grafik
  useEffect(() => {
    const lepas = (e: MouseEvent) => {
      const g = seretRef.current;
      if (!g) return;
      seretRef.current = null;
      setSeret(null);
      const b = xDari(e.clientX, g.kotak);
      if (Math.abs(b - g.a) >= minSpan / 3) setZoom(batasi(Math.min(g.a, b), Math.max(g.a, b)));
    };
    window.addEventListener("mouseup", lepas, true);
    return () => window.removeEventListener("mouseup", lepas, true);
  });
  const adaData = h.samples.filter((s) => s.v !== null || s.i !== null);
  const pad = adaData.length ? Math.max(minSpan / 2, (adaData[adaData.length - 1].t - adaData[0].t) * 0.05) : 0;
  const fokus = adaData.length ? batasi(adaData[0].t - pad, adaData[adaData.length - 1].t + pad) : null;

  const endTs = range === "custom" ? new Date(to).getTime() : now;
  // x → waktu (ms). Data asli: dari startTs; data contoh beberapa hari: mundur dari endTs (cara buildHistory)
  const keTs = (x: number) => (h.startTs !== undefined ? h.startTs + x * satuan : endTs - (days - x) * DAY);
  const rinci = !single && span <= 2; // diperbesar sampai ≤ 2 hari: tampilkan jam juga
  const xFmt = (x: number) => (single ? fmtHour(x) : rinci ? `${fmtDate(keTs(x))} ${fmtClock(keTs(x))}` : fmtDate(keTs(x)));
  const tipLabel = (x: number) => (single ? `${fmtHour(x)} WIB` : `${fmtDate(keTs(x))} ${fmtClock(keTs(x))} WIB`);
  const ticks = buatTicks(d0, d1, single);
  // Data asli yang diperbesar: hitung ulang rata-rata lebih rapat supaya detail bertambah (bukan sekadar melar)
  const samples = useMemo(() => {
    const st = h.startTs;
    if (demo || !zoom || !riwayat.baris || st === undefined) return h.samples;
    return sampelVI(riwayat.baris, st + zoom[0] * satuan, st + zoom[1] * satuan, (ts) => (ts - st) / satuan);
  }, [demo, zoom, riwayat.baris, h, satuan]);

  const logs: LogEvent[] = useMemo(() => {
    if (!demo) return h.logs;
    const live = range === "today" || range === "7" || range === "30" ? sys.events : [];
    return [...live, ...h.logs];
  }, [h, sys.events, demo, range]);

  // Nama berkas memakai rentang tanggal yang ditampilkan
  const tglAwal = tanggalWIB(awal + 12 * 3600_000);
  const tglAkhir = tanggalWIB(awal + (days - 1) * DAY + 12 * 3600_000);
  const namaRentang = days === 1 ? tglAkhir : `${tglAwal}_${tglAkhir}`;
  const download = () => unduhTeks(`log-lsh-a02-${namaRentang}.csv`, csvLog(logs));
  const unduhData = () => unduhTeks(`riwayat-lsh-a02-${namaRentang}.csv`, csvBaris(barisAlat));
  /** SPEC 7.39: buka tanggal akhir rentang di Beranda (mode History) */
  const keBeranda = () => {
    setModeWaktu("historis", tglAkhir);
    onNavigate?.("beranda");
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Riwayat Data"
        desc={
          demo
            ? "Mode DEMO: data contoh, bukan data alat."
            : memuat
              ? "Memuat riwayat…"
              : nHari("dess")
              ? `Riwayat alat ${nHari("alat")} hari + SIMULASI purwarupa 50 Wp dari cuaca asli Dess ${nHari("dess")} hari (tanggal tanpa riwayat alat). Log kejadian hanya dari alat.`
              : (uji
                  ? "Dari riwayat Firebase (satu baris per menit, waktu WIB), termasuk data uji ESP32 palsu. Bagian grafik yang kosong = alat mati."
                  : "Hanya data alat asli (riwayat Firebase, satu baris per menit, WIB). Data uji & simulasi disembunyikan; bisa ditampilkan di Pengaturan. Bagian kosong = alat mati.") +
                (nBrowser
                  ? ` ${nBrowser} menit diisi salinan data langsung ESP32 di browser ini${nFirebase ? "" : " (riwayat Firebase dari alat belum ada: unggah ulang firmware dengan kunci Firebase)"}.`
                  : "")
        }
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
                  {r.key === "today" && waktu.historis ? "Tanggal ini" : r.label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      {!demo && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand/10 px-4 py-3 font-semibold text-brand">
          <IkonHistory className="h-5 w-5 shrink-0" />
          <p className="min-w-[14rem] flex-1">
            {waktu.historis
              ? <>Menampilkan tanggal pilihan Beranda History: <b>{fmtDate(awalTanggal(waktu.tanggal) + 12 * 3600_000)} {waktu.tanggal.slice(0, 4)}</b>.</>
              : <>Lihat grafik harian {days === 1 ? "tanggal ini" : `tanggal ${fmtDate(awalTanggal(tglAkhir) + 12 * 3600_000)}`} di Beranda (mode History).</>}
          </p>
          {waktu.historis && (
            <button className="rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-brand shadow-card hover:bg-slate-50" onClick={() => setModeWaktu("langsung")}>
              Kembali ke hari ini
            </button>
          )}
          {onNavigate && (
            <button className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-sm font-bold text-white shadow-card hover:opacity-90" onClick={keBeranda}>
              <ArrowLeft className="h-4 w-4" /> {waktu.historis ? "Kembali ke Beranda" : "Buka di Beranda (History)"}
            </button>
          )}
        </div>
      )}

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
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button className={btnZoom} disabled={!fokus} onClick={() => setZoom(fokus)}><Crosshair className="h-4 w-4" /> Fokus ke data</button>
              <button className={btnZoom} disabled={span <= minSpan + 1e-9} onClick={() => setZoom(batasi(tengah - span / 4, tengah + span / 4))}><ZoomIn className="h-4 w-4" /> Perbesar</button>
              <button className={btnZoom} disabled={!zoom} onClick={() => setZoom(batasi(tengah - span, tengah + span))}><ZoomOut className="h-4 w-4" /> Perkecil</button>
              <button className={btnZoom} disabled={!zoom} onClick={() => setZoom(null)}><Maximize2 className="h-4 w-4" /> Tampilkan semua</button>
              <span className="text-sm text-slate-400">{zoom ? `Diperbesar: ${xFmt(d0)} – ${xFmt(d1)} WIB` : "Seret di grafik untuk memperbesar bagian tertentu"}</span>
            </div>
            <div
              className="h-64 cursor-crosshair select-none"
              onMouseDown={(e) => {
                const kotak = e.currentTarget.getBoundingClientRect();
                const x = xDari(e.clientX, kotak);
                seretRef.current = { a: x, b: x, kotak };
                setSeret({ a: x, b: x });
              }}
              onMouseMove={(e) => {
                const g = seretRef.current;
                if (!g) return;
                g.b = xDari(e.clientX, g.kotak);
                setSeret({ a: g.a, b: g.b });
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={samples} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="t" type="number" domain={[d0, d1]} allowDataOverflow ticks={ticks} tickFormatter={xFmt} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} />
                  {seret && <ReferenceArea yAxisId="v" x1={seret.a} x2={seret.b} fill="#1E88E5" fillOpacity={0.12} stroke="#1E88E5" strokeOpacity={0.4} />}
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
                  <XAxis dataKey="t" type="number" domain={[d0, d1]} allowDataOverflow ticks={ticks} tick={false} height={2} axisLine={false} tickLine={false} />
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
              <Tooltip cursor={{ fill: "rgba(30,136,229,0.06)" }} content={hAsli ? <TipEnergi rincian={hAsli.rincian} /> : undefined} />
              <Legend verticalAlign="top" align="right" height={30} iconType="circle" />
              <Bar dataKey="ch1" name="CH1 Pompa" stackId="a" fill="#1E88E5" isAnimationActive={false} />
              <Bar dataKey="ch2" name="CH2 Pemanas" stackId="a" fill="#22C55E" isAnimationActive={false} />
              <Bar dataKey="ch3" name="CH3 Lampu" stackId="a" fill="#F59E0B" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}
        {!demo && !memuat && <p className="mt-2 text-xs text-slate-400">Energi dialihkan = rating kanal × lama menyala dalam mode AUTO (dinyalakan CSTC saat surplus).</p>}
        {/* SPEC 7.45: berapa kali menyala & Wh tiap beban per hari, rumus sama dengan Ringkasan Beranda */}
        {!demo && !memuat && hAsli && <TabelEnergi rincian={hAsli.rincian} />}
      </Card>

      <Card>
        <CardTitle
          right={
            <div className="flex flex-wrap gap-2">
              {/* SPEC 7.33: data sensor asli sejak halaman dibuka (tiap ±2 s) */}
              <TombolUnduhRekaman />
              {/* SPEC 7.39: data per menit rentang ini (Firebase + salinan browser), termasuk hari-hari sebelumnya */}
              {!demo && (
                <button className={btnGhost} disabled={!barisAlat.length} onClick={unduhData} title="Satu baris per menit: tegangan, arus, daya aki, SoC, beban, status relai">
                  <Download className="h-4 w-4" /> Unduh data rentang ({barisAlat.length.toLocaleString("id-ID")} menit)
                </button>
              )}
              <button className={btnGhost} disabled={!logs.length} onClick={download}>
                <Download className="h-4 w-4" /> Unduh log kejadian
              </button>
            </div>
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

      {/* SPEC 7.45: admin menghapus hari/rentang jam yang tidak terpakai, dengan konfirmasi */}
      {!demo && bisaAtur && <HapusData key={tglAkhir} tanggalAwal={tglAkhir} />}

      {/* id = jangkar menu atas Pantau → Data rumah Dess (SPEC 6.1) */}
      <div id="cuaca-setahun" className="scroll-mt-28">
        <CuacaSetahun />
      </div>
      <div id="beban-aki-dess" className="scroll-mt-28">
        <BebanAkiDess />
      </div>
    </div>
  );
}
