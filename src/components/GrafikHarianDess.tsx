/**
 * Grafik "Produksi PV, Beban & Baterai" per hari dalam SKALA PURWARUPA (SPEC 7.48, 7.50), gaya mengikuti dashboard ARIMA
 * kiriman Aisya, tanpa garis ramalan (algoritma LSH tidak memakai prediksi): garis = data TERUKUR inverter rumah Dess per 10 menit (data/dess-harian-10menit.csv)
 * ÷ 99 (rasio panel 4.950 Wp : 50 Wp), bawaan hari terbaru. "Load shifting" = simulasi beban LSH (CH1 25 W, CH2 25 W,
 * CH3 10 W) yang menyerap PV terbuang saat aki rumah penuh. PV terbuang = potensi PV (langit cerah bulan itu × indeks
 * awan hari itu, diisi dari jam sekitarnya saat aki penuh; sama dengan simulator purwarupa) − PV terukur.
 * Beban rumah hari terpilih juga dipakai meter Simulasi Beban (`aturKurvaHari`), menggantikan grafik profil tiruan.
 * Tidak ada sumbu ganda: daya (W) dan daya aki (W) digambar di dua grafik yang sumbu waktunya sejajar.
 */
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHANNEL_META, fmt, fmtInt, type ChannelId } from "../services/dataService";
import { muatProfil } from "../services/hariDess";
import { KECEPATAN, SKALA, aturKecepatan, aturKurvaHari, keJamAsli, menitSekarang, teksJam, type KeadaanSim } from "../services/simulasiBeban";
import { Card, CardTitle, Skeleton, cx } from "./ui";

const PV = "#CA8A04";
const BEBAN = "#1E88E5";
const SHIFT = "#C2410C";
const AKI = "#15803D";
const N_SLOT = 144;
const SLOT_MENIT = 10;
/** SPEC 5.3: aki LFP rumah penuh ±52,5 V; ≥ 52,3 V di siang hari = inverter mulai membatasi PV (energi terbuang) */
const V_PENUH = 52.3;
const PANEL_WP = 4950;
const JEDA_SLOT = 2;

type Hari = { pv: (number | null)[]; beban: (number | null)[]; v: (number | null)[]; aki: (number | null)[] };
const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglPanjang = (t: string) => `${Number(t.slice(8, 10))} ${NAMA_BULAN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}`;
const deret = (s: string, bagi = 1) => s.split(";").map((x) => (x === "" ? null : Number(x) / bagi));

function bacaCsv(teks: string) {
  const [, ...baris] = teks.trim().split(/\r?\n/);
  const m = new Map<string, Hari>();
  for (const b of baris) {
    const [t, pv, beban, v, aki] = b.split(",");
    m.set(t, { pv: deret(pv), beban: deret(beban), v: deret(v, 100), aki: deret(aki) });
  }
  return m;
}
let janji: Promise<Map<string, Hari>> | null = null;
const muatHari = () => (janji ??= import("../../data/dess-harian-10menit.csv?raw").then((m) => bacaCsv(m.default)));

interface Titik {
  jam: number;
  pv: number | null;
  beban: number | null;
  flex: number;
  /** beban rumah + load shifting (garis oranye putus-putus) */
  atas: number | null;
  potensi: number | null;
  terbuang: number;
  v: number | null;
  aki: number | null;
  penuh: boolean;
}

/**
 * Load shifting skala rumah: saat aki penuh, tiap 10 menit nyalakan 1 beban, yaitu prioritas tertinggi yang masih muat
 * dalam PV terbuang (yang terlalu besar dilewati); bila total tidak muat / aki tidak penuh, lepas 1 beban prioritas
 * terendah per 10 menit.
 */
