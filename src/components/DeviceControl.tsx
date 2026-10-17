import { RotateCcw } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, allToAuto, allToManual, fmtClock, type Status } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, ChannelIcon, ModeChip, RelayDot, Skeleton, Toggle, btnGhost, cx, useCommand } from "./ui";

export function DeviceControl({ s, offline, loading, lastSeen }: { s: Status; offline: boolean; loading: boolean; lastSeen: number }) {
  const send = useCommand();
  const { bisaKontrol } = useAkses();
  const kunci = offline || !bisaKontrol;
  const allAuto = CHANNEL_IDS.every((id) => s[id].mode === "AUTO");
  return (
    <Card offline={offline} offlineText={`Alat terputus – menampilkan data terakhir pukul ${fmtClock(lastSeen)}`} className="flex h-full flex-col">
      <CardTitle right={!bisaKontrol && <span className="text-sm font-semibold text-slate-400">Mode lihat saja</span>}>Kontrol Perangkat</CardTitle>
      <div className="flex flex-1 flex-col gap-2.5">
        {CHANNEL_IDS.map((id) => {
          const c = s[id];
          const want = c.mode === "MANUAL" ? !!c.want : c.on;
          const blocked = s.proteksi && c.mode === "MANUAL" && c.want;
          return loading ? (
            <Skeleton key={id} className="h-[4.5rem] w-full" />
          ) : (
            <div key={id} className={cx("flex items-center gap-3 rounded-xl border px-3 py-2.5 transition", c.on ? "border-ok/30 bg-ok/5" : "border-slate-200 bg-slate-50/60")}>
              <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", c.on ? "bg-ok/15 text-ok" : "bg-slate-200/70 text-slate-500")}>
                <ChannelIcon id={id} className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate font-bold">
                  <span className="text-slate-400">{CHANNEL_META[id].code}</span> {CHANNEL_META[id].name}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                  <ModeChip mode={c.mode} /> {CHANNEL_META[id].watt} W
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
