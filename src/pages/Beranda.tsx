import { ArrowRight, BatteryMedium, Coins, Plug, Sun, Zap } from "lucide-react";
import { CHANNEL_META, dayaBeban, fmt, fmtInt, socAki, sohAki, teksDaya, type SystemState } from "../services/dataService";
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
  const charging = t.i >= 0;
  const beban = dayaBeban(t, s); // SPEC 7.19: beban dari PZEM-004T

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          loading={loading}
          offline={offline}
          tone="ok"
          icon={charger ? <Plug /> : <Sun />}
          title={charger ? "Charger Aki" : "Panel Surya"}
          value={fmt(t.pv_w, 0)}
          unit="W"
          sub={
            charger ? (
              <span className="text-xs">pengganti panel saat expo · daya aki + beban</span>
            ) : sys.sumber === "demo" ? (
              <>dari 50 Wp · {Math.round((t.pv_w / 50) * 100)}% kapasitas</>
            ) : (
              <span className="text-xs">taksiran: daya aki + beban</span>
            )
          }
        />
        <StatCard
          loading={loading}
          offline={offline}
          tone={pct < 30 ? "danger" : "ok"}
          icon={<BatteryMedium />}
          title="Baterai (SoC)"
          value={String(pct)}
          unit="%"
          sub={
            <span className="text-xs">
              {fmt(t.v, 2)} V · SoH {sohAki(settings.kapasitasAh)}% ·{" "}
              {soc.sumber === "esp32" ? (soc.kal ? "coulomb counting ESP32" : "ESP32, belum kalibrasi penuh") : "perkiraan dari tegangan"}
            </span>
          }
          footer={
            <div className="flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div className={cx("h-full rounded-full transition-all duration-700", pct < 30 ? "bg-danger" : pct < 50 ? "bg-warn" : "bg-ok")} style={{ width: `${pct}%` }} />
              </div>
              <span className="font-extrabold">{pct}%</span>
            </div>
          }
        />
        <StatCard
          loading={loading}
          offline={offline}
          tone={charging ? "ok" : "warn"}
          icon={<Zap />}
          title="Arus Aki"
          value={`${t.i >= 0 ? "+" : "−"}${fmt(Math.abs(t.i), 1)}`}
          unit="A"
          sub={
            <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold", charging ? "bg-ok/12 text-[#15803d]" : "bg-warn/15 text-[#b45309]")}>
              <span className={cx("h-2 w-2 rounded-full", charging ? "bg-ok" : "bg-warn")} />
              {charging ? "Mengisi" : "Terkuras"}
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