function susun(h: Hari, tanggal: string, potensiPada: (ts: number) => number, prioritas: ChannelId[]): Titik[] {
  const awal = Date.parse(`${tanggal}T00:00:00+07:00`);
  const on: ChannelId[] = [];
  /** slot terakhir tiap beban berubah; beban baru boleh berubah lagi setelah JEDA_SLOT (20 menit, lindungi relai) */
  const ubah: Partial<Record<ChannelId, number>> = {};
  const boleh = (k: ChannelId, s: number) => s - (ubah[k] ?? -99) >= JEDA_SLOT;
  const watt = (k: ChannelId) => CHANNEL_META[k].watt * SKALA;
  return Array.from({ length: N_SLOT }, (_, s) => {
    const pv = h.pv[s];
    const v = h.v[s];
    const penuh = v !== null && v >= V_PENUH && (pv ?? 0) > 50;
    const potensi = Math.min(PANEL_WP, potensiPada(awal + (s * SLOT_MENIT + SLOT_MENIT / 2) * 60_000));
    const terbuang = penuh && pv !== null ? Math.max(0, potensi - pv) : 0;
    const jumlah = () => on.reduce((a, k) => a + watt(k), 0);
    // Beban prioritas tertinggi yang belum menyala dan MASIH MUAT di PV terbuang (beban besar yang tidak muat dilewati)
    const berikut = prioritas.find((k) => !on.includes(k) && jumlah() + watt(k) <= terbuang && boleh(k, s));
    const korban = [...prioritas].reverse().find((k) => on.includes(k));
    if (korban && (!penuh || jumlah() > terbuang)) {
      // lepas beban prioritas terendah yang sedang menyala (aki tidak penuh: langsung; tidak muat: setelah jeda)
      if (!penuh || boleh(korban, s)) {
        on.splice(on.indexOf(korban), 1);
        ubah[korban] = s;
      }
    } else if (penuh && berikut) {
      on.push(berikut);
      ubah[berikut] = s;
    }
    // Tampil dalam skala purwarupa: W rumah ÷ 99; beban fleksibel = rating relai asli (25/25/10 W)
    const kecil = (x: number | null) => (x === null ? null : x / SKALA);
    const flex = jumlah() / SKALA;
    const beban = kecil(h.beban[s]);
    return {
      jam: (s * SLOT_MENIT + SLOT_MENIT / 2) / 60,
      pv: kecil(pv),
      beban,
      flex,
      atas: beban === null ? null : beban + flex,
      potensi: (pv ?? 0) > 0 || potensi > 0 ? potensi / SKALA : null,
      terbuang: terbuang / SKALA,
      v,
      aki: kecil(h.aki[s]),
      penuh,
    };
  });
}

/** Legenda mengikuti urutan garis (bawaan Recharts: abjad) */
const URUTAN = ["pv", "potensi", "beban", "atas"];
const urutLegenda = (x: { dataKey?: unknown }) => URUTAN.indexOf(String(x.dataKey));
/** Hari yang punya aki penuh di siang hari (ada PV terbuang yang bisa dialihkan) */
const adaPenuh = (h: Hari) => h.v.some((v, s) => v !== null && v >= V_PENUH && (h.pv[s] ?? 0) > 50);
const sumbu = { tick: { fontSize: 12, fill: "#64748b" }, tickLine: false } as const;
const TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const jamTeks = (j: number) => (j >= 24 ? "24.00" : teksJam(Math.round(j * 60)));
/** "12,3 W" (skala purwarupa) */
const w1 = (x: number | null) => (x === null ? "—" : `${fmt(x, 1)} W`);

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Titik }[] }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  const mulai = Math.round((d.jam - SLOT_MENIT / 120) * 60);
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl tabular-nums">
      <p className="mb-1 font-bold">
        {teksJam(mulai)}–{teksJam(mulai + SLOT_MENIT)} WIB{d.penuh ? " · aki penuh" : ""}
      </p>
      <p>Produksi PV: <b>{w1(d.pv)}</b></p>
      <p>Beban rumah: <b>{w1(d.beban)}</b></p>
      <p>Load shifting: <b>{w1(d.flex)}</b></p>
      {d.penuh && <p>PV terbuang: <b>{w1(d.terbuang)}</b></p>}
      <p>Daya aki: <b>{d.aki === null ? "—" : `${d.aki >= 0 ? "+" : ""}${w1(d.aki)}`}</b></p>
      <p className="text-xs text-slate-300">Tegangan aki rumah {d.v === null ? "—" : `${fmt(d.v, 2)} V`} (penanda aki penuh)</p>
    </div>
  );
}

