import { Eye, Info, RotateCcw } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, allToAuto, dayaBeban, fmt, teksDaya, fmtClock, fmtDuration, type ChannelId, type SystemState } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, ChannelIcon, PageHeading, RelayDot, btnGhost, cx, useCommand } from "../components/ui";

const OPTS = ["AUTO", "MANUAL ON", "MANUAL OFF"] as const;

export function KontrolManual({ sys }: { sys: SystemState }) {
  const send = useCommand();
  const offline = !sys.online;
  const daya = dayaBeban(sys.telemetry, sys.status); // SPEC 7.19: beban dari PZEM-004T
  const { bisaKontrol } = useAkses();
  const pick = (id: ChannelId, o: (typeof OPTS)[number]) =>
    send(o === "AUTO" ? { channel: id, mode: "AUTO" } : { channel: id, mode: "MANUAL", on: o === "MANUAL ON" });
  return (
    <div>
      <PageHeading
        title="Kontrol Manual"
        desc="Ambil alih tiap kanal secara langsung, atau serahkan kembali ke logika otomatis."
        right={
          <button className={btnGhost} onClick={allToAuto} disabled={offline || !bisaKontrol}>
            <RotateCcw className="h-4 w-4" /> Kembalikan semua ke AUTO
          </button>
        }
      />
      {!bisaKontrol && (
        <p className="mb-5 flex items-center gap-2 rounded-xl bg-warn/10 px-4 py-3 font-semibold text-[#92400e]">
          <Eye className="h-5 w-5 shrink-0" /> Mode lihat saja: akun tamu tidak bisa mengubah kanal.
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {CHANNEL_IDS.map((id) => {
          const c = sys.status[id];
          const current = c.mode === "AUTO" ? "AUTO" : c.want ? "MANUAL ON" : "MANUAL OFF";
          const blocked = sys.status.proteksi && c.mode === "MANUAL" && c.want;
          return (
            <Card key={id} offline={offline} offlineText={`Alat terputus – menampilkan data terakhir pukul ${fmtClock(sys.lastSeen)}`} className="flex flex-col gap-5">
              <div className="flex items-center gap-4">
                <span className={cx("flex h-16 w-16 items-center justify-center rounded-2xl transition", c.on ? "bg-ok/15 text-ok" : "bg-slate-100 text-slate-400")}>
                  <ChannelIcon id={id} className="h-8 w-8" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-bold text-slate-400">{CHANNEL_META[id].code}</p>
                  <h3 className="text-xl font-extrabold">{CHANNEL_META[id].name}</h3>
                </div>
                <div className="ml-auto flex flex-col items-end gap-1">
                  <RelayDot on={c.on} blocked={blocked} />
                  <span className={cx("text-xs font-bold", c.on ? "text-ok" : blocked ? "text-danger" : "text-slate-400")}>
                    {c.on ? "RELAI ON" : "RELAI OFF"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label={`Mode ${CHANNEL_META[id].name}`}>
                {OPTS.map((o) => (
                  <button
                    key={o}
                    role="radio"
                    aria-checked={current === o}
                    disabled={!bisaKontrol}
                    onClick={() => pick(id, o)}
                    className={cx(
                      "rounded-lg px-1 py-3 text-sm font-bold transition disabled:cursor-not-allowed",
                      current === o
                        ? o === "AUTO"
                          ? "bg-brand text-white shadow"
                          : o === "MANUAL ON"
                            ? "bg-ok text-white shadow"
                            : "bg-slate-600 text-white shadow"
                        : "text-slate-500 enabled:hover:bg-white",
                    )}
                  >
                    {o}
                  </button>
                ))}
              </div>

              {c.mode === "MANUAL" && (
                <p className="flex items-start gap-2 rounded-xl bg-warn/10 px-3.5 py-2.5 text-sm font-semibold text-[#92400e]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  {blocked ? "Proteksi aki aktif – perintah ON sementara ditimpa. " : ""}
                  Mode manual: kanal ini tidak akan dinyalakan atau dimatikan otomatis. Hanya proteksi aki (≤ {fmt(sys.settings.protV, 1)} V) yang tetap bisa mematikannya.
                </p>
              )}

              <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
                <div>
                  <dt className="text-xs font-semibold text-slate-400">{daya.sumber === "pzem" ? "Daya terukur (PZEM)" : "Daya (PZEM belum terbaca)"}</dt>
                  <dd className="text-2xl font-extrabold">
                    {sys.status[id].on ? teksDaya(daya, daya.perKanal[id]) : fmt(0, 1)}
                    <span className="ml-0.5 text-sm text-slate-400"> W</span>
                  </dd>
                  <dd className="text-xs text-slate-400">nominal {CHANNEL_META[id].watt} W{daya.dibagi && sys.status[id].on ? " · dibagi menurut rating" : ""}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-slate-400">Menyala hari ini</dt>
                  <dd className="text-2xl font-extrabold">{fmtDuration(sys.today.runtimeSec[id])}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-slate-400">Perubahan terakhir</dt>
                  <dd className="text-2xl font-extrabold">{sys.today.lastChange[id] ? fmtClock(sys.today.lastChange[id]) : "–"}</dd>
                </div>
              </dl>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
