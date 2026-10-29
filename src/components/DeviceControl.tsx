import { RotateCcw } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, allToAuto, allToManual, fmt, fmtClock, teksDaya, fmtClockDetik, fmtDate, type ChannelId, type DayaBeban, type Perubahan, type Status } from "../services/dataService";
import { awalHariWIB, useJam } from "../services/jam";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, ChannelIcon, ModeChip, RelayDot, Skeleton, Toggle, btnGhost, cx, useCommand } from "./ui";

const SOROT_MS = 5000; // kanal yang baru berubah disorot selama ini

/** "AUTO ON · 15:21:04 · SCC membatasi, aki penuh" (hari lain: tanggal + jam) */
function keterangan(p: Perubahan, now: number) {
  const jam = p.ts >= awalHariWIB(now) ? fmtClockDetik(p.ts) : `${fmtDate(p.ts)} ${fmtClock(p.ts)}`;
  return [p.jenis, jam, p.alasan ?? (p.oleh === "CSTC" ? "oleh CSTC" : `oleh ${p.oleh.toLowerCase()}`)].join(" · ");
}

export function DeviceControl({
  s,
  daya,
  perubahan,
  offline,
  loading,
  lastSeen,
  labelAsli = false,
}: {
  s: Status;
  /** daya beban dari PZEM-004T (SPEC 7.19) */
  daya: DayaBeban;
  perubahan: Record<ChannelId, Perubahan | null>;
  offline: boolean;
  loading: boolean;
  lastSeen: number;
  /** mode Request: kartu lain menampilkan simulasi, kontrol ini tetap alat asli */
  labelAsli?: boolean;
}) {
  const send = useCommand();
  const now = useJam();
  const { bisaKontrol } = useAkses();
  const kunci = offline || !bisaKontrol;
  const allAuto = CHANNEL_IDS.every((id) => s[id].mode === "AUTO");
  return (
    <Card offline={offline} offlineText={`Alat terputus – menampilkan data terakhir pukul ${fmtClock(lastSeen)}`} className="flex h-full flex-col">
      <CardTitle
        right={
          <span className="flex items-center gap-2">
            {labelAsli && <span className="rounded-full bg-ok/12 px-2.5 py-0.5 text-xs font-bold text-[#15803d]">ALAT ASLI</span>}
            {!bisaKontrol && <span className="text-sm font-semibold text-slate-400">Mode lihat saja</span>}
          </span>
        }
      >
        Kontrol Perangkat
      </CardTitle>
      <div className="flex flex-1 flex-col gap-2.5">
        {CHANNEL_IDS.map((id) => {
          const c = s[id];
          const want = c.mode === "MANUAL" ? !!c.want : c.on;
          const blocked = s.proteksi && c.mode === "MANUAL" && c.want;
          const p = perubahan[id];
          const sorot = !!p?.langsung && now - p.ts < SOROT_MS;
          return loading ? (
            <Skeleton key={id} className="h-[4.5rem] w-full" />
          ) : (
            <div
              key={id}
              className={cx(
                "flex items-center gap-3 rounded-xl border px-3 py-2.5 transition",
                c.on ? "border-ok/30 bg-ok/5" : "border-slate-200 bg-slate-50/60",
                sorot && "sorot ring-2 ring-brand ring-offset-2",
              )}
            >
              <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", c.on ? "bg-ok/15 text-ok" : "bg-slate-200/70 text-slate-500")}>
                <ChannelIcon id={id} className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate font-bold">
                  <span className="text-slate-400">{CHANNEL_META[id].code}</span> {CHANNEL_META[id].name}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                  <ModeChip mode={c.mode} />
                  <span title={`Nominal ${CHANNEL_META[id].watt} W`}>
                    {c.on ? teksDaya(daya, daya.perKanal[id]) : fmt(0, 1)} W{daya.sumber === "pzem" ? (daya.dibagi && c.on ? " ≈ PZEM" : " PZEM") : c.on ? " · PZEM belum terbaca" : ""}
                  </span>
                </p>
                <p className="mt-1 truncate text-xs text-slate-500" title={p ? keterangan(p, now) : undefined}>
                  {p ? keterangan(p, now) : "Belum ada perubahan tercatat"}
                </p>
              </div>
              <RelayDot on={c.on} blocked={blocked} />
              <Toggle label={`Nyalakan ${CHANNEL_META[id].name}`} on={want} disabled={kunci} onChange={(v) => send({ channel: id, mode: "MANUAL", on: v })} />
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-canvas p-3">
        <div className="leading-tight">
          <p className="font-bold">Mode Otomatis</p>
          <p className="text-xs text-slate-500">{allAuto ? "Logika CSTC mengatur semua kanal" : "Sebagian kanal manual"}</p>
        </div>
        <Toggle size="lg" label="Mode Otomatis" on={allAuto} disabled={kunci} onChange={(v) => (v ? allToAuto() : allToManual())} />
      </div>
      <button className={cx(btnGhost, "mt-3")} disabled={kunci || allAuto} onClick={allToAuto}>
        <RotateCcw className="h-4 w-4" /> Semua ke AUTO
      </button>
    </Card>
  );
}