export function GrafikHarianDess({ sim, prioritas }: { sim: KeadaanSim; prioritas: ChannelId[] }) {
  const [hari, setHari] = useState<Map<string, Hari> | null>(null);
  const [potensiPada, setPotensiPada] = useState<((ts: number) => number) | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  useEffect(() => {
    let hidup = true;
    Promise.all([muatHari(), muatProfil()]).then(([h, { inti, profil }]) => {
      if (!hidup) return;
      setHari(h);
      setPotensiPada(() => (ts: number) => inti.dayaPanel(profil, ts, PANEL_WP).pv);
      setTanggal((t) => t ?? [...h.keys()].sort().at(-1) ?? null);
    });
    return () => {
      hidup = false;
    };
  }, []);

  const daftar = useMemo(() => (hari ? [...hari.keys()].sort() : []), [hari]);
  // SPEC 7.50: meter Simulasi Beban memakai beban rumah terukur hari ini (W rumah) pada jam profil
  useEffect(() => {
    if (hari && tanggal && hari.get(tanggal)) aturKurvaHari(tanggal, hari.get(tanggal)!.beban);
  }, [hari, tanggal]);
  const hariPenuh = useMemo(() => new Set(hari ? daftar.filter((t) => adaPenuh(hari.get(t)!)) : []), [hari, daftar]);
  const penuhTerakhir = useMemo(() => [...hariPenuh].sort().at(-1) ?? null, [hariPenuh]);
  const urut = prioritas.length ? prioritas : (["ch1", "ch2", "ch3"] as ChannelId[]);
  const titik = useMemo(
    () => (hari && tanggal && potensiPada && hari.get(tanggal) ? susun(hari.get(tanggal)!, tanggal, potensiPada, urut) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hari, tanggal, potensiPada, urut.join()],
  );
  const wh = (f: (d: Titik) => number | null) => titik.reduce((a, d) => a + (f(d) ?? 0), 0) * (SLOT_MENIT / 60);
  const ringkas = titik.length
    ? { pv: wh((d) => d.pv), beban: wh((d) => d.beban), terbuang: wh((d) => d.terbuang), diserap: wh((d) => d.flex), jamPenuh: titik.filter((d) => d.penuh).length * (SLOT_MENIT / 60) }
    : null;
  const akiMaks = Math.max(5, ...titik.map((d) => Math.abs(d.aki ?? 0)));
  const batasAki = Math.ceil(akiMaks / 5) * 5;

  // Garis waktu = jam profil Simulasi Beban (ikut kecepatan 1–16×), nilai di bawah grafik = slot jam itu
  const menit = menitSekarang();
  const jamKursor = menit / 60;
  const kini = titik[Math.min(N_SLOT - 1, Math.floor(menit / SLOT_MENIT))];
  const geser = (n: number) => {
    if (!tanggal) return;
    const i = daftar.indexOf(tanggal) + n;
    if (i >= 0 && i < daftar.length) setTanggal(daftar[i]);
  };
  const areaPenuh = useMemo(() => {
    const r: [number, number][] = [];
    titik.forEach((d, i) => {
      const a = (i * SLOT_MENIT) / 60;
      const b = a + SLOT_MENIT / 60;
      if (!d.penuh) return;
      if (r.length && Math.abs(r[r.length - 1][1] - a) < 1e-6) r[r.length - 1][1] = b;
      else r.push([a, b]);
    });
    return r;
  }, [titik]);

  return (
    <Card>
      <CardTitle
        right={
          <div className="flex items-center gap-1">
            <button aria-label="Hari sebelumnya" className="rounded-md p-1.5 hover:bg-slate-100 disabled:opacity-40" disabled={!tanggal || daftar.indexOf(tanggal) <= 0} onClick={() => geser(-1)}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <select
              aria-label="Tanggal data Dess"
              value={tanggal ?? ""}
              onChange={(e) => setTanggal(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold"
            >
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
        Produksi PV, Beban &amp; Baterai (skala purwarupa)
      </CardTitle>
      <p className="-mt-2 mb-3 text-sm text-slate-500">
        <b className="text-ink">Data terukur</b> inverter rumah Dess (PLTS atap 4,95 kWp), {tanggal ? tglPanjang(tanggal) : "…"}, rata-rata tiap 10 menit
        {tanggal === daftar.at(-1) ? " (data terbaru)" : ""}, <b>dibagi {SKALA}</b> ke skala purwarupa 50 Wp. <b>Load shifting</b> (oranye putus-putus) = beban
        relai LSH ({urut.map((k) => `${CHANNEL_META[k].short} ${CHANNEL_META[k].watt} W`).join(" → ")}) yang menyala saat aki penuh untuk menyerap PV terbuang.
        Beban rumah hari ini juga dipakai meter beban di atas. Garis tegak = jam simulasi.
      </p>
      {/* Kecepatan jam simulasi (SPEC 7.44), pindahan dari kartu profil beban yang dihapus (7.50) */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-slate-600">
          {sim.jam ? "Jam simulasi" : "Sekarang"} pukul <span className="text-lg text-ink">{teksJam(menitSekarang())}</span>
        </span>
        <div className="flex divide-x divide-slate-300 overflow-hidden rounded-md border border-slate-300" role="radiogroup" aria-label="Kecepatan jam simulasi">
          {KECEPATAN.map((x) => (
            <button
              key={x}
              role="radio"
              aria-checked={sim.percepat === x}
              onClick={() => aturKecepatan(x)}
              className={cx("px-3 py-1.5 text-sm font-bold tabular-nums", sim.percepat === x ? "bg-ink text-white" : "bg-white text-slate-600 hover:bg-slate-100")}
            >
              {x}×
            </button>
          ))}
        </div>
        {sim.jam && (
          <button onClick={keJamAsli} className="text-sm font-bold text-brand hover:underline">
            Kembali ke jam sekarang
          </button>
        )}
        <span className="text-xs text-slate-500">
          {sim.jam ? `1 jam simulasi = ${fmt(60 / sim.percepat, 1)} menit asli; aki, relai & PZEM tetap data alat sekarang.` : "Jam mengikuti jam asli. Percepat untuk demo."}
        </span>
      </div>

      {tanggal && hari && !hariPenuh.has(tanggal) && (
        <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-l-4 border-warn bg-warn/10 px-3 py-2 text-sm text-[#92400e]">
          <span>
            Pada tanggal ini aki rumah <b>tidak sampai penuh</b>, jadi tidak ada PV terbuang dan load shifting tidak menyala (beban fleksibel hanya untuk
            energi yang terbuang). {hariPenuh.size} dari {daftar.length} hari data pernah penuh.
          </span>
          {penuhTerakhir && (
            <button className="font-bold text-brand hover:underline" onClick={() => setTanggal(penuhTerakhir)}>
              Lihat hari aki penuh terakhir ({tglPanjang(penuhTerakhir)})
            </button>
          )}
        </p>
      )}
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
                <YAxis width={52} domain={[0, 50]} ticks={[0, 12.5, 25, 37.5, 50]} tickFormatter={(x: number) => fmt(x, x % 1 ? 1 : 0)} {...sumbu} axisLine={false} />
                <Tooltip content={<Tip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                <Legend verticalAlign="top" align="right" height={30} iconType="plainline" itemSorter={urutLegenda} wrapperStyle={{ fontSize: 12 }} />
                {/* Area oranye = load shifting di atas beban rumah (dasar transparan + tumpukan flex) */}
                <Area dataKey="beban" stackId="s" stroke="none" fill="transparent" legendType="none" isAnimationActive={false} activeDot={false} />
                <Area dataKey="flex" stackId="s" stroke="none" fill={SHIFT} fillOpacity={0.22} legendType="none" isAnimationActive={false} activeDot={false} />
                <Line dataKey="potensi" name="Potensi PV (langit cerah × indeks awan)" stroke={PV} strokeOpacity={0.55} strokeWidth={1.25} strokeDasharray="2 4" dot={false} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="pv" name="Produksi PV (terukur)" stroke={PV} strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="beban" name="Beban rumah (AC output)" stroke={BEBAN} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                <Line dataKey="atas" name="Load shifting (beban + fleksibel)" stroke={SHIFT} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} connectNulls={false} />
                <ReferenceLine x={jamKursor} stroke="#64748b" strokeDasharray="4 4" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          {/* Grafik kedua: daya aki (arti berbeda → grafik terpisah, sumbu waktu sejajar) */}
          <p className="mt-2 ml-[52px] text-sm font-bold">Baterai aktual: daya aki (W) · + mengisi, − menyuplai beban</p>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={titik} margin={{ top: 6, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                {areaPenuh.map(([a, b]) => (
                  <ReferenceArea key={a} x1={a} x2={b} fill="#15803D" fillOpacity={0.06} ifOverflow="hidden" />
                ))}
                <XAxis dataKey="jam" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={jamTeks} {...sumbu} />
                <YAxis width={52} domain={[-batasAki, batasAki]} ticks={[-batasAki, 0, batasAki]} tickFormatter={(x: number) => fmt(x, 0)} interval={0} {...sumbu} axisLine={false} />
                <Tooltip content={<Tip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                <ReferenceLine y={0} stroke="#94a3b8" />
                <ReferenceLine x={jamKursor} stroke="#64748b" strokeDasharray="4 4" />
                <Line dataKey="aki" name="Daya aki" stroke={AKI} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {kini && (
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-200 pt-3 text-sm text-slate-500 tabular-nums">
              <span>Waktu: <b className="text-ink">{teksJam(menit)}</b>{sim.jam ? ` (simulasi ×${sim.percepat})` : ""}</span>
              <span>PV: <b className="text-ink">{w1(kini.pv)}</b></span>
              <span>Beban rumah: <b className="text-ink">{w1(kini.beban)}</b></span>
              <span>Load shifting: <b className="text-ink">{w1(kini.flex)}</b></span>
              <span>Surplus (PV − beban): <b className="text-ink">{kini.pv === null || kini.beban === null ? "—" : w1(kini.pv - kini.beban)}</b></span>
              <span>Aki: <b className="text-ink">{kini.aki === null ? "—" : `${kini.aki >= 0 ? "+" : ""}${w1(kini.aki)}`}</b>{kini.penuh ? " · penuh" : ""}</span>
            </div>
          )}
          {ringkas && (
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {[
                ["Produksi PV", `${fmtInt(ringkas.pv)} Wh`],
                ["Beban rumah", `${fmtInt(ringkas.beban)} Wh`],
                ["Aki penuh", `${fmt(ringkas.jamPenuh, 1)} jam · PV terbuang ${fmtInt(ringkas.terbuang)} Wh`],
                ["Diserap load shifting", `${fmtInt(ringkas.diserap)} Wh (${ringkas.terbuang > 0 ? fmtInt((ringkas.diserap / ringkas.terbuang) * 100) : 0} % dari terbuang)`],
              ].map(([j, n]) => (
                <div key={j} className={cx("rounded-md bg-slate-50 px-3 py-2")}>
                  <p className="eyebrow text-slate-500">{j}</p>
                  <p className="font-bold">{n}</p>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Semua daya = data rumah ÷ {SKALA}. Arsir hijau = aki penuh (tegangan aki rumah ≥ {fmt(V_PENUH, 1)} V saat PV menyala): inverter membatasi PV sehingga sebagian energi terbuang. Potensi PV = daya langit cerah
            bulan itu dari data Dess × indeks awan hari itu (saat aki penuh diisi dari jam sekitarnya); PV terbuang = potensi PV − PV terukur saat aki penuh. Load shifting menyalakan 1 beban per 10 menit,
            yaitu prioritas tertinggi yang masih muat di PV terbuang (beban yang terlalu besar dilewati), dan melepas 1 per 10 menit bila tidak muat; satu beban
            baru boleh berubah lagi setelah 20 menit (melindungi relai). Dess tidak mengukur SoC (angka "Battery Capacity" inverter hanya peta tegangan), jadi
            baterai ditampilkan sebagai daya aki (tegangan × arus ÷ {SKALA}).
          </p>
        </>
      )}
    </Card>
  );
}
