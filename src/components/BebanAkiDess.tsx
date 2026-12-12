import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, fmtInt } from "../services/dataService";
import { Card, CardTitle, Skeleton } from "./ui";

/**
 * Rata-rata beban & aki rumah Dess (SPEC 5.3, 7.40, 7.45, 7.97). Sumber: data/beban-aki-juli.csv (rata-rata harian
 * Juli 2026) dan data/beban-aki-perjam-juli.csv (rata-rata per jam Juli 2026), keduanya terukur inverter. Hanya Juli 2026
 * yang ditampilkan, sama dengan data laporan (SPEC 7.103).
 * Satu grafik = satu satuan (tanpa sumbu ganda): energi kWh, daya W, tegangan V dipisah.
 */
const BEBAN = "#1E88E5";
const ISI = "#15803D";
const TEGANGAN = "#475569";
const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** Bulan dengan hari lengkap lebih sedikit dari ini digambar pucat */
const MIN_HARI = 10;

const NAMA_BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
/** "2025-09-01" → "1 September 2025" */
const tglPanjang = (t: string) => `${Number(t.slice(8, 10))} ${NAMA_BULAN_PANJANG[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}`;
/** "2026-09" → "September 2026" */

type Bulan = { bulan: string; label: string; nHari: number; beban: number | null; pv: number | null; isi: number | null; keluar: number | null; v: number | null; vMin: number | null; vMaks: number | null; puncak: number | null; sedikit: boolean };
type Jam = { periode: string; dari: string; sampai: string; jam: number; beban: number; aki: number; v: number };

const angka = (s: string | undefined) => (s === undefined || s === "" || s === "nan" ? null : Number(s));
function tabel(teks: string) {
  const [kepala, ...baris] = teks.trim().split(/\r?\n/);
  const kol = kepala.split(",");
  return baris.map((b) => {
    const c = b.split(",");
    return (n: string) => c[kol.indexOf(n)];
  });
}
const bacaBulan = (t: string): Bulan[] =>
  tabel(t).map((c) => {
    const b = c("bulan");
    const nHari = Number(c("n_hari")) || 0;
    return {
      bulan: b,
      label: `${NAMA_BULAN[Number(b.slice(5)) - 1]} ${b.slice(2, 4)}`,
      nHari,
      beban: angka(c("beban_kwh")),
      pv: angka(c("pv_kwh")),
      isi: angka(c("aki_isi_kwh")),
      keluar: angka(c("aki_keluar_kwh")),
      v: angka(c("aki_v_rata")),
      vMin: angka(c("aki_v_min")),
      vMaks: angka(c("aki_v_maks")),
      puncak: angka(c("beban_puncak_w")),
      sedikit: nHari < MIN_HARI,
    };
  });
const bacaJam = (t: string): Jam[] =>
  tabel(t).map((c) => ({ periode: c("periode"), dari: c("dari"), sampai: c("sampai"), jam: Number(c("jam")), beban: Number(c("beban_w")), aki: Number(c("aki_w")), v: Number(c("aki_v")) }));

const jamLabel = (j: number) => `${String(j).padStart(2, "0")}.00`;
/** Legenda mengikuti urutan seri (bawaan Recharts: abjad) */
const URUTAN = ["beban", "isi", "keluar", "aki"];
const urutLegenda = (x: { dataKey?: unknown }) => URUTAN.indexOf(String(x.dataKey));
const sumbu = { tick: { fontSize: 12, fill: "#64748b" }, tickLine: false } as const;

type Isi = { name: string; value: number | null; color: string; payload: Record<string, unknown> };
function Tip({ active, payload, label, satuan, desimal }: { active?: boolean; payload?: Isi[]; label?: string | number; satuan: string; desimal: number }) {
  if (!active || !payload?.length) return null;
  const b = payload[0].payload as Partial<Bulan>;
  const judul = typeof label === "number" ? `${jamLabel(label)}–${jamLabel((label + 1) % 24).slice(0, 2)}.00 WIB` : label;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">{judul}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
          {p.name}: <b>{p.value === null ? "—" : `${satuan === "W" ? fmtInt(p.value) : fmt(p.value, desimal)} ${satuan}`}</b>
        </p>
      ))}
      {b.nHari !== undefined && <p className="mt-1 text-xs text-slate-300">{b.nHari} hari lengkap{b.sedikit ? " · terlalu sedikit, hanya gambaran" : ""}</p>}
    </div>
  );
}

function Angka({ judul, nilai, ket }: { judul: string; nilai: string; ket: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-4 py-3">
      <p className="eyebrow text-slate-500">{judul}</p>
      <p className="font-display text-2xl font-bold">{nilai}</p>
      <p className="text-xs text-slate-500">{ket}</p>
    </div>
  );
}

