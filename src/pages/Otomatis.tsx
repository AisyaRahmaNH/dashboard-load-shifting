import { useState } from "react";
import { ChevronDown, ChevronUp, GripVertical, Timer } from "lucide-react";
import { CHANNEL_META, fmt, logicStep, setPriority, type ChannelId, type SystemState } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, ChannelIcon, Countdown, PageHeading, cx } from "../components/ui";
import { ReplaySimulator } from "../components/ReplaySimulator";

const LAMP = {
  warn: "bg-warn shadow-[0_0_0_6px_rgba(245,158,11,0.2),0_0_18px_rgba(245,158,11,0.7)]",
  orange: "bg-orange-500 shadow-[0_0_0_6px_rgba(249,115,22,0.2),0_0_18px_rgba(249,115,22,0.7)]",
  danger: "bg-danger shadow-[0_0_0_6px_rgba(239,68,68,0.2),0_0_18px_rgba(239,68,68,0.7)]",
  off: "bg-slate-300",
};

export function Otomatis({ sys }: { sys: SystemState }) {
  const { telemetry: t, status: s, settings } = sys;
  const step = logicStep(t, s);
  const loading = !sys.ready;
  const steps = [
    // CSTC v2 (SPEC 4): syarat harus bertahan selama waktu tunggu; di luar jendela kanal AUTO OFF
    { n: 1, title: "Aki penuh & SCC membatasi", cond: `V ≥ ${fmt(settings.floatV - 0.1, 1)} V, |I| ≤ 0,15 A selama ${settings.waitSec} s`, act: "Nyalakan 1 kanal AUTO berikutnya (urut prioritas)", tone: "warn" },
    { n: 2, title: "Tahan", cond: `Tidak membatasi & tidak terkuras · jendela ${settings.windowStart}–${settings.windowEnd}`, act: "Pertahankan; di luar jendela kanal AUTO OFF", tone: "ok" },
    { n: 3, title: `Aki terkuras > ${fmt(settings.kurasA, 1)} A`, cond: `Bertahan ${settings.waitSec} s`, act: "Lepas kanal prioritas terendah, kunci 10 menit", tone: "orange" },
    { n: 4, title: `V ≤ ${fmt(settings.protV, 1)} V selama 10 s`, cond: `Lepas lagi di ≥ ${fmt(settings.protV + 0.5, 1)} V`, act: "Semua OFF (proteksi), termasuk MANUAL", tone: "danger" },
  ] as const;
  const toneBg = { warn: "bg-warn", ok: "bg-ok", orange: "bg-orange-500", danger: "bg-danger" };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading title="Otomatis – Logika CSTC" desc="CSTC v2: kanal dinyalakan satu per satu selama SCC membatasi, dilepas saat aki terkuras, mati di luar jendela dan saat proteksi." />

      <Card>
        <CardTitle
          right={
            <span className="flex items-center gap-2 rounded-full bg-canvas px-3.5 py-1.5 text-sm font-semibold text-slate-600">
              <Timer className="h-4 w-4 text-brand" /> Keputusan berikutnya dalam{" "}
              <b className="min-w-[2ch] text-right text-base text-ink">{loading ? "–" : <Countdown target={sys.nextDecisionAt} />}</b> detik
            </span>
          }
        >
          Status Logika
        </CardTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((st) => {
            const active = loading ? false : step === st.n;
            return (
              <div key={st.n} className={cx("relative rounded-xl border-2 p-4 transition-all duration-500", active ? "border-brand bg-brand/5 shadow-lg shadow-brand/10" : "border-slate-100 bg-slate-50/60 opacity-70")}>
                <div className="flex items-center gap-3">
                  <span className={cx("flex h-9 w-9 items-center justify-center rounded-full font-extrabold text-white", active ? toneBg[st.tone] : "bg-slate-300")}>{st.n}</span>
                  <p className="leading-tight font-bold">{st.title}</p>
                </div>
                <p className="mt-2 text-sm text-slate-500">{st.cond}</p>
                <p className={cx("mt-2 text-sm font-bold", active ? "text-brand" : "text-slate-500")}>→ {st.act}</p>
                {active && <span className="absolute top-3 right-3 rounded-full bg-brand px-2 py-0.5 text-[0.65rem] font-bold text-white">AKTIF</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-slate-100 pt-4">
          {[
            { label: "SCC membatasi (surplus)", on: t.limit && !s.proteksi, lamp: LAMP.warn },
            { label: "Aki terkuras", on: t.kuras && !s.proteksi, lamp: LAMP.orange },
            { label: "Proteksi aktif", on: s.proteksi, lamp: LAMP.danger },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-3 font-semibold">
              <span className={cx("h-4 w-4 rounded-full transition-all", l.on ? l.lamp : LAMP.off)} />
              <span className={l.on ? "text-ink" : "text-slate-400"}>{l.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <PriorityCard priority={sys.priority} />
      <ReplaySimulator sys={sys} />
    </div>
  );
}

function PriorityCard({ priority }: { priority: ChannelId[] }) {
  const [drag, setDrag] = useState<number | null>(null);
  const { bisaAtur } = useAkses();
  const move = (from: number, to: number) => {
    if (!bisaAtur || to < 0 || to >= priority.length || from === to) return;
    const next = [...priority];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setPriority(next);
  };
  return (
    <Card>
      <CardTitle right={<span className="text-sm text-slate-500">{bisaAtur ? "Seret untuk mengurutkan" : "Hanya admin yang bisa mengubah urutan"}</span>}>Prioritas Kanal</CardTitle>
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {priority.map((id, k) => (
          <li
            key={id}
            draggable={bisaAtur}
            onDragStart={() => setDrag(k)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag !== null) move(drag, k);
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
            className={cx(
              "flex items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-white p-3 transition",
              bisaAtur && "cursor-grab active:cursor-grabbing",
              drag === k && "opacity-40",
            )}
          >
            {bisaAtur && <GripVertical className="h-5 w-5 text-slate-400" />}
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-extrabold text-white">{k + 1}</span>
            <ChannelIcon id={id} className="h-5 w-5 text-slate-500" />
            <div className="flex-1 leading-tight">
              <p className="font-bold">{CHANNEL_META[id].name}</p>
              <p className="text-xs text-slate-500">{CHANNEL_META[id].code} · {CHANNEL_META[id].watt} W · {k === 0 ? "dinyalakan pertama" : k === 2 ? "dilepas pertama" : "tengah"}</p>
            </div>
            <div className={cx("flex flex-col", !bisaAtur && "hidden")}>
              <button aria-label="Naikkan" onClick={() => move(k, k - 1)} disabled={k === 0} className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ChevronUp className="h-4 w-4" /></button>
              <button aria-label="Turunkan" onClick={() => move(k, k + 1)} disabled={k === 2} className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ChevronDown className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

