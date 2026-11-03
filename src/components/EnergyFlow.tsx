import type { ReactNode } from "react";
import { BatteryCharging, Plug, Sun, TriangleAlert, Zap, House } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, arahArus, dayaBeban, fmt, fmtClock, sumberTerukur, teganganValid, teksDaya, type Status, type Telemetry } from "../services/dataService";
import { useReplay } from "../services/replay";
import { Card, CardTitle, ChannelIcon, Skeleton, cx } from "./ui";

function Node({ icon, label, watt, color, extra }: { icon: ReactNode; label: string; watt?: string; color: string; extra?: ReactNode }) {
  return (
    <div className="flex w-28 shrink-0 flex-col items-center gap-1.5 text-center">
      <div
        className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border-[3px] bg-white [&_svg]:h-8 [&_svg]:w-8"
        style={{ borderColor: color, color, boxShadow: `0 0 0 6px ${color}1a` }}
      >
        {icon}
      </div>
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      {watt && <p className="text-xl leading-none font-extrabold">{watt}</p>}
      {extra}
    </div>
  );
}

function Link({ active, reverse, color, label, labelColor, speed = 1.6 }: { active: boolean; reverse?: boolean; color: string; label?: string; labelColor?: string; speed?: number }) {
  return (
    <div className="relative mx-1 mt-[2.2rem] flex min-w-10 flex-1 flex-col items-center">
      <div className="relative h-1 w-full rounded-full bg-slate-200">
        {active && (
          <>
            <span className="absolute inset-y-0 left-0 w-full rounded-full opacity-30" style={{ background: color }} />
            {[0, 1, 2, 3].map((k) => (
              <span
                key={k}
                className={cx("flow-dot", reverse && "flow-rev")}
                style={{ background: color, ["--dur" as string]: `${speed}s`, animationDelay: `${-(k * speed) / 4}s` }}
              />
            ))}
          </>
        )}
      </div>
      {label && (
        <span className="absolute top-4 w-max max-w-[9rem] text-center text-xs leading-tight font-bold" style={{ color: labelColor ?? color }}>
          {label}
        </span>
      )}
    </div>
  );
}

/**
 * Alur energi dari angka TERUKUR saja (SPEC 7.28): sumber pengisian (panel + SCC, atau charger aki saat expo) tidak punya
 * sensor, jadi tanpa angka watt; statusnya dari arus & tegangan aki INA226. Baterai dari INA226, beban dari PZEM-004T.
 * `charger` = aki diisi charger aki saat expo (Pengaturan → Sumber pengisian, SPEC 7.27), bukan panel.
 */
export function EnergyFlow({ t, s, offline, loading, charger = false }: { t: Telemetry; s: Status; offline: boolean; loading: boolean; charger?: boolean }) {
  const charging = arahArus(t.i) === "isi";
  const discharging = arahArus(t.i) === "suplai";
  const vOk = teganganValid(t); // SPEC 7.30
  const simulasi = useReplay().mode === "request"; // SPEC 7.16: label jujur saat menampilkan simulasi
  const beban = dayaBeban(t, s); // SPEC 7.19: beban dari PZEM-004T
  const sumberW = sumberTerukur(t); // SPEC 7.29: watt sumber hanya bila diukur INA226 #2
  return (
    <Card offline={offline} offlineText={`Alat terputus – menampilkan data terakhir pukul ${fmtClock(t.ts)}`} className="flex h-full flex-col">
      <CardTitle
        right={
          t.limit && !s.proteksi ? (
            <span className="pop inline-flex items-center gap-2 rounded-full bg-warn/15 px-3.5 py-1.5 text-sm font-bold text-[#b45309]">
              <Zap className="h-4 w-4" /> Surplus terdeteksi – dialihkan ke beban
            </span>
          ) : (
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-500">
              <span className={cx("h-2 w-2 animate-pulse rounded-full", simulasi ? "bg-warn" : "bg-ok")} /> {simulasi ? "Simulasi" : "Realtime"}
            </span>
          )
        }
      >
        Alur Energi ({simulasi ? "Simulasi" : "Realtime"})
      </CardTitle>
      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : (
        <div className="my-auto overflow-x-auto pb-1">
          <div className="flex min-w-[40rem] items-start justify-between pt-2">
            <Node
              icon={charger ? <Plug /> : <Sun />}
              label={charger ? "Charger Aki" : "Panel + SCC"}
              watt={sumberW === null ? undefined : `${fmt(sumberW, 0)} W`}
              color="#22C55E"
              extra={
                <span className={cx("rounded px-1.5 text-xs font-bold", t.limit ? "bg-warn/15 text-[#b45309]" : charging ? "bg-ok/12 text-[#15803d]" : "bg-slate-100 text-slate-500")}>
                  {t.limit ? "MEMBATASI (aki penuh)" : charging ? "MENGISI" : "TIDAK MENGISI"}
                </span>
              }
            />
            <Link
              active={charging}
              color="#22C55E"
              label={charging ? "Mengisi Baterai" : t.limit ? "Float – arus ≈ 0" : undefined}
              labelColor={charging ? "#16a34a" : "#64748b"}
              speed={Math.max(0.8, 2.4 - Math.abs(t.i))}
            />
            <Node
              icon={<BatteryCharging />}
              label="Baterai"
              watt={vOk ? `${t.i >= 0 ? "+" : "−"}${fmt(Math.abs(t.v * t.i), 0)} W` : "— W"}
              extra={!vOk && <span className="rounded bg-danger/12 px-1.5 text-xs font-bold text-danger">V TIDAK TERBACA</span>}
              color={discharging ? "#F59E0B" : "#22C55E"}
            />
            <Link
              active={beban.total > 0.5}
              color={discharging ? "#F59E0B" : "#1E88E5"}
              label={discharging ? "Baterai Menyuplai" : undefined}
              labelColor="#d97706"
              speed={Math.max(0.7, 2.2 - beban.total / 30)}
            />
            <div className="flex w-52 shrink-0 flex-col gap-2 rounded-2xl border-2 border-brand/25 bg-brand/5 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-bold text-brand">
                  <House className="h-5 w-5" /> Beban Rumah
                </span>
              </div>
              <p className="text-2xl leading-none font-extrabold">{teksDaya(beban, beban.total)} W</p>
              <p className="-mt-1 text-xs font-semibold text-slate-500">
                {beban.sumber === "pzem" ? (beban.dibagi ? "PZEM-004T · per kanal dibagi menurut rating" : "terukur PZEM-004T") : "PZEM-004T belum terbaca (cek inverter & kabel PZEM)"}
              </p>
              <div className="flex flex-col gap-1.5">
                {CHANNEL_IDS.map((id) => (
                  <div key={id} className={cx("flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold transition", s[id].on ? "bg-white text-ink shadow-sm" : "text-slate-400")}>
                    <ChannelIcon id={id} className={cx("h-4 w-4", s[id].on ? "text-brand" : "")} />
                    <span className="flex-1">{CHANNEL_META[id].short}</span>
                    <span className="whitespace-nowrap tabular-nums">{s[id].on ? teksDaya(beban, beban.perKanal[id]) : fmt(0, 1)} W</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {!loading && s.proteksi && (
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-danger">
          <TriangleAlert className="h-4 w-4" /> Beban diputus oleh proteksi aki.
        </p>
      )}
    </Card>
  );
}