export function BebanAkiDess() {
  const [data, setData] = useState<{ bulan: Bulan[]; jam: Jam[] } | null>(null);
  useEffect(() => {
    let hidup = true;
    Promise.all([import("../../data/beban-aki-juli.csv?raw"), import("../../data/beban-aki-perjam-juli.csv?raw")]).then(
      ([b, j]) => hidup && setData({ bulan: bacaBulan(b.default), jam: bacaJam(j.default) }),
    );
    return () => {
      hidup = false;
    };
  }, []);

  const { jam, ringkas } = useMemo(() => {
    if (!data || !data.bulan.length) return { jam: [] as Jam[], ringkas: null };
    const r = data.bulan[0]; // satu baris: Juli 2026
    return {
      jam: data.jam,
      ringkas: { n: r.nHari, beban: r.beban, isi: r.isi, keluar: r.keluar, v: r.v, vMin: r.vMin, vMaks: r.vMaks, puncak: r.puncak },
    };
  }, [data]);
  const dari = jam[0]?.dari ?? "";
  const sampai = jam[0]?.sampai ?? "";


  return (
    <Card>
      <CardTitle right={<span className="rounded-md bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand">Juli 2026</span>}>
        Rata-rata Beban &amp; Aki Rumah Dess
      </CardTitle>
      <p className="-mt-2 mb-4 text-sm text-slate-500">
        Rata-rata harian terukur inverter hybrid 48 V / 5 kVA rumah Dess (PLTS atap 4,95 kWp),{" "}
        {dari ? <b className="text-ink">{tglPanjang(dari)} – {tglPanjang(sampai)}</b> : "…"}
        {ringkas ? ` (${ringkas.n} hari lengkap)` : ""}.
      </p>

      {!data || !ringkas ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Angka judul="Beban rumah" nilai={`${fmt(ringkas.beban ?? 0, 1)} kWh`} ket={`per hari · rata-rata ${fmtInt(((ringkas.beban ?? 0) * 1000) / 24)} W`} />
            <Angka judul="Puncak beban" nilai={`${fmt((ringkas.puncak ?? 0) / 1000, 2)} kW`} ket="rata-rata puncak harian" />
            <Angka judul="Aki mengisi / menyuplai" nilai={`${fmt(ringkas.isi ?? 0, 1)} / ${fmt(ringkas.keluar ?? 0, 1)} kWh`} ket="per hari" />
            <Angka judul="Tegangan aki" nilai={`${fmt(ringkas.v ?? 0, 1)} V`} ket={`rata-rata · harian ${fmt(ringkas.vMin ?? 0, 1)}–${fmt(ringkas.vMaks ?? 0, 1)} V`} />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div>
              <p className="font-bold">Daya rata-rata per jam (W)</p>
              <p className="mb-2 text-xs text-slate-500">Rata-rata semua sampel tiap jam, {dari && `${tglPanjang(dari)} – ${tglPanjang(sampai)}`} · aki + = mengisi, − = menyuplai</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={jam} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="jam" type="number" domain={[0, 23]} ticks={[0, 3, 6, 9, 12, 15, 18, 21]} tickFormatter={jamLabel} {...sumbu} />
                    <YAxis width={48} domain={[-1500, 2500]} ticks={[-1500, -1000, -500, 0, 500, 1000, 1500, 2000, 2500]} {...sumbu} axisLine={false} tickFormatter={(x: number) => fmtInt(x)} />
                    <ReferenceLine y={0} stroke="#94a3b8" />
                    <Tooltip content={<Tip satuan="W" desimal={0} />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                    <Legend verticalAlign="top" align="right" height={28} iconType="circle" itemSorter={urutLegenda} wrapperStyle={{ fontSize: 12 }} />
                    <Line dataKey="beban" name="Beban rumah" stroke={BEBAN} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} />
                    <Line dataKey="aki" name="Daya aki" stroke={ISI} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <p className="font-bold">Tegangan aki per jam (V)</p>
              <p className="mb-2 text-xs text-slate-500">Rata-rata semua sampel tiap jam, Juli 2026 · naik saat diisi siang</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={jam} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="jam" type="number" domain={[0, 23]} ticks={[0, 3, 6, 9, 12, 15, 18, 21]} tickFormatter={jamLabel} {...sumbu} />
                    <YAxis width={36} domain={[47, 52]} ticks={[47, 48, 49, 50, 51, 52]} {...sumbu} axisLine={false} />
                    <Tooltip content={<Tip satuan="V" desimal={2} />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                    <Line dataKey="v" name="Tegangan aki" stroke={TEGANGAN} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-400">
            Angka per hari: rata-rata hari lengkap (data ≥ 22 jam) Juli 2026; energi dihitung dari selisih waktu asli antar sampel (±5 menit). Grafik per jam: rata-rata semua sampel (±5 menit) Juli 2026 pada jam itu. Yang ditampilkan tegangan, bukan &quot;Battery Capacity&quot; Dess,
            karena angka itu bukan SoC (aki LFP rumah penuh ±52,5 V). Skala ke purwarupa 50 Wp: bagi 99.
          </p>
        </>
      )}
    </Card>
  );
}
