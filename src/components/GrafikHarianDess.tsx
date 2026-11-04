/**
 * Demo "cara kerja alat" (SPEC 7.48, 7.50, 7.55): grafik Produksi PV, Beban & Baterai dalam SKALA PURWARUPA dari satu hari
 * data TERUKUR inverter rumah Dess (per 5 menit, ÷ 99), diputar 00.00 → 23.55 (tidak mengikuti jam asli) seperti dashboard
 * HTML rujukan Aisya. Aki purwarupa & keputusan relai mengikuti rumus dan logika firmware (`services/demoFirmware.ts`);
 * saat "Kendalikan relai nyata" aktif, relai CH1–CH3 dinyalakan/dimatikan bergantian lewat perintah MQTT.
 * Tanpa sumbu ganda: daya (W) dan SoC aki (%) di dua grafik dengan sumbu waktu sejajar.
 */
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Power, RotateCcw } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHANNEL_IDS, CHANNEL_META, fmt, fmtInt, type SystemState } from "../services/dataService";
import { muatProfil } from "../services/hariDess";
import { SKALA, aturKurvaHari, teksJam } from "../services/simulasiBeban";
import { useAkses } from "../services/sesi";
import {
  FW,
  KECEPATAN_DEMO,
  LANGKAH_MENIT,
  aturKecepatanDemo,
  aturTimeline,
  hentikanRelaiDemo,
  jedaDemo,
  keLangkah,
  mulaiRelaiDemo,
  putarDemo,
  simulasikanHari,
  tutupDemo,
  useDemo,
  type HariDess,
  type LangkahDemo,
} from "../services/demoFirmware";
import { Card, CardTitle, Skeleton, btnGhost, btnPrimary, cx } from "./ui";

const PV = "#CA8A04";
const BEBAN = "#1E88E5";
const SHIFT = "#C2410C";
const AKI = "#15803D";
const PANEL_WP = 4950;
const V_PENUH_DESS = 52.3;

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglPanjang = (t: string) => `${Number(t.slice(8, 10))} ${NAMA_BULAN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}`;
const deret = (s: string, bagi = 1) => s.split(";").map((x) => (x === "" ? null : Number(x) / bagi));

function bacaCsv(teks: string) {
  const [, ...baris] = teks.trim().split(/\r?\n/);
  const m = new Map<string, HariDess>();
  for (const b of baris) {
    const [t, pv, beban, v] = b.split(",");
    m.set(t, { pv: deret(pv), beban: deret(beban), v: deret(v, 100) });
  }
  return m;
}
let janji: Promise<Map<string, HariDess>> | null = null;
const muatHari = () => (janji ??= import("../../data/dess-harian-5menit.csv?raw").then((m) => bacaCsv(m.default)));
/** Hari yang aki rumah Dess-nya pernah penuh di siang hari (ada PV terbuang) */
const adaPenuh = (h: HariDess) => h.v.some((v, s) => v !== null && v >= V_PENUH_DESS && (h.pv[s] ?? 0) > 50);

type Titik = LangkahDemo & { jam: number; atas: number | null };

/** Legenda mengikuti urutan garis (bawaan Recharts: abjad) */
const URUTAN = ["pv", "potensi", "beban", "atas"];
const urutLegenda = (x: { dataKey?: unknown }) => URUTAN.indexOf(String(x.dataKey));
const sumbu = { tick: { fontSize: 12, fill: "#64748b" }, tickLine: false } as const;
const TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const jamTeks = (j: number) => (j >= 24 ? "24.00" : teksJam(Math.round(j * 60)));
const w1 = (x: number | null) => (x === null ? "—" : `${fmt(x, 1)} W`);

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Titik }[] }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl tabular-nums">
      <p className="mb-1 font-bold">
        {teksJam(d.menit)}–{teksJam(d.menit + LANGKAH_MENIT)}
        {d.penuh ? " · aki PENUH" : ""}
      </p>
      <p>Produksi PV: <b>{w1(d.pv)}</b></p>
      <p>Beban rumah: <b>{w1(d.beban)}</b></p>
      <p>Load shifting: <b>{w1(d.flex)}</b> {CHANNEL_IDS.filter((k) => d.on[k]).map((k) => CHANNEL_META[k].short).join(" + ")}</p>
      <p>SoC aki: <b>{fmt(d.soc, 1)} %</b> · {fmt(d.v, 2)} V · {d.i >= 0 ? "+" : ""}{fmt(d.i, 2)} A</p>
      {d.terbuang > 0.05 && <p>PV terbuang: <b>{w1(d.terbuang)}</b></p>}
    </div>
  );
}

