import { useEffect, useMemo, useState } from "react";
import { History, Plus, Trash2 } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, fmtDate, fmtHour, type SystemState } from "../services/dataService";
import { useTampilkanUji } from "../services/dataUji";
import { barisDess } from "../services/hariDess";
import { sekarang } from "../services/jam";
import { useHariGrafik, type Baris } from "../services/riwayat";
import { ALAT, PROFIL, SKALA, aturBatas, aturKwhHarian, aturProfil, kePurwarupa, keRumah, teksJam, teksRumah, type KeadaanSim } from "../services/simulasiBeban";
import { CONTOH_TAMBAHAN, hitungWhatIf, namaBeban, teksRentang, type BebanTambahan } from "../services/simulasiHistory";
import { tanggalWIB } from "../services/sumberAsli";
import { Card, CardTitle, Skeleton, btnGhost, btnPrimary, cx } from "./ui";

const TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const keMenit = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Rekaman satu hari untuk mode History: riwayat alat dari Firebase (hanya data alat, tanpa isian simulasi).
 * Mode DEMO tidak punya Firebase, jadi memakai hari purwarupa tiruan dari cuaca Dess (diberi label).
 */
function useRekamanHari(sys: SystemState, tanggal: string) {
  const demo = sys.sumber === "demo";
  const uji = useTampilkanUji();
  const nyata = useHariGrafik(!demo, tanggal, { aktif: false, uji, settings: sys.settings, priority: sys.priority, batasTs: null });
  const [tiruan, setTiruan] = useState<{ tanggal: string; baris: Baris[] } | null>(null);
  useEffect(() => {
    if (!demo) return;
    let batal = false;
    barisDess(tanggal, sys.settings, sys.priority)
      .then((r) => !batal && setTiruan({ tanggal, baris: r.baris.filter((b) => b.ts <= sekarang()) }))
      .catch(() => !batal && setTiruan({ tanggal, baris: [] }));
    return () => {
      batal = true;
    };
    // pengaturan tidak memicu muat ulang contoh DEMO
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, tanggal]);
  const awal = Date.parse(`${tanggal}T00:00:00+07:00`);
  return demo ? { baris: tiruan?.tanggal === tanggal ? tiruan.baris : null, demo, awal } : { baris: nyata.baris, demo, awal };
}

