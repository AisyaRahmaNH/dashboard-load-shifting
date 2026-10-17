import { useState, type ReactNode } from "react";
import { Check, Lock, Radio, Save } from "lucide-react";
import { fmtClock, saveSettings, setScenario, type Scenario, type Settings, type SystemState } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, PageHeading, Toggle, btnPrimary, cx } from "../components/ui";

function Field({ label, hint, unit, children }: { label: string; hint?: string; unit?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-semibold">{label}</span>
      <span className="flex items-center gap-2">
        {children}
        {unit && <span className="w-16 text-sm font-semibold text-slate-400">{unit}</span>}
      </span>
      {hint && <span className="text-xs text-slate-400">{hint}</span>}
    </label>
  );
}
const input = "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-bold tabular-nums outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/15 disabled:cursor-not-allowed disabled:text-slate-500";

export function Pengaturan({ sys }: { sys: SystemState }) {
  const [d, setD] = useState<Settings>(sys.settings);
  const [saved, setSaved] = useState(false);
  const { bisaAtur } = useAkses();
  const num = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setD({ ...d, [k]: parseFloat(e.target.value.replace(",", ".")) || 0 });
    setSaved(false);
  };
  const txt = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setD({ ...d, [k]: e.target.value });
    setSaved(false);
  };
  const dirty = JSON.stringify(d) !== JSON.stringify(sys.settings);
  const scenarios: { k: Scenario; label: string; desc: string }[] = [
    { k: "normal", label: "Normal", desc: "Data berjalan wajar" },
    { k: "proteksi", label: "Proteksi aki", desc: "V ≤ ambang, semua OFF" },
    { k: "offline", label: "Alat offline", desc: "Koneksi terputus" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Pengaturan"
        desc="Parameter aktif logika CSTC dan koneksi ke alat."
        right={
          <button
            className={btnPrimary}
            disabled={!dirty || !bisaAtur}
            onClick={() => {
              saveSettings(d);
              setSaved(true);
            }}
          >
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />} {saved ? "Tersimpan" : "Simpan"}
          </button>
        }
      />
      {!bisaAtur && (
        <p className="-mt-2 flex items-center gap-2 rounded-xl bg-slate-200/60 px-4 py-3 font-semibold text-slate-600">
          <Lock className="h-5 w-5 shrink-0" /> Hanya admin yang bisa mengubah pengaturan. Kamu bisa melihat nilai yang sedang aktif.
        </p>
      )}
      <fieldset disabled={!bisaAtur} className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardTitle>Parameter Logika</CardTitle>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Field label="Tegangan float" unit="V" hint="Batas pengisian penuh SCC"><input className={input} inputMode="decimal" value={String(d.floatV).replace(".", ",")} onChange={num("floatV")} /></Field>
            <Field label="Ambang kuras" unit="A" hint="Arus negatif yang dianggap terkuras"><input className={input} inputMode="decimal" value={String(d.kurasA).replace(".", ",")} onChange={num("kurasA")} /></Field>
            <Field label="Tegangan proteksi" unit="V" hint="Di bawah/sama dengan ini semua kanal OFF"><input className={input} inputMode="decimal" value={String(d.protV).replace(".", ",")} onChange={num("protV")} /></Field>
            <Field label="Waktu tunggu keputusan" unit="detik" hint="Jeda antar keputusan ON/OFF"><input className={input} inputMode="numeric" value={d.waitSec} onChange={num("waitSec")} /></Field>
            <Field label="Jendela operasi" hint="Logika load shifting hanya aktif di jam ini">
              <input type="time" className={input} value={d.windowStart} onChange={txt("windowStart")} />
              <span className="font-bold text-slate-400">–</span>
              <input type="time" className={input} value={d.windowEnd} onChange={txt("windowEnd")} />
            </Field>
            <Field label="Tarif listrik" unit="Rp/kWh" hint="Dipakai untuk estimasi penghematan"><input className={input} inputMode="decimal" value={String(d.tarif).replace(".", ",")} onChange={num("tarif")} /></Field>
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-canvas p-4">
            <div>
              <p className="font-bold">Mode DEMO</p>
              <p className="text-sm text-slate-500">Memakai data tiruan. Matikan untuk menunggu data asli dari broker MQTT.</p>
            </div>
            <Toggle size="lg" label="Mode DEMO" on={d.demo} onChange={(v) => { setD({ ...d, demo: v }); setSaved(false); }} />
          </div>
        </Card>

        <div className="flex flex-col gap-5 xl:col-span-2">
          <Card>
            <CardTitle
              right={
                <span className={cx("flex items-center gap-2 rounded-full px-3 py-1 text-sm font-bold", sys.online ? "bg-ok/12 text-[#15803d]" : "bg-danger/12 text-danger")}>
                  <span className={cx("h-2 w-2 rounded-full", sys.online ? "bg-ok" : "bg-danger")} />
                  {sys.online ? "Terhubung" : "Terputus"}
                </span>
              }
            >
              Koneksi
            </CardTitle>
            <div className="flex flex-col gap-4">
              <Field label="Alamat broker MQTT (WebSocket)"><input className={cx(input, "font-mono !text-sm")} value={d.broker} onChange={txt("broker")} /></Field>
              <Field label="Prefix topik" hint={`Contoh: ${d.topicPrefix}/telemetri · /status · /perintah`}><input className={cx(input, "font-mono !text-sm")} value={d.topicPrefix} onChange={txt("topicPrefix")} /></Field>
              <p className="rounded-xl bg-canvas px-3.5 py-2.5 text-sm text-slate-600">
                Sumber data: <b>{sys.settings.demo ? "DEMO (data tiruan)" : "Broker MQTT"}</b> · Data terakhir <b>{fmtClock(sys.lastSeen)}</b>
              </p>
            </div>
          </Card>

          {sys.settings.demo && (
            <Card>
              <CardTitle right={<Radio className="h-5 w-5 text-slate-400" />}>Skenario Demo</CardTitle>
              <p className="-mt-2 mb-3 text-sm text-slate-500">Picu keadaan khusus untuk presentasi expo.</p>
              <div className="grid grid-cols-3 gap-2">
                {scenarios.map((s) => (
                  <button
                    key={s.k}
                    onClick={() => setScenario(s.k)}
                    className={cx("rounded-xl border-2 p-3 text-left transition", sys.scenario === s.k ? (s.k === "normal" ? "border-ok bg-ok/8" : s.k === "proteksi" ? "border-danger bg-danger/8" : "border-slate-500 bg-slate-100") : "border-slate-100 hover:border-slate-200")}
                  >
                    <p className="font-bold">{s.label}</p>
                    <p className="text-xs text-slate-500">{s.desc}</p>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      </fieldset>
    </div>
  );
}
