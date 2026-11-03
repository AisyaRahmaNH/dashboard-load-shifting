import { ArrowRight, BatteryMedium, Coins, Plug, Sun, Zap } from "lucide-react";
import { CHANNEL_META, arahArus, dayaBeban, fmt, fmtInt, socAki, sohAki, sumberTerukur, teganganValid, teksDaya, type SystemState } from "../services/dataService";
import { StatCard } from "../components/StatCard";
import { EnergyFlow } from "../components/EnergyFlow";
import { EnergyChart } from "../components/EnergyChart";
import { PengukuranListrik } from "../components/PengukuranListrik";
import { KinerjaLoadShifting } from "../components/KinerjaLoadShifting";
import { PengisianAki } from "../components/PengisianAki";
import { Card, CardTitle, Skeleton, cx } from "../components/ui";

export function Beranda({ sys }: { sys: SystemState }) {
  const { telemetry: t, status: s, settings, today } = sys;
  const loading = !sys.ready;
  const offline = !sys.online;
  const soc = socAki(t); // SPEC 7.27: SoC coulomb counting ESP32, cadangan taksiran tegangan
  const pct = soc.pct;
  const charger = settings.sumberIsi === "charger";
  const chOn = (["ch1", "ch2", "ch3"] as const).filter((id) => s[id].on).length;
  const vOk = teganganValid(t); // SPEC 7.30: 0 V = VBS INA226 tidak tersambung, bukan aki kosong
  const arah = arahArus(t.i);
  const beban = dayaBeban(t, s); // SPEC 7.19: beban dari PZEM-004T
  const sumberW = sumberTerukur(t); // SPEC 7.29: hanya bila INA226 #2 terpasang

  return (
    <div className="flex flex-col gap-4">
      {/* SPEC 7.28/7.29: kartu sumber hanya tampil bila daya sumber TERUKUR INA226 #2 (tanpa sensor = tanpa taksiran) */}
      <div className={cx("grid grid-cols-1 gap-4", sumberW === null ? "sm:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4")}>
        {sumberW !== null && (
          <StatCard
            loading={loading}
            offline={offline}
            tone="ok"
            icon={charger ? <Plug /> : <Sun />}
            title={charger ? "Charger Aki" : "Panel Surya"}
            value={fmt(sumberW, 1)}
            unit="W"
            sub={
              <span className="text-xs">
                terukur INA226 #2 · {fmt(t.pv_v ?? 0, 2)} V × {fmt(t.pv_i ?? 0, 2)} A{t.limit ? " · SCC membatasi" : ""}
              </span>
            }
          />
        )}
        <StatCard
          loading={loading}
          offline={offline}
          tone={pct === null || pct < 30 ? "danger" : "ok"}
          icon={<BatteryMedium />}
          title="Baterai (SoC)"
          value={pct === null ? "—" : String(pct)}
          unit={pct === null ? "" : "%"}
          sub={
            vOk ? (
              <span className="text-xs">
                {fmt(t.v, 2)} V · SoH {sohAki(settings.kapasitasAh)}% ·{" "}
                {soc.sumber === "esp32" ? (soc.kal ? "coulomb counting ESP32" : "ESP32, belum kalibrasi penuh") : "perkiraan dari tegangan (tabel firmware)"}
              </span>
            ) : (
              <span className="text-xs font-semibold text-danger">Tegangan aki tidak terbaca ({fmt(t.v, 2)} V) · cek F5 → VBS INA226</span>
            )
          }
          footer={
            pct !== null && (
            <div className="flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div className={cx("h-full rounded-full transition-all duration-700", pct < 30 ? "bg-danger" : pct < 50 ? "bg-warn" : "bg-ok")} style={{ width: `${pct}%` }} />
              </div>
              <span className="font-extrabold">{pct}%</span>
            </div>
            )
          }
        />
        <StatCard
          loading={loading}
          offline={offline}
          tone={arah === "isi" ? "ok" : arah === "suplai" ? "warn" : "brand"}
          icon={<Zap />}
          title="Arus Aki"
          value={`${t.i >= 0 ? "+" : "−"}${fmt(Math.abs(t.i), 2)}`}
          unit="A"
          sub={
            <span
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold",
                arah === "isi" ? "bg-ok/12 text-[#15803d]" : arah === "suplai" ? "bg-warn/15 text-[#b45309]" : "bg-slate-100 text-slate-600",
              )}
            >
              <span className={cx("h-2 w-2 rounded-full", arah === "isi" ? "bg-ok" : arah === "suplai" ? "bg-warn" : "bg-slate-400")} />
              {arah === "isi" ? "Mengisi" : arah === "suplai" ? "Menyuplai beban" : "Diam (±0,1 A)"}
            </span>
          }
        />
        <StatCard
          loading={loading}
          offline={offline}
          tone="brand"
          icon={<Plug />}
          title="Beban Saat Ini"
          value={teksDaya(beban, beban.total)}
          unit="W"
          sub={
            <>
              {chOn} dari 3 kanal menyala
              <span className="text-xs">{beban.sumber === "pzem" ? ` · PZEM-004T (dari aki ≈ ${fmt(t.load_w, 0)} W)` : " · PZEM-004T belum terbaca"}</span>
            </>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <EnergyFlow t={t} s={s} offline={offline} loading={loading} charger={charger} />
        </div>
        <div className="xl:col-span-4">
          <Card className="flex h-full flex-col gap-4">
            <CardTitle>Ringkasan Hari Ini</CardTitle>
            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-warn/10 p-3.5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600"><Zap className="h-4 w-4 text-warn" />Energi dialihkan</p>
                    <p className="mt-1 text-3xl font-extrabold">{fmt(today.divertedWh, 0)}<span className="ml-1 text-base font-bold text-slate-400">Wh</span></p>
                  </div>
                  <div className="rounded-xl bg-ok/10 p-3.5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-600"><Coins className="h-4 w-4 text-ok" />Estimasi hemat</p>
                    <p className="mt-1 text-3xl font-extrabold"><span className="mr-1 text-base font-bold text-slate-400">Rp</span>{fmtInt((today.divertedWh / 1000) * settings.tarif)}</p>
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-500">Urutan prioritas beban</p>
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    {sys.priority.map((id, k) => (
                      <span key={id} className="flex items-center gap-2">
                        <span className="rounded-lg bg-brand/10 px-3 py-1.5 text-brand">{CHANNEL_META[id].short}</span>
                        {k < 2 && <ArrowRight className="h-4 w-4 text-slate-400" />}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* SPEC 7.27: demo charging expo — tahap pengisian, arus & energi masuk, SoC, grafik tegangan/arus */}
      <PengisianAki sys={sys} loading={loading} offline={offline} />

      <PengukuranListrik t={t} offline={offline} loading={loading} />

      <KinerjaLoadShifting tarif={settings.tarif} />

      {/* Kontrol Perangkat dihapus dari Beranda (SPEC 7.23): nyala/mati beban hanya di halaman Kontrol Manual */}
      <EnergyChart sys={sys} />
    </div>
  );
}
