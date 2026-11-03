import { BatteryCharging, Plug, Sun } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ARUS_ISI_A, TEGANGAN_SENSOR_MIN_V, ambilSesiIsi, ambilTitikLangsung, fmt, fmtClock, fmtClockDetik, socAki, teganganValid, type SystemState, type Telemetry } from "../services/dataService";
import { useJam } from "../services/jam";
import { Card, CardTitle, Skeleton, cx } from "./ui";

type Tahap = "kosong" | "diam" | "bulk" | "absorpsi" | "penuh";
const TAHAP: Record<Tahap, { nama: string; ket: string }> = {
  kosong: { nama: "Mengosongkan", ket: "aki menyuplai beban (arus negatif)" },
  diam: { nama: "Diam", ket: "arus aki hampir nol" },
  bulk: { nama: "Mengisi (bulk)", ket: "arus masuk hampir tetap, tegangan aki naik" },
  absorpsi: { nama: "Absorpsi", ket: "tegangan sudah tinggi, arus masuk mulai turun" },
  penuh: { nama: "Penuh (float)", ket: "charger/SCC membatasi arus; surplus dialihkan CSTC ke beban" },
};
const URUT: Tahap[] = ["bulk", "absorpsi", "penuh"];

/** Tahap pengisian dari tegangan & arus INA226 (SPEC 7.27). Penuh = tegangan ≥ float − 0,1 V dan arus kecil. */
function tahapIsi(t: Telemetry, floatV: number): Tahap {
  const tinggi = t.v >= floatV - 0.1;
  if (t.i > ARUS_ISI_A) return tinggi ? "absorpsi" : "bulk";
  if (tinggi && Math.abs(t.i) <= ARUS_ISI_A) return "penuh";
  return t.i < -0.1 ? "kosong" : "diam";
}

const JENDELA_MS = 30 * 60_000;

