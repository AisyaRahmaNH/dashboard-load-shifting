import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, fmtInt } from "../services/dataService";
import { sekarang } from "../services/jam";
import { tanggalWIB } from "../services/sumberAsli";
import { Card, CardTitle, Skeleton, cx } from "./ui";

/**
 * Rata-rata beban & aki rumah Dess (SPEC 5.3, 7.40, 7.45). Sumber: data/beban-aki-bulanan.csv dan
 * data/beban-aki-perjam.csv (hasil data/beban_aki_dess.py dari dess-bersih.csv). SEMUA angka = rata-rata data terukur
 * inverter, bukan prediksi. Periode "12 bulan terakhir" = 12 bulan terakhir yang ADA datanya (bergeser otomatis bila
 * ekspor Dess bulan baru ditambahkan). Bulan yang belum diunduh tidak diisi tebakan, hanya diberi keterangan.
 * Satu grafik = satu satuan (tanpa sumbu ganda): energi kWh, daya W, tegangan V dipisah.
 */
const BEBAN = "#1E88E5";
const ISI = "#15803D";
const KELUAR = "#F59E0B";
const TEGANGAN = "#475569";
const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** Bulan dengan hari lengkap lebih sedikit dari ini digambar pucat (Agu–Sep 2025: data siang Dess hilang) */
const MIN_HARI = 10;

