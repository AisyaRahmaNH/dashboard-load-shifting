import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import { DAY_CURVE, TEGANGAN_SENSOR_MIN_V, ambilRekaman, ambilTitikLangsung, csvRekaman, fmt, fmtClock, fmtClockDetik, fmtDate, fmtHour, type SystemState, type TitikLangsung } from "../services/dataService";
import { jamDesimalWIB, keJamDesimal, sekarang, useJam } from "../services/jam";
import { kurvaHarian, useHariGrafik } from "../services/riwayat";
import { useWaktuTampilan } from "../services/tampilan";
import { useTampilkanUji } from "../services/dataUji";
import { barisReplay, hariReplay, useReplay } from "../services/replay";
import { Card, CardTitle, Skeleton, btnGhost, cx } from "./ui";
import { unduhTeks } from "../services/unduh";
import { tanggalWIB } from "../services/sumberAsli";

const MENIT_SLOT = 15;
const TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
// Letak area plot bila garis sumbu X belum terbaca (margin AreaChart + lebar YAxis + tinggi XAxis bawaan)
const PLOT = { kiri: 48, kanan: 28, atas: 8, bawah: 30 };
const JARAK_TEMPEL = 5; // px: kursor menempel ke batas jendela bila sedekat ini

type Kursor = { x: number; jam: number; tempel: "mulai" | "selesai" | null; lebar: number; bawah: number };

function Tip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number | null; color: string }[]; label?: number }) {
  if (!active || !payload?.length || label === undefined) return null;
  const isi = payload.filter((p) => p.value !== null);
  // label = titik tengah slot; tampilkan rentang slotnya
  const awal = label - MENIT_SLOT / 120;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">{fmtHour(awal)}–{fmtHour(awal + MENIT_SLOT / 60)} WIB</p>
      {isi.length ? (
        isi.map((p) => (
          <p key={p.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
            {p.name}: <b>{String(p.value).replace(".", ",")} W</b>
          </p>
        ))
      ) : (
        <p className="text-slate-300">Tidak ada data (alat mati)</p>
      )}
    </div>
  );
}