/** Simulasi Beban mode History (SPEC 7.34): "seandainya beban rumah ditambah" pada hari yang sudah lewat. */
export function SimulasiHistory({ sys, sim }: { sys: SystemState; sim: KeadaanSim }) {
  const hariIni = tanggalWIB(sekarang());
  const [tanggal, setTanggal] = useState(() => tanggalWIB(sekarang() - 86_400_000));
  const [tambahan, setTambahan] = useState<BebanTambahan[]>([]);
  const [form, setForm] = useState({ alat: "ac", watt: 1000, mulai: "13:00", selesai: "15:00" });
  const { baris, demo, awal } = useRekamanHari(sys, tanggal);
  const hasil = useMemo(
    () => (baris ? hitungWhatIf(baris, awal, { profil: sim.profil, kwhHarian: sim.kwhHarian, batasRumah: sim.batasRumah, priority: sys.priority, tambahan }) : null),
    [baris, awal, sim.profil, sim.kwhHarian, sim.batasRumah, sys.priority, tambahan],
  );
  const batas = kePurwarupa(sim.batasRumah);
  const data = hasil?.titik.map((t) => ({ ...t, jam: (t.menit + 2.5) / 60 })) ?? [];
  const maks = Math.max(batas * 1.25, ...data.map((d) => (d.total ?? 0) * 1.05));
  const tambah = () => {
    const mulai = keMenit(form.mulai);
    const selesai = keMenit(form.selesai);
    if (!(selesai > mulai)) return;
    setTambahan((x) => [...x, { id: Date.now(), alat: form.alat, wattRumah: form.alat === "lain" ? form.watt : 0, mulai, selesai }]);
  };

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardTitle right={<History className="h-5 w-5 text-slate-400" />}>Pilih hari & beban tambahan</CardTitle>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-semibold">Tanggal rekaman alat</span>
              <input
                type="date"
                value={tanggal}
                max={hariIni}
                onChange={(e) => e.target.value && setTanggal(e.target.value > hariIni ? hariIni : e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 font-semibold"
              />
              <span className="text-xs text-slate-500">Hanya hari ini dan sebelumnya; hari ini dihitung sampai jam sekarang.</span>
            </label>
            <div>
              <p className="font-semibold">Profil beban rumah</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {PROFIL.map((x) => (
                  <button
                    key={x.id}
                    aria-pressed={sim.profil === x.id}
                    onClick={() => aturProfil(x.id)}
                    className={cx("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-bold", sim.profil === x.id ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: x.warna }} />
                    {x.nama}
                  </button>
                ))}
              </div>
            </div>
            <label>
              <span className="text-sm font-bold text-slate-600">Konsumsi rumah {fmt(sim.kwhHarian, 1)} kWh/hari</span>
              <input type="range" min={5} max={60} step={0.1} value={sim.kwhHarian} onChange={(e) => aturKwhHarian(Number(e.target.value))} className="mt-1 w-full accent-brand" />
            </label>
            <label>
              <span className="text-sm font-bold text-slate-600">
                Batas daya rumah {teksRumah(sim.batasRumah)} → {fmt(batas)} W purwarupa
              </span>
              <input type="range" min={2000} max={8000} step={100} value={sim.batasRumah} onChange={(e) => aturBatas(Number(e.target.value))} className="mt-1 w-full accent-brand" />
            </label>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-2">
            <p className="font-semibold">Beban tambahan seandainya dinyalakan</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600">
                Alat
                <select value={form.alat} onChange={(e) => setForm({ ...form, alat: e.target.value })} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 font-semibold text-ink">
                  {ALAT.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nama} ({teksRumah(a.wattRumah)})
                    </option>
                  ))}
                  <option value="lain">Beban lain…</option>
                </select>
              </label>
              {form.alat === "lain" && (
                <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600">
                  W rumah
                  <input type="number" min={50} max={10000} step={50} value={form.watt} onChange={(e) => setForm({ ...form, watt: Number(e.target.value) || 0 })} className="w-28 rounded-md border border-slate-300 bg-white px-2.5 py-2 font-semibold text-ink" />
                </label>
              )}
              <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600">
                Mulai
                <input type="time" step={300} value={form.mulai} onChange={(e) => setForm({ ...form, mulai: e.target.value })} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 font-semibold text-ink" />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600">
                Selesai
                <input type="time" step={300} value={form.selesai} onChange={(e) => setForm({ ...form, selesai: e.target.value })} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 font-semibold text-ink" />
              </label>
              <button className={btnPrimary} onClick={tambah} disabled={keMenit(form.selesai) <= keMenit(form.mulai)}>
                <Plus className="h-4 w-4" /> Tambah
              </button>
              <button className={btnGhost} onClick={() => setTambahan(CONTOH_TAMBAHAN.map((c, n) => ({ ...c, id: Date.now() + n })))}>
                Contoh
              </button>
            </div>
            {tambahan.length ? (
              <ul className="flex flex-col gap-1.5">
                {tambahan.map((b) => {
                  const w = ALAT.find((a) => a.id === b.alat)?.wattRumah ?? b.wattRumah;
                  return (
                    <li key={b.id} className="flex items-center gap-3 rounded-md border border-violet-300 bg-violet-50 px-3 py-2 text-sm">
                      <span className="flex-1">
                        <b>{namaBeban(b)}</b> {teksRumah(w)} → {fmt(kePurwarupa(w))} W · pukul {teksRentang(b)}
                      </span>
                      <button aria-label={`Hapus ${namaBeban(b)}`} className="rounded-md p-1 text-slate-500 hover:bg-white hover:text-danger" onClick={() => setTambahan((x) => x.filter((y) => y.id !== b.id))}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Belum ada beban tambahan. Pilih alat dan jamnya, lalu Tambah (atau tekan Contoh).</p>
            )}
            <p className="text-xs text-slate-500">
              {demo
                ? "Mode DEMO: rekaman tiruan purwarupa dari cuaca Dess, bukan rekaman alat."
                : "Rekaman alat dari riwayat Firebase (±60 detik). Relai yang menyala sesuai rekaman; beban rumah & tambahan dihitung ÷ " + SKALA + "."}{" "}
              Ini perhitungan <b>seandainya</b> pada hari yang sudah lewat, bukan prediksi, dan tidak menggerakkan relai.
            </p>
          </div>
        </div>
      </Card>

      {!hasil ? (
        <Skeleton className="h-80 w-full" />
      ) : !hasil.adaData ? (
        <Card>
          <p className="py-10 text-center font-semibold text-slate-500">
            Tidak ada rekaman alat pada {fmtDate(awal + 12 * 3600_000)} {tanggal.slice(0, 4)}. ESP32 menulis riwayat tiap ±60 detik saat menyala.
          </p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Ringkas label="Lama beban lebih" nilai={`${hasil.menitLebih}`} satuan="menit" ket="melewati batas walau semua relai diputus" bahaya={hasil.menitLebih > 0} />
            <Ringkas label="Relai diputus" nilai={`${hasil.jumlahPutus}`} satuan="kali" ket="oleh proteksi beban lebih" bahaya={hasil.jumlahPutus > 0} />
            <Ringkas
              label="Energi tambahan"
              nilai={fmt(hasil.energiTambahWh, 0)}
              satuan="Wh"
              ket={`profil + tambahan ≈ ${fmt(keRumah(hasil.energiTambahWh) / 1000, 1)} kWh rumah`}
            />
            <Ringkas
              label="SoC terendah"
              nilai={hasil.socMinWhatIf === null ? "—" : `${hasil.socMinWhatIf}`}
              satuan="%"
              ket={hasil.socMinAsli === null ? "tegangan tidak terekam" : `rekaman asli ${hasil.socMinAsli}%`}
              bahaya={hasil.socMinWhatIf !== null && hasil.socMinWhatIf < 20}
            />
          </div>

          <Card>
            <CardTitle
              right={
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
                  <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-brand" />Relai (seandainya)</span>
                  <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-warn" />Profil rumah</span>
                  <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-violet-500" />Tambahan</span>
                  <span className="flex items-center gap-2 text-slate-500"><span className="h-0.5 w-5 border-t-2 border-dashed border-slate-500" />Relai asli</span>
                </div>
              }
            >
              Beban {fmtDate(awal + 12 * 3600_000)} {tanggal.slice(0, 4)} · seandainya
            </CardTitle>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="jam" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={fmtHour} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
                  <YAxis domain={[0, Math.ceil(maks / 10) * 10]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} width={44} label={{ value: "W purwarupa", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 12 }} />
                  <Tooltip
                    formatter={(v, n) => [v === null ? "—" : `${fmt(Number(v), 1)} W (${teksRumah(keRumah(Number(v)))} rumah)`, { relai: "Relai (seandainya)", profil: "Profil rumah", tambahan: "Tambahan", relaiAsli: "Relai asli" }[String(n)] ?? String(n)]}
                    labelFormatter={(x) => `Pukul ${teksJam(Math.round(Number(x) * 60 - 2.5))}`}
                  />
                  <ReferenceLine y={batas} stroke="#EF4444" strokeDasharray="6 4" label={{ value: `Batas ${fmt(batas)} W`, position: "insideTopRight", fill: "#C81E1E", fontSize: 12 }} />
                  <Area type="stepAfter" dataKey="relai" name="relai" stackId="a" stroke="#1E88E5" fill="#1E88E5" fillOpacity={0.55} isAnimationActive={false} connectNulls={false} />
                  <Area type="monotone" dataKey="profil" name="profil" stackId="a" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.45} isAnimationActive={false} connectNulls={false} />
                  <Area type="stepAfter" dataKey="tambahan" name="tambahan" stackId="a" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.5} isAnimationActive={false} connectNulls={false} />
                  <Line type="stepAfter" dataKey="relaiAsli" name="relaiAsli" stroke="#475569" strokeDasharray="4 3" strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Tiap 5 menit. Biru = relai yang tetap menyala setelah proteksi; garis putus-putus = relai yang benar-benar menyala di rekaman. Bagian kosong = alat
              mati / belum terjadi.
            </p>
          </Card>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardTitle>SoC aki: rekaman vs seandainya</CardTitle>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="jam" type="number" domain={[0, 24]} ticks={TICKS} tickFormatter={fmtHour} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} axisLine={false} width={40} unit="%" />
                    <Tooltip formatter={(v, n) => [v === null ? "—" : `${fmt(Number(v), 0)}%`, n === "socAsli" ? "Rekaman" : "Seandainya"]} labelFormatter={(x) => `Pukul ${teksJam(Math.round(Number(x) * 60 - 2.5))}`} />
                    <Line dataKey="socAsli" name="socAsli" stroke="#22C55E" strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls={false} />
                    <Line dataKey="socWhatIf" name="socWhatIf" stroke="#EF4444" strokeWidth={2.5} strokeDasharray="5 3" dot={false} isAnimationActive={false} connectNulls={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Hijau = SoC dari tegangan rekaman (tabel firmware). Merah putus-putus = seandainya beban rumah & tambahan diambil dari aki lewat inverter (η 0,9),
                perkiraan terburuk karena surplus panel saat SCC membatasi tidak diketahui.
              </p>
            </Card>
            <Card className="xl:col-span-5">
              <CardTitle>Kejadian seandainya</CardTitle>
              {hasil.kejadian.length ? (
                <ol className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                  {hasil.kejadian.map((e, n) => (
                    <li key={n} className={cx("rounded-md border-l-4 bg-slate-50 px-3 py-2 text-sm", e.nada === "danger" ? "border-danger" : "border-ok")}>
                      <span className="font-bold text-slate-500">{teksJam(e.menit)}</span> {e.teks}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-slate-500">Tidak ada relai yang perlu diputus. Tambahkan beban yang lebih besar atau turunkan batas daya.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Ringkas({ label, nilai, satuan, ket, bahaya }: { label: string; nilai: string; satuan: string; ket: string; bahaya?: boolean }) {
  return (
    <Card className="!p-4">
      <p className="eyebrow text-slate-600">{label}</p>
      <p className={cx("font-display mt-1 text-4xl leading-none font-extrabold", bahaya && "text-danger")}>
        {nilai}
        <span className="ml-1 text-lg font-bold text-slate-400">{satuan}</span>
      </p>
      <p className="mt-1 text-xs text-slate-500">{ket}</p>
    </Card>
  );
}