/** Kartu Pengisian Aki (SPEC 7.27): demo charging expo — tahap, arus, Ah/Wh masuk, SoC, grafik tegangan & arus. */
export function PengisianAki({ sys, loading, offline }: { sys: SystemState; loading: boolean; offline: boolean }) {
  const t = sys.telemetry;
  const charger = sys.settings.sumberIsi === "charger";
  const tahap = tahapIsi(t, sys.settings.floatV);
  const soc = socAki(t);
  const sesi = ambilSesiIsi();
  const now = useJam();
  // Rentang mengikuti lama data: minimal 2 menit, sampai 30 menit (sama dengan grafik realtime Beranda)
  const semua = ambilTitikLangsung();
  const akhir = Math.max(now, semua[semua.length - 1]?.ts ?? 0);
  const pertama = semua.find((x) => x.ts >= akhir - JENDELA_MS)?.ts ?? akhir;
  const awal = Math.min(akhir - 2 * 60_000, Math.max(akhir - JENDELA_MS, pertama));
  const titik = semua.filter((x) => x.ts >= awal);
  const langkah = akhir - awal <= 5 * 60_000 ? 60_000 : akhir - awal <= 15 * 60_000 ? 180_000 : 300_000;
  const ticks = Array.from({ length: 12 }, (_, k) => Math.ceil(awal / langkah) * langkah + k * langkah).filter((x) => x <= akhir);
  // SPEC 7.30: titik dengan tegangan < 5 V (VBS tidak tersambung) tidak digambar
  const vSah = titik.filter((x) => x.v >= TEGANGAN_SENSOR_MIN_V).map((x) => x.v);
  const vMin = Math.min(12, ...vSah);
  const vMaks = Math.max(14, ...vSah);
  const vOk = teganganValid(t);
  const iMaks = Math.max(1, ...titik.map((x) => Math.abs(x.i)));

  return (
    <Card offline={offline} offlineText="Alat terputus">
      <CardTitle
        right={
          <span className={cx("flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", charger ? "bg-brand/10 text-brand" : "bg-ok/12 text-[#15803d]")}>
            {charger ? <Plug className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {charger ? "Sumber: charger aki (expo)" : "Sumber: panel surya"}
          </span>
        }
      >
        Pengisian Aki
      </CardTitle>
      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="flex flex-col gap-4 xl:col-span-5">
            {/* Tahap pengisian */}
            <div>
              <ol className="grid grid-cols-3 gap-1.5" aria-label="Tahap pengisian">
                {URUT.map((k, n) => {
                  const aktif = tahap === k;
                  const lewat = URUT.indexOf(tahap) > n;
                  return (
                    <li
                      key={k}
                      aria-current={aktif ? "step" : undefined}
                      className={cx(
                        "rounded-lg px-2 py-2 text-center text-sm font-bold",
                        aktif ? "bg-ok text-white shadow" : lewat ? "bg-ok/15 text-[#15803d]" : "bg-slate-100 text-slate-500",
                      )}
                    >
                      {n + 1}. {TAHAP[k].nama.replace(" (bulk)", "").replace(" (float)", "")}
                    </li>
                  );
                })}
              </ol>
              <p className={cx("mt-2 flex items-center gap-2 font-bold", tahap === "kosong" ? "text-[#b45309]" : "text-ink")}>
                <BatteryCharging className="h-5 w-5 shrink-0" />
                {TAHAP[tahap].nama}
                <span className="font-semibold text-slate-500">· {TAHAP[tahap].ket}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Angka label="Arus aki" nilai={`${t.i >= 0 ? "+" : "−"}${fmt(Math.abs(t.i), 2)}`} satuan="A" ket="+ = masuk ke aki (INA226)" />
              <Angka
                label="Daya aki"
                nilai={vOk ? `${t.p >= 0 ? "+" : "−"}${fmt(Math.abs(t.p), 1)}` : "—"}
                satuan="W"
                ket={vOk ? `tegangan ${fmt(t.v, 2)} V` : "tegangan tidak terbaca (VBS)"}
              />
              <Angka
                label="SoC"
                nilai={soc.pct === null ? "—" : String(soc.pct)}
                satuan="%"
                ket={soc.pct === null ? "tegangan aki tidak terbaca" : soc.sumber === "esp32" ? (soc.kal ? "coulomb counting ESP32" : "ESP32, belum terkalibrasi penuh") : "perkiraan dari tegangan (tabel firmware)"}
              />
              <Angka
                label={sesi?.aktif ? `Masuk sejak ${fmtClock(sesi.mulai)}` : sesi ? `Sesi terakhir ${fmtClock(sesi.mulai)}–${fmtClock(sesi.akhir)}` : "Energi masuk"}
                nilai={sesi ? fmt(sesi.ahMasuk, 2) : "—"}
                satuan="Ah"
                ket={
                  sesi
                    ? `${fmt(sesi.whMasuk, 1)} Wh${sesi.socAwal !== null && t.soc !== undefined ? ` · SoC ${Math.round(sesi.socAwal)}% → ${Math.round(t.soc)}%` : ""}`
                    : "belum ada pengisian sejak halaman dibuka"
                }
              />
            </div>
          </div>

          {/* Grafik tegangan & arus aki 30 menit */}
          <div className="xl:col-span-7">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={titik} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
                  <XAxis
                    dataKey="ts"
                    type="number"
                    domain={[awal, akhir]}
                    ticks={ticks}
                    tickFormatter={(x: number) => fmtClock(x)}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={{ stroke: "#cbd5e1" }}
                    allowDataOverflow
                  />
                  <YAxis
                    yAxisId="v"
                    domain={[Math.floor(vMin * 2) / 2, Math.ceil(vMaks * 2) / 2]}
                    tickFormatter={(x: number) => fmt(x, 1)}
                    tick={{ fontSize: 12, fill: "#1561B8" }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="i"
                    orientation="right"
                    domain={[-Math.ceil(iMaks), Math.ceil(iMaks)]}
                    tickFormatter={(x: number) => fmt(x, iMaks <= 2 ? 1 : 0)}
                    tick={{ fontSize: 12, fill: "#B45309" }}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                  />
                  <Tooltip
                    formatter={(v, n) => (n === "v" ? [`${fmt(Number(v), 2)} V`, "Tegangan aki"] : [`${fmt(Number(v), 2)} A`, "Arus aki"])}
                    labelFormatter={(x) => `${fmtClockDetik(Number(x))} WIB`}
                  />
                  <Line yAxisId="v" dataKey={(x: { v: number }) => (x.v >= TEGANGAN_SENSOR_MIN_V ? x.v : null)} name="v" stroke="#1E88E5" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                  <Line yAxisId="i" dataKey="i" name="i" stroke="#F59E0B" strokeWidth={2.5} dot={false} isAnimationActive={false} type="stepAfter" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              <span className="font-bold text-[#1561B8]">Biru = tegangan aki (V, kiri)</span>,{" "}
              <span className="font-bold text-[#b45309]">oranye = arus aki (A, kanan)</span>, + masuk, − keluar; sampai 30 menit terakhir sejak halaman
              dibuka.
              {charger ? " Charger dipasang di BUS (titik keluaran SCC) supaya arusnya terbaca shunt INA226." : ""}
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}

function Angka({ label, nilai, satuan, ket }: { label: string; nilai: string; satuan: string; ket: string }) {
  return (
    <div className="rounded-xl bg-canvas p-3">
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <p className="text-2xl font-extrabold tabular-nums">
        {nilai}
        <span className="ml-1 text-base font-bold text-slate-400">{satuan}</span>
      </p>
      <p className="text-xs text-slate-500">{ket}</p>
    </div>
  );
}