export function EnergyChart({ sys }: { sys: SystemState }) {
  // Tanggal grafik = pilihan waktu di header (SPEC 7.8). Data tiruan hanya di Mode DEMO + Langsung.
  const waktu = useWaktuTampilan(sys);
  const rep = useReplay();
  const request = rep.mode === "request"; // SPEC 7.16: grafik memutar simulasi sampai jam replay
  const demo = sys.sumber === "demo" && !waktu.historis && !request;
  const uji = useTampilkanUji();
  const { awal, baris, sumber, tanggalData } = useHariGrafik(!demo, waktu.tanggal, {
    aktif: waktu.historis || waktu.simulasiProfil,
    uji,
    settings: sys.settings,
    priority: sys.priority,
    batasTs: waktu.historis ? sekarang() : waktu.jamAlat,
  });
  const jamSekarang = waktu.jamAlat === null ? null : jamDesimalWIB(waktu.jamAlat);
  const barisRep = request ? barisReplay(waktu.tanggal, rep.ts) : null;
  const sumberBaris = request ? barisRep : baris;
  const data = useMemo(() => (demo ? DAY_CURVE : sumberBaris ? kurvaHarian(sumberBaris, awal, MENIT_SLOT) : []), [demo, sumberBaris, awal]);
  const loading = request ? !barisRep : !sys.ready || (!demo && !baris);
  const kosong = !demo && !request && baris?.length === 0;
  const judulTanggal = `${fmtDate(awal + 12 * 3600_000)} ${waktu.tanggal.slice(0, 4)}`;
  const maks = Math.max(60, ...data.map((d) => Math.max(d.aki ?? 0, d.konsumsi ?? 0, d.sumberW ?? 0)));
  const min = Math.min(0, ...data.map((d) => d.aki ?? 0));
  // SPEC 7.29: garis sumber hanya bila ada data terukur INA226 #2
  const adaSumber = data.some((d) => d.sumberW !== null && d.sumberW !== undefined);
  const jamMulai = keJamDesimal(sys.settings.windowStart);
  const jamSelesai = keJamDesimal(sys.settings.windowEnd);
  // SPEC 7.23: tampilan Realtime (telemetri MQTT ESP32 tiap ±2 detik) atau Hari ini (riwayat 24 jam)
  const [pilihan, setPilihan] = useState<"realtime" | "hari">("realtime");
  const bisaRealtime = !request && !waktu.historis;
  const realtime = bisaRealtime && pilihan === "realtime";
  const sumberTampil = realtime ? ambilTitikLangsung().some((x) => x.sumberW !== null) : adaSumber;

  // Garis kursor mengikuti mouse/jari dengan ketelitian menit; menempel ke batas jendela bila dekat
  const kotak = useRef<HTMLDivElement>(null);
  const [kursor, setKursor] = useState<Kursor | null>(null);
  const gerak = (e: PointerEvent<HTMLDivElement>) => {
    const r = kotak.current?.getBoundingClientRect();
    if (!r) return;
    // Ukur garis sumbu X (00.00–24.00) supaya kursor tepat sejajar dengan arsiran jendela
    const sumbu = kotak.current?.querySelector(".recharts-xAxis .recharts-cartesian-axis-line")?.getBoundingClientRect();
    const kiri = sumbu ? sumbu.left - r.left : PLOT.kiri;
    const kanan = sumbu ? sumbu.right - r.left : r.width - PLOT.kanan;
    const bawah = sumbu ? r.bottom - sumbu.top : PLOT.bawah;
    const keX = (jam: number) => kiri + (jam / 24) * (kanan - kiri);
    const x = e.clientX - r.left;
    if (x < kiri - JARAK_TEMPEL || x > kanan + JARAK_TEMPEL) return setKursor(null);
    const jam = Math.min(24, Math.max(0, Math.round(((x - kiri) / (kanan - kiri)) * 24 * 60) / 60));
    const dasar = { lebar: r.width, bawah };
    if (Math.abs(x - keX(jamMulai)) <= JARAK_TEMPEL) return setKursor({ ...dasar, x: keX(jamMulai), jam: jamMulai, tempel: "mulai" });
    if (Math.abs(x - keX(jamSelesai)) <= JARAK_TEMPEL) return setKursor({ ...dasar, x: keX(jamSelesai), jam: jamSelesai, tempel: "selesai" });
    setKursor({ ...dasar, x: keX(jam), jam, tempel: null });
  };
  const aktif = kursor !== null;
  const dalam = kursor !== null && kursor.jam >= jamMulai && kursor.jam <= jamSelesai;

  const grafik = useMemo(
    () => (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 28, left: 0, bottom: 0 }}>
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
          <ReferenceArea x1={jamMulai} x2={jamSelesai} fill="#F59E0B" fillOpacity={aktif ? 0.18 : 0.12} stroke="#F59E0B" strokeOpacity={aktif ? 0.7 : 0.35} strokeDasharray="4 4" />
          <XAxis dataKey="hour" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={fmtHour} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
          <YAxis domain={[Math.floor(min / 10) * 10, Math.ceil(maks / 10) * 10]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} width={48} label={{ value: "Watt", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 12 }} />
          <Tooltip content={<Tip />} cursor={false} />
          <ReferenceLine y={0} stroke="#94a3b8" />
          <Area type="monotone" dataKey="aki" name="Daya aki" stroke="#22C55E" strokeWidth={2.5} fill="url(#gProd)" isAnimationActive={false} connectNulls={false} />
          {adaSumber && <Area type="monotone" dataKey="sumberW" name="Sumber (INA226 #2)" stroke="#F59E0B" strokeWidth={2.5} fill="none" isAnimationActive={false} connectNulls={false} />}
          <Area type="stepAfter" dataKey="konsumsi" name="Konsumsi" stroke="#1E88E5" strokeWidth={2.5} fill="url(#gCons)" isAnimationActive={false} connectNulls={false} />
          {!demo && jamSekarang !== null && <ReferenceLine x={jamSekarang} stroke="#0B2545" strokeDasharray="4 3" label={{ value: `Sekarang ${fmtHour(jamSekarang)}`, position: "insideTopRight", fill: "#0B2545", fontSize: 11, fontWeight: 700 }} />}
          {aktif && (
            <ReferenceLine x={jamMulai} stroke="#D97706" strokeOpacity={0} label={{ value: `mulai ${fmtHour(jamMulai)}`, position: "insideBottomLeft", fill: "#B45309", fontSize: 11, fontWeight: 700 }} />
          )}
          {aktif && (
            <ReferenceLine x={jamSelesai} stroke="#D97706" strokeOpacity={0} label={{ value: `selesai ${fmtHour(jamSelesai)}`, position: "insideBottomRight", fill: "#B45309", fontSize: 11, fontWeight: 700 }} />
          )}
        </AreaChart>
      </ResponsiveContainer>
    ),
    [data, maks, min, adaSumber, demo, jamSekarang, jamMulai, jamSelesai, aktif],
  );

  return (
    <Card className="flex h-full flex-col">
      <CardTitle
        right={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
            {sumberTampil && <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-warn" />Sumber (INA226 #2)</span>}
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-ok" />Daya aki (+ mengisi / − menyuplai)</span>
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-brand" />Konsumsi</span>
            {!realtime && <span className="flex items-center gap-2 text-slate-500"><span className="h-3 w-5 rounded-sm bg-warn/25" />Jendela load shifting</span>}
            {bisaRealtime && (
              <div role="group" aria-label="Rentang grafik" className="flex rounded-xl bg-slate-100 p-1">
                {(
                  [
                    ["realtime", "Realtime (30 menit)"],
                    ["hari", "Hari ini (24 jam)"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    aria-pressed={pilihan === k}
                    onClick={() => setPilihan(k)}
                    className={cx("rounded-lg px-3 py-1 transition", pilihan === k ? "bg-white text-brand shadow-card" : "text-slate-500 hover:text-ink")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        }
      >
        Daya Aki &amp; Konsumsi <span className="ml-1 text-base font-semibold text-slate-400">· {realtime ? "langsung dari ESP32" : judulTanggal}</span>
      </CardTitle>
      {realtime ? (
        <GrafikRealtime titik={ambilTitikLangsung()} siap={sys.ready} demo={sys.sumber === "demo"} />
      ) : loading ? (
        <Skeleton className="h-72 w-full flex-1" />
      ) : (
        <>
          <div ref={kotak} className="relative h-72 w-full touch-pan-y" onPointerMove={gerak} onPointerLeave={() => setKursor(null)}>
            {grafik}
            {kursor && <GarisKursor k={kursor} dalam={dalam} rentang={`${fmtHour(jamMulai)}–${fmtHour(jamSelesai)}`} />}
            {kosong && (
              <p className="absolute inset-0 flex items-center justify-center text-center font-semibold text-slate-400">
                Belum ada riwayat alat {uji ? "" : "asli "}di tanggal ini.<br />
                {uji ? "ESP32 menulis satu baris tiap ±60 detik." : "Data uji & simulasi disembunyikan (Pengaturan → Data yang Ikut Dihitung)."}
              </p>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {demo
              ? "Mode DEMO: kurva contoh, bukan data alat."
              : request
                ? `MODE REQUEST: simulasi purwarupa 50 Wp dengan cuaca asli Dess ${hariReplay(waktu.tanggal)?.tanggalData ?? ""}, langkah 5 menit, rata-rata ${MENIT_SLOT} menit. Daya aki & konsumsi dari simulasi CSTC.`
              : sumber === "dess"
                ? `SIMULASI purwarupa 50 Wp dengan cuaca asli Dess ${tanggalData ?? ""} (tanggal ini tidak punya riwayat alat), rata-rata ${MENIT_SLOT} menit. Daya aki & konsumsi dari simulasi CSTC.`
                : `Riwayat alat (Firebase; bila kosong, salinan data langsung di browser ini; WIB), rata-rata tiap ${MENIT_SLOT} menit. Daya aki = tegangan × arus INA226 (terukur), konsumsi = rating kanal yang menyala (taksiran)${adaSumber ? ", sumber = INA226 #2 (terukur)" : ""}. Tegangan 0 V (VBS tidak terbaca) tidak dihitung. Bagian kosong = alat mati.`}
          </p>
        </>
      )}
    </Card>
  );
}

function GarisKursor({ k, dalam, rentang }: { k: Kursor; dalam: boolean; rentang: string }) {
  const keterangan = k.tempel === "mulai" ? "Mulai jendela load shifting" : k.tempel === "selesai" ? "Selesai jendela load shifting" : dalam ? `Di dalam jendela (${rentang})` : "Di luar jendela";
  // Label tidak keluar dari kotak grafik di tepi kiri/kanan
  const geser = k.x < 110 ? "0%" : k.x > k.lebar - 110 ? "-100%" : "-50%";
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      <div
        className={k.tempel ? "absolute border-l-2 border-[#D97706]" : "absolute border-l border-dashed border-slate-500"}
        style={{ left: k.x - (k.tempel ? 1 : 0), top: PLOT.atas, bottom: k.bawah }}
      />
      <div
        className={`absolute top-0 rounded-lg px-2.5 py-1 text-center whitespace-nowrap shadow-lg ${k.tempel ? "bg-[#D97706] text-white" : "bg-ink text-white"}`}
        style={{ left: k.x, transform: `translateX(${geser})` }}
      >
        <p className="text-sm font-extrabold tabular-nums">{fmtHour(k.jam)} WIB</p>
        <p className={`text-[11px] font-semibold ${k.tempel ? "text-white" : dalam ? "text-amber-300" : "text-slate-300"}`}>{keterangan}</p>
      </div>
    </div>
  );
}

const JENDELA_REALTIME_MS = 30 * 60_000;

/** Unduh semua telemetri asli sejak halaman dibuka (SPEC 7.33): INA226, PZEM-004T, SoC, INA226 #2, relai. */
export function TombolUnduhRekaman() {
  useJam(); // perbarui jumlah baris tiap detik
  const r = ambilRekaman();
  return (
    <button
      className={cx(btnGhost, "shrink-0 px-3 py-1.5 text-sm")}
      disabled={!r.length}
      onClick={() => unduhTeks(`data-lsh-a02-${tanggalWIB(sekarang())}-${fmtClock(sekarang()).replace(":", "")}.csv`, csvRekaman())}
      title="Tegangan, arus, daya aki (INA226), SoC, PZEM-004T (V, W, kWh, PF), sumber INA226 #2 bila ada, status relai"
    >
      <Download className="h-4 w-4" /> Unduh CSV ({r.length.toLocaleString("id-ID")} baris{r.length ? ` sejak ${fmtClock(r[0].t.ts)}` : ""})
    </button>
  );
}

/** Grafik realtime (SPEC 7.23): telemetri MQTT ESP32 sampai 30 menit terakhir, bergeser tiap detik. Tanpa taksiran rating. */
function GrafikRealtime({ titik, siap, demo }: { titik: TitikLangsung[]; siap: boolean; demo: boolean }) {
  const now = useJam();
  const akhir = Math.max(now, titik[titik.length - 1]?.ts ?? 0);
  // Rentang mengikuti lama data: minimal 2 menit, melebar sampai 30 menit (garis langsung terlihat sejak halaman dibuka)
  const pertama = titik.find((x) => x.ts >= akhir - JENDELA_REALTIME_MS)?.ts ?? akhir;
  const awal = Math.min(akhir - 2 * 60_000, Math.max(akhir - JENDELA_REALTIME_MS, pertama));
  const data = titik.filter((x) => x.ts >= awal);
  const adaBeban = data.some((x) => x.beban !== null);
  const adaSumber = data.some((x) => x.sumberW !== null);
  // SPEC 7.30: daya aki hanya bila tegangan terbaca wajar (≥ 5 V)
  const dayaAki = (x: TitikLangsung) => (x.v >= TEGANGAN_SENSOR_MIN_V ? Math.round(x.v * x.i * 10) / 10 : null);
  const maks = Math.max(60, ...data.map((x) => Math.max(dayaAki(x) ?? 0, x.beban ?? 0, x.sumberW ?? 0)));
  const min = Math.min(0, ...data.map((x) => dayaAki(x) ?? 0));
  const langkah = akhir - awal <= 5 * 60_000 ? 60_000 : akhir - awal <= 15 * 60_000 ? 180_000 : 300_000;
  const ticks = Array.from({ length: 12 }, (_, k) => Math.ceil(awal / langkah) * langkah + k * langkah).filter((x) => x <= akhir);
  const terakhir = data[data.length - 1];

  if (!siap) return <Skeleton className="h-72 w-full flex-1" />;
  return (
    <>
      <div className="relative h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 28, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="ts" type="number" domain={[awal, akhir]} ticks={ticks} tickFormatter={(x: number) => fmtClock(x)} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} allowDataOverflow />
            <YAxis domain={[Math.floor(min / 10) * 10, Math.ceil(maks / 10) * 10]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} width={48} label={{ value: "Watt", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 12 }} />
            <Tooltip
              formatter={(v, n) => [v === null ? "—" : `${String(Math.round(Number(v) * 10) / 10).replace(".", ",")} W`, n === "aki" ? "Daya aki" : n === "sumber" ? "Sumber (INA226 #2)" : "Konsumsi"]}
              labelFormatter={(x) => `${fmtClockDetik(Number(x))} WIB`}
            />
            <ReferenceLine y={0} stroke="#94a3b8" />
            <Line dataKey={dayaAki} name="aki" stroke="#22C55E" strokeWidth={2.5} dot={false} isAnimationActive={false} />
            {adaSumber && <Line dataKey="sumberW" name="sumber" stroke="#F59E0B" strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls={false} />}
            <Line dataKey="beban" name="beban" stroke="#1E88E5" strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls={false} type="stepAfter" />
          </LineChart>
        </ResponsiveContainer>
        {!data.length && (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center font-semibold text-slate-400">Menunggu telemetri ESP32 (tiap ±2 detik)…</p>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-start gap-3">
      <p className="min-w-[16rem] flex-1 text-xs text-slate-400">
        {demo ? "Mode DEMO: data tiruan. " : ""}Realtime dari ESP32 lewat MQTT tiap ±2 detik, 30 menit terakhir (sejak halaman ini dibuka). Daya aki = tegangan ×
        arus INA226 (+ mengisi, − menyuplai), konsumsi = daya AC PZEM-004T{adaBeban ? "" : " (belum terbaca, garis biru muncul begitu PZEM terbaca)"}
        {adaSumber ? ", sumber = daya keluaran SCC/charger INA226 #2" : ""}.
        {terakhir && ` Terakhir ${fmtClockDetik(terakhir.ts)}: daya aki ${fmt(terakhir.v * terakhir.i, 1)} W, konsumsi ${terakhir.beban === null ? "—" : fmt(terakhir.beban, 1)} W.`}
      </p>
      <TombolUnduhRekaman />
      </div>
    </>
  );
}