type Periode = "12" | "semua";
const NAMA_BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
/** "2025-09-01" → "1 September 2025" */
const tglPanjang = (t: string) => `${Number(t.slice(8, 10))} ${NAMA_BULAN_PANJANG[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}`;
/** "2026-09" → "September 2026" */
const blnPanjang = (b: string) => `${NAMA_BULAN_PANJANG[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
const bulanBerikut = (b: string) => {
  const [y, m] = b.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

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
  const [periode, setPeriode] = useState<Periode>("12");
  const [lihatTabel, setLihatTabel] = useState(false);
  useEffect(() => {
    let hidup = true;
    Promise.all([import("../../data/beban-aki-bulanan.csv?raw"), import("../../data/beban-aki-perjam.csv?raw")]).then(
      ([b, j]) => hidup && setData({ bulan: bacaBulan(b.default), jam: bacaJam(j.default) }),
    );
    return () => {
      hidup = false;
    };
  }, []);

  const { bulan, jam, ringkas, kosong } = useMemo(() => {
    if (!data) return { bulan: [] as Bulan[], jam: [] as Jam[], ringkas: null, kosong: [] as string[] };
    const mulai = periode === "12" ? data.bulan[Math.max(0, data.bulan.length - 12)].bulan : data.bulan[0].bulan;
    const bulan = data.bulan.filter((b) => b.bulan >= mulai);
    // Bulan penuh yang sudah lewat tetapi belum ada ekspor Dess-nya (mis. expo November → September & Oktober)
    const kosong: string[] = [];
    const bulanIni = tanggalWIB(sekarang()).slice(0, 7);
    for (let b = bulanBerikut(data.bulan[data.bulan.length - 1].bulan); b < bulanIni; b = bulanBerikut(b)) kosong.push(b);
    // Rata-rata berbobot jumlah hari lengkap = rata-rata semua hari lengkap pada periode
    const n = bulan.reduce((a, b) => a + b.nHari, 0);
    const rb = (k: keyof Bulan) => (n ? bulan.reduce((a, b) => a + ((b[k] as number | null) ?? 0) * b.nHari, 0) / n : null);
    return {
      bulan,
      kosong,
      jam: data.jam.filter((j) => j.periode === periode),
      ringkas: { n, beban: rb("beban"), isi: rb("isi"), keluar: rb("keluar"), v: rb("v"), vMin: rb("vMin"), vMaks: rb("vMaks"), puncak: rb("puncak") },
    };
  }, [data, periode]);
  const dari = jam[0]?.dari ?? "";
  const sampai = jam[0]?.sampai ?? "";
  const PERIODE: { k: Periode; label: string }[] = [
    { k: "12", label: "12 bulan terakhir" },
    { k: "semua", label: `Semua (${data?.bulan.length ?? 0} bulan)` },
  ];

  return (
    <Card>
      <CardTitle
        right={
          <div className="flex rounded-lg bg-slate-100 p-1">
            {PERIODE.map((p) => (
              <button key={p.k} onClick={() => setPeriode(p.k)} className={cx("rounded-md px-3 py-1.5 text-sm font-bold transition", periode === p.k ? "bg-white text-ink shadow-card" : "text-slate-500 hover:text-ink")}>
                {p.label}
              </button>
            ))}
          </div>
        }
      >
        Rata-rata Beban &amp; Aki Rumah Dess
      </CardTitle>
      <p className="-mt-2 mb-4 text-sm text-slate-500">
        <b className="text-ink">Data terukur, bukan prediksi</b>: inverter hybrid 48 V / 5 kVA rumah Dess (PLTS atap 4,95 kWp),{" "}
        {dari ? <b className="text-ink">{tglPanjang(dari)} – {tglPanjang(sampai)}</b> : "…"}
        {ringkas ? ` · ${ringkas.n} hari lengkap` : ""}.
      </p>
      {kosong.length > 0 && (
        <p className="mb-4 border-l-4 border-warn bg-warn/10 px-3 py-2 text-sm text-[#92400e]">
          Belum ada data Dess untuk <b>{kosong.length === 1 ? blnPanjang(kosong[0]) : `${blnPanjang(kosong[0])} – ${blnPanjang(kosong[kosong.length - 1])}`}</b>{" "}
          (ekspor terakhir sampai {tglPanjang(sampai)}). Bulan itu tidak diisi tebakan. Untuk melengkapi: unduh ekspor Excel bulan itu dari Dess Monitor,
          lalu jalankan ulang <code>bersihkan_dess.py</code> dan <code>beban_aki_dess.py</code> (SPEC 5.3); periode 12 bulan terakhir bergeser otomatis.
        </p>
      )}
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
              <p className="font-bold">Energi per hari, rata-rata tiap bulan (kWh)</p>
              <p className="mb-2 text-xs text-slate-500">Rata-rata hari lengkap (data ≥ 22 jam) tiap bulan · batang pucat = &lt; {MIN_HARI} hari lengkap</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bulan} margin={{ top: 6, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="18%">
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="label" {...sumbu} interval="preserveStartEnd" minTickGap={6} />
                    <YAxis width={36} {...sumbu} axisLine={false} />
                    <Tooltip content={<Tip satuan="kWh" desimal={1} />} cursor={{ fill: "rgba(30,136,229,0.06)" }} />
                    <Legend verticalAlign="top" align="right" height={28} iconType="circle" itemSorter={urutLegenda} wrapperStyle={{ fontSize: 12 }} />
                    {(
                      [
                        ["beban", "Beban rumah", BEBAN],
                        ["isi", "Aki mengisi", ISI],
                        ["keluar", "Aki menyuplai", KELUAR],
                      ] as const
                    ).map(([k, nama, warna]) => (
                      <Bar key={k} dataKey={k} name={nama} fill={warna} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false}>
                        {bulan.map((b) => (
                          <Cell key={b.bulan} fillOpacity={b.sedikit ? 0.3 : 1} />
                        ))}
                      </Bar>
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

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
              <p className="font-bold">Tegangan aki per bulan (V)</p>
              <p className="mb-2 text-xs text-slate-500">Rata-rata hari lengkap tiap bulan · garis putus = rata-rata terendah & tertinggi harian</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={bulan.map((b) => (b.sedikit ? { ...b, v: null, vMin: null, vMaks: null } : b))} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="label" {...sumbu} interval="preserveStartEnd" minTickGap={6} />
                    <YAxis width={36} domain={[47, 52]} ticks={[47, 48, 49, 50, 51, 52]} {...sumbu} axisLine={false} />
                    <Tooltip content={<Tip satuan="V" desimal={2} />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                    <Line dataKey="vMaks" name="Tertinggi harian" stroke={TEGANGAN} strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                    <Line dataKey="v" name="Rata-rata" stroke={TEGANGAN} strokeWidth={2} dot={{ r: 3, strokeWidth: 2, stroke: "#fff", fill: TEGANGAN }} isAnimationActive={false} />
                    <Line dataKey="vMin" name="Terendah harian" stroke={TEGANGAN} strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div>
              <p className="font-bold">Tegangan aki per jam (V)</p>
              <p className="mb-2 text-xs text-slate-500">Rata-rata semua sampel tiap jam pada periode yang sama · naik saat diisi siang</p>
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

          <button className="mt-4 text-sm font-bold text-brand hover:underline" onClick={() => setLihatTabel((x) => !x)}>
            {lihatTabel ? "Sembunyikan tabel per bulan" : "Lihat tabel per bulan"}
          </button>
          {lihatTabel && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-right text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 text-left font-semibold">Bulan</th>
                    <th className="py-2 font-semibold">Hari lengkap</th>
                    <th className="py-2 font-semibold">Beban (kWh/hari)</th>
                    <th className="py-2 font-semibold">Puncak (W)</th>
                    <th className="py-2 font-semibold">Aki mengisi (kWh)</th>
                    <th className="py-2 font-semibold">Aki menyuplai (kWh)</th>
                    <th className="py-2 font-semibold">Tegangan (V)</th>
                  </tr>
                </thead>
                <tbody>
                  {bulan.map((b) => (
                    <tr key={b.bulan} className={cx("border-b border-slate-100 last:border-0", b.sedikit && "text-slate-400")}>
                      <td className="py-1.5 text-left font-semibold">{b.label}</td>
                      <td className="py-1.5">{b.nHari}</td>
                      <td className="py-1.5">{b.beban === null ? "—" : fmt(b.beban, 1)}</td>
                      <td className="py-1.5">{b.puncak === null ? "—" : fmtInt(b.puncak)}</td>
                      <td className="py-1.5">{b.isi === null ? "—" : fmt(b.isi, 1)}</td>
                      <td className="py-1.5">{b.keluar === null ? "—" : fmt(b.keluar, 1)}</td>
                      <td className="py-1.5">{b.v === null ? "—" : `${fmt(b.v, 1)} (${fmt(b.vMin ?? 0, 1)}–${fmt(b.vMaks ?? 0, 1)})`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-400">
            Grafik per bulan: hanya hari dengan data ≥ 22 jam; energi dihitung dari selisih waktu asli antar sampel (±5 menit). Agustus–September 2025
            hanya 1 hari lengkap (data siang Dess hilang), jadi digambar pucat. Grafik per jam: rata-rata semua sampel (±5 menit) pada jam itu selama periode. Yang ditampilkan tegangan, bukan &quot;Battery Capacity&quot; Dess,
            karena angka itu bukan SoC (aki LFP rumah penuh ±52,5 V). Skala ke purwarupa 50 Wp: bagi 99.
          </p>
        </>
      )}
    </Card>
  );
}