export function GrafikHarianDess({ sys }: { sys: SystemState }) {
  const { bisaKontrol } = useAkses();
  const demo = useDemo();
  const [hari, setHari] = useState<Map<string, HariDess> | null>(null);
  const [potensiPada, setPotensiPada] = useState<((ts: number) => number) | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  useEffect(() => {
    let hidup = true;
    Promise.all([muatHari(), muatProfil()]).then(([h, { inti, profil }]) => {
      if (!hidup) return;
      setHari(h);
      setPotensiPada(() => (ts: number) => inti.dayaPanel(profil, ts, PANEL_WP).pv);
    });
    return () => {
      hidup = false;
    };
  }, []);
  // Meninggalkan halaman: pemutar berhenti, relai kembali AUTO, jam simulasi kembali ke jam asli
  useEffect(() => () => tutupDemo(), []);

  const daftar = useMemo(() => (hari ? [...hari.keys()].sort() : []), [hari]);
  const hariPenuh = useMemo(() => new Set(hari ? daftar.filter((t) => adaPenuh(hari.get(t)!)) : []), [hari, daftar]);
  const urut = sys.priority.length ? sys.priority : CHANNEL_IDS;
  const opsi = useMemo(() => ({ prioritas: urut, floatV: sys.settings.floatV, waitSec: sys.settings.waitSec }), [urut.join(), sys.settings.floatV, sys.settings.waitSec]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tanggal bawaan: hari TERBARU yang di simulasi memang menyalakan beban (supaya demo langsung terlihat)
  useEffect(() => {
    if (!hari || !potensiPada || tanggal) return;
    const calon = [...hariPenuh].sort().reverse();
    const pilih = calon.find((t) => simulasikanHari(hari.get(t)!, t, potensiPada, opsi).some((l) => l.flex > 0)) ?? daftar.at(-1) ?? null;
    setTanggal(pilih);
  }, [hari, potensiPada, hariPenuh, daftar, opsi, tanggal]);

  const timeline = useMemo(
    () => (hari && tanggal && potensiPada && hari.get(tanggal) ? simulasikanHari(hari.get(tanggal)!, tanggal, potensiPada, opsi) : []),
    [hari, tanggal, potensiPada, opsi],
  );
  useEffect(() => {
    aturTimeline(timeline);
    if (hari && tanggal && hari.get(tanggal)) aturKurvaHari(tanggal, hari.get(tanggal)!.beban);
  }, [timeline, hari, tanggal]);

  const titik: Titik[] = useMemo(() => timeline.map((l) => ({ ...l, jam: (l.menit + LANGKAH_MENIT / 2) / 60, atas: l.beban === null ? null : l.beban + l.flex })), [timeline]);
  const kini = titik[Math.min(demo.idx, titik.length - 1)];
  // Sumbu daya: minimal 50 W (panel 50 Wp), naik bila beban + relai lebih besar
  const atasW = Math.max(50, Math.ceil(Math.max(0, ...titik.map((d) => d.atas ?? 0)) / 12.5) * 12.5);
  const jamKursor = kini ? kini.menit / 60 : 0;
  const areaPenuh = useMemo(() => {
    const r: [number, number][] = [];
    titik.forEach((d) => {
      const a = d.menit / 60;
      const b = a + LANGKAH_MENIT / 60;
      if (!d.penuh) return;
      if (r.length && Math.abs(r[r.length - 1][1] - a) < 1e-6) r[r.length - 1][1] = b;
      else r.push([a, b]);
    });
    return r;
  }, [titik]);
  const wh = (f: (d: Titik) => number | null) => titik.reduce((a, d) => a + (f(d) ?? 0), 0) * (LANGKAH_MENIT / 60);
  const ringkas = titik.length
    ? {
        pv: wh((d) => d.tersedia),
        beban: wh((d) => d.beban),
        diserap: wh((d) => d.flex),
        terbuang: wh((d) => d.terbuang),
        jamPenuh: (titik.filter((d) => d.penuh).length * LANGKAH_MENIT) / 60,
        nyala: titik.reduce((a, d) => a + d.kejadian.filter((k) => k.on).length, 0),
      }
    : null;
  // Kejadian relai sampai jam sekarang (terbaru di atas)
  const kejadian = useMemo(
    () =>
      titik
        .slice(0, demo.idx + 1)
        .flatMap((d) => d.kejadian.map((k) => ({ ...k, menit: d.menit })))
        .reverse()
        .slice(0, 6),
    [titik, demo.idx],
  );
  const geser = (n: number) => {
    if (!tanggal) return;
    const i = daftar.indexOf(tanggal) + n;
    if (i >= 0 && i < daftar.length) setTanggal(daftar[i]);
  };
  const bisaRelai = bisaKontrol && sys.online && sys.sumber !== "firebase";

  return (
    <Card>
      <CardTitle
        right={
          <div className="flex items-center gap-1">
            <button aria-label="Hari sebelumnya" className="rounded-md p-1.5 hover:bg-slate-100 disabled:opacity-40" disabled={!tanggal || daftar.indexOf(tanggal) <= 0} onClick={() => geser(-1)}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <select aria-label="Tanggal data Dess" value={tanggal ?? ""} onChange={(e) => setTanggal(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold">
              {[...daftar].reverse().map((t) => (
                <option key={t} value={t}>
                  {tglPanjang(t)}
                  {hariPenuh.has(t) ? " · aki penuh" : ""}
                </option>
              ))}
            </select>
            <button aria-label="Hari berikutnya" className="rounded-md p-1.5 hover:bg-slate-100 disabled:opacity-40" disabled={!tanggal || daftar.indexOf(tanggal) >= daftar.length - 1} onClick={() => geser(1)}>
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        }
      >
        Simulasi Cara Kerja Alat: PV, Beban &amp; Baterai (skala purwarupa)
      </CardTitle>
      <p className="-mt-2 mb-3 text-sm text-slate-500">
        <b className="text-ink">Data terukur</b> inverter rumah Dess (PLTS atap 4,95 kWp), {tanggal ? tglPanjang(tanggal) : "…"}, tiap 5 menit, <b>dibagi {SKALA}</b> ke
        purwarupa 50 Wp. Aki purwarupa 12 V {FW.kapasitasAh} Ah dihitung dengan rumus SoC firmware, dan relai mengikuti <b>logika firmware</b>: beban (
        {urut.map((k) => `${CHANNEL_META[k].short} ${CHANNEL_META[k].watt} W`).join(" → ")}) dinyalakan satu per satu saat aki PENUH dan tegangan ≥{" "}
        {fmt(sys.settings.floatV - 0.1, 1)} V, dilepas saat SoC &lt; {FW.batasLepasSoc} % atau tegangan &lt; {fmt(FW.teganganAman, 1)} V. Jam simulasi berjalan
        00.00 → 23.55, tidak mengikuti jam asli.
      </p>

      {/* Pemutar (SPEC 7.55) */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className={cx(btnPrimary, "px-3 py-1.5")} onClick={demo.main ? jedaDemo : putarDemo} disabled={!titik.length} aria-label={demo.main ? "Jeda" : "Putar"}>
          {demo.main ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {demo.main ? "Jeda" : "Putar"}
        </button>
        <button className={cx(btnGhost, "px-3 py-1.5")} onClick={() => keLangkah(0)} disabled={!titik.length} aria-label="Kembali ke pukul 00.00">
          <RotateCcw className="h-4 w-4" /> 00.00
        </button>
        <span className="px-1 text-sm font-bold text-slate-600">
          Jam simulasi <span className="text-lg text-ink tabular-nums">{kini ? teksJam(kini.menit) : "—"}</span>
          {demo.siklus > 0 && <span className="ml-1 text-xs text-slate-500">(hari ke-{demo.siklus + 1})</span>}
        </span>
        <div className="flex divide-x divide-slate-300 overflow-hidden rounded-md border border-slate-300" role="radiogroup" aria-label="Kecepatan simulasi">
          {KECEPATAN_DEMO.map((x) => (
            <button
              key={x}
              role="radio"
              aria-checked={demo.percepat === x}
              onClick={() => aturKecepatanDemo(x)}
              className={cx("px-2.5 py-1.5 text-sm font-bold tabular-nums", demo.percepat === x ? "bg-ink text-white" : "bg-white text-slate-600 hover:bg-slate-100")}
            >
              {x}×
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">1× = 5 menit simulasi tiap 4 detik · {demo.percepat}× = 1 hari ±{fmt((288 * 4) / demo.percepat / 60, 1)} menit</span>
      </div>
      <input
        type="range"
        min={0}
        max={Math.max(0, titik.length - 1)}
        value={demo.idx}
        onChange={(e) => keLangkah(Number(e.target.value))}
        disabled={demo.main}
        className="mb-3 w-full accent-brand disabled:opacity-50"
        aria-label="Geser jam simulasi"
      />
      <div className={cx("mb-4 flex flex-wrap items-center gap-3 rounded-md border px-3 py-2 text-sm", demo.relai ? "border-ok bg-ok/10" : "border-slate-300 bg-slate-50")}>
        <Power className={cx("h-4 w-4 shrink-0", demo.relai ? "text-ok" : "text-slate-500")} />
        <span className="flex-1">
          {demo.relai ? (
            <>
              <b className="text-ink">Relai nyata mengikuti simulasi</b>: setiap kali relai di simulasi berubah, perintah MQTT dikirim bergantian ke CH1–CH3 (MANUAL
              ON/OFF, paling cepat 1 perintah per kanal tiap 1,5 detik).
            </>
          ) : (
            <>
              Hanya tampilan. Tekan <b>Kendalikan relai nyata</b> supaya relai CH1–CH3 di alat ikut menyala/mati sesuai simulasi (semua kanal jadi MANUAL; kembali AUTO
              saat dihentikan atau halaman ditinggalkan).
            </>
          )}
        </span>
        {demo.relai ? (
          <button className={cx(btnPrimary, "bg-danger px-3 py-1.5 hover:bg-[#c81e1e]")} onClick={hentikanRelaiDemo}>
            Hentikan &amp; kembali AUTO
          </button>
        ) : (
          <button className={cx(btnPrimary, "px-3 py-1.5")} onClick={mulaiRelaiDemo} disabled={!bisaRelai || !titik.length} title={!bisaRelai ? "Perlu akun admin/anggota dan alat online lewat MQTT" : undefined}>
            Kendalikan relai nyata
          </button>
        )}
      </div>

      {!titik.length ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={titik} margin={{ top: 6, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                {areaPenuh.map(([a, b]) => (
                  <ReferenceArea key={a} x1={a} x2={b} fill="#15803D" fillOpacity={0.06} ifOverflow="hidden" />
                ))}
                <XAxis dataKey="jam" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={jamTeks} {...sumbu} />
                <YAxis width={52} domain={[0, atasW]} ticks={Array.from({ length: atasW / 12.5 + 1 }, (_, n) => n * 12.5)} tickFormatter={(x: number) => fmt(x, x % 1 ? 1 : 0)} {...sumbu} axisLine={false} />
                <Tooltip content={<Tip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                <Legend verticalAlign="top" align="right" height={30} iconType="plainline" itemSorter={urutLegenda} wrapperStyle={{ fontSize: 12 }} />
                <Area dataKey="beban" stackId="s" stroke="none" fill="transparent" legendType="none" isAnimationActive={false} activeDot={false} />
                <Area dataKey="flex" stackId="s" stroke="none" fill={SHIFT} fillOpacity={0.22} legendType="none" isAnimationActive={false} activeDot={false} />
                <Line dataKey="potensi" name="Potensi PV (langit cerah × indeks awan)" stroke={PV} strokeOpacity={0.55} strokeWidth={1.25} strokeDasharray="2 4" dot={false} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="pv" name="Produksi PV (terukur)" stroke={PV} strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="beban" name="Beban rumah (AC output)" stroke={BEBAN} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="atas" name="Load shifting (beban + relai)" stroke={SHIFT} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls={false} />
                <ReferenceLine x={jamKursor} stroke="#64748b" strokeWidth={1.5} strokeDasharray="4 4" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 ml-[52px] text-sm font-bold">Baterai purwarupa: SoC (%) · garis {FW.batasLepasSoc} % = batas lepas beban</p>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={titik} margin={{ top: 6, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                {areaPenuh.map(([a, b]) => (
                  <ReferenceArea key={a} x1={a} x2={b} fill="#15803D" fillOpacity={0.06} ifOverflow="hidden" />
                ))}
                <XAxis dataKey="jam" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={jamTeks} {...sumbu} />
                <YAxis width={52} domain={[40, 100]} ticks={[40, 60, 80, 100]} interval={0} {...sumbu} axisLine={false} />
                <Tooltip content={<Tip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                <ReferenceLine y={FW.batasLepasSoc} stroke={SHIFT} strokeDasharray="4 4" />
                <ReferenceLine x={jamKursor} stroke="#64748b" strokeWidth={1.5} strokeDasharray="4 4" />
                <Line dataKey="soc" name="SoC" stroke={AKI} strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {kini && (
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-sm text-slate-500 tabular-nums">
              <span>Waktu: <b className="text-ink">{teksJam(kini.menit)}</b></span>
              <span>PV: <b className="text-ink">{w1(kini.tersedia)}</b></span>
              <span>Beban rumah: <b className="text-ink">{w1(kini.beban)}</b></span>
              <span>Load shifting: <b className="text-ink">{w1(kini.flex)}</b></span>
              <span>Aki: <b className="text-ink">{fmt(kini.soc, 1)} %</b> · {fmt(kini.v, 2)} V · {kini.i >= 0 ? "+" : ""}{fmt(kini.i, 2)} A{kini.penuh ? " · PENUH" : ""}</span>
              <span>
                Relai simulasi:{" "}
                {CHANNEL_IDS.map((k) => (
                  <b key={k} className={cx("ml-1", kini.on[k] ? "text-ok" : "text-slate-400")}>
                    {CHANNEL_META[k].code} {kini.on[k] ? "ON" : "OFF"}
                  </b>
                ))}
              </span>
              {demo.relai && (
                <span>
                  Relai nyata:{" "}
                  {CHANNEL_IDS.map((k) => (
                    <b key={k} className={cx("ml-1", sys.status[k].on ? "text-ok" : "text-slate-400")}>
                      {CHANNEL_META[k].code} {sys.status[k].on ? "ON" : "OFF"}
                    </b>
                  ))}
                </span>
              )}
            </div>
          )}

          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.2fr]">
            {ringkas && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ["PV dipakai purwarupa", `${fmtInt(ringkas.pv)} Wh`],
                  ["Beban rumah", `${fmtInt(ringkas.beban)} Wh`],
                  ["Aki PENUH", `${fmt(ringkas.jamPenuh, 1)} jam · ${ringkas.nyala}× relai menyala`],
                  ["Dialihkan ke relai", `${fmtInt(ringkas.diserap)} Wh · sisa terbuang ${fmtInt(ringkas.terbuang)} Wh`],
                ].map(([j, n]) => (
                  <div key={j} className="rounded-md bg-slate-50 px-3 py-2">
                    <p className="eyebrow text-slate-500">{j}</p>
                    <p className="font-bold">{n}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="text-sm">
              <p className="mb-1 font-bold">Keputusan relai (logika firmware)</p>
              {kejadian.length ? (
                <ul className="divide-y divide-slate-100">
                  {kejadian.map((k, n) => (
                    <li key={`${k.menit}-${k.ch}-${n}`} className="flex gap-2 py-1">
                      <span className="w-12 shrink-0 font-semibold tabular-nums">{teksJam(k.menit)}</span>
                      <b className={k.on ? "text-ok" : "text-slate-600"}>
                        {CHANNEL_META[k.ch].code} {CHANNEL_META[k.ch].short} {k.on ? "ON" : "OFF"}
                      </b>
                      <span className="text-slate-500">· {k.alasan}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500">Belum ada perubahan relai sampai jam ini.</p>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Semua daya = data rumah ÷ {SKALA}. PV yang dipakai purwarupa = PV terukur, atau potensi PV (daya langit cerah bulan itu × indeks awan hari itu) saat aki
            rumah Dess penuh dan PV-nya dibatasi inverter. Aki: SoC = Ah tersisa ÷ {FW.kapasitasAh} Ah; mengisi × {fmt(FW.efisiensiCas, 2)}, membuang dikoreksi
            Peukert {fmt(FW.peukert, 2)}; PENUH saat tegangan float tertahan dan arus ≤ {fmt(FW.arusEkorA, 2)} A. Arsir hijau = aki purwarupa PENUH. SoC pukul 00.00
            dipilih supaya hari berulang (SoC akhir ≈ awal).
          </p>
        </>
      )}
    </Card>
  );
}
