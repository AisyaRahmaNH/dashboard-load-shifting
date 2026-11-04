import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, GripVertical, Timer } from "lucide-react";
import { CHANNEL_META, arahArus, fmt, setPriority, teganganValid, type ChannelId, type Settings, type SystemState, type Telemetry } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, ChannelIcon, Countdown, PageHeading, cx } from "../components/ui";
import { ReplaySimulator } from "../components/ReplaySimulator";

const LAMP = {
  warn: "bg-warn shadow-[0_0_0_6px_rgba(245,158,11,0.2),0_0_18px_rgba(245,158,11,0.7)]",
  orange: "bg-orange-500 shadow-[0_0_0_6px_rgba(249,115,22,0.2),0_0_18px_rgba(249,115,22,0.7)]",
  danger: "bg-danger shadow-[0_0_0_6px_rgba(239,68,68,0.2),0_0_18px_rgba(239,68,68,0.7)]",
  off: "bg-slate-300",
};

/** Konstanta firmware (lsh_a02.ino, SPEC 7.41/7.46) yang ikut tampil di rumus */
const EFISIENSI_ISI = 0.9;
const ARUS_TIDAK_MENYUPLAI_A = -0.1;
const TEGANGAN_DARURAT = 12.0;
const ARUS_PENUH_A = 0.3;
const DT_DETIK = 2;

/** Langkah keputusan yang sedang berlaku menurut SoC (sama dengan firmware jalankanLoadShifting). */
function langkahSoc(t: Telemetry, set: Settings): 1 | 2 | 3 | 4 | null {
  if (!teganganValid(t)) return 4;
  if (t.soc === undefined || !Number.isFinite(t.soc)) return null;
  if (t.v < TEGANGAN_DARURAT) return 4;
  if (t.soc < set.socLepas) return 3;
  if (t.soc >= set.socNyala && t.i >= ARUS_TIDAK_MENYUPLAI_A) return 1;
  return 2;
}

export function Otomatis({ sys }: { sys: SystemState }) {
  const { telemetry: t, status: s, settings } = sys;
  const loading = !sys.ready;
  const step = loading ? null : langkahSoc(t, settings);
  const adaSoc = t.soc !== undefined && Number.isFinite(t.soc);
  const steps = [
    // SPEC 7.46: keputusan alat memakai SoC coulomb counting (firmware), bukan tegangan
    {
      n: 1,
      title: "SoC tinggi & sumber menutup beban",
      cond: `SoC ≥ ${fmt(settings.socNyala, 0)} % dan arus aki ≥ ${fmt(ARUS_TIDAK_MENYUPLAI_A, 1)} A selama ${settings.waitSec} s`,
      act: "Nyalakan 1 kanal AUTO berikutnya (urut prioritas), tidak dalam 10 menit setelah pelepasan",
      tone: "warn",
    },
    { n: 2, title: "Tahan", cond: `${fmt(settings.socLepas, 0)} % ≤ SoC < ${fmt(settings.socNyala, 0)} %, atau aki sedang menyuplai beban`, act: "Pertahankan kanal yang menyala", tone: "ok" },
    { n: 3, title: `SoC < ${fmt(settings.socLepas, 0)} %`, cond: `Bertahan ${settings.waitSec} s`, act: "Lepas kanal AUTO prioritas terendah, tunda penambahan 10 menit", tone: "orange" },
    {
      n: 4,
      title: "Pengaman tegangan & data",
      cond: `V < ${fmt(TEGANGAN_DARURAT, 1)} V selama 6 s (cadangan bila SoC meleset), atau tegangan/INA226 tidak terbaca`,
      act: "Lepas kanal prioritas terendah; data hilang → semua kanal AUTO OFF",
      tone: "danger",
    },
  ] as const;
  const toneBg = { warn: "bg-warn", ok: "bg-ok", orange: "bg-orange-500", danger: "bg-danger" };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Status Aki dan Prioritas Beban"
        desc="Keputusan alat memakai SoC aki dari coulomb counting ESP32 + INA226: beban dinyalakan satu per satu saat SoC tinggi, dilepas saat SoC turun, urut prioritas."
      />

      <Card>
        <CardTitle
          right={
            <span className="flex items-center gap-2 rounded-full bg-canvas px-3.5 py-1.5 text-sm font-semibold text-slate-600">
              <Timer className="h-4 w-4 text-brand" /> Keputusan berikutnya dalam{" "}
              <b className="min-w-[2ch] text-right text-base text-ink">{loading ? "–" : <Countdown target={sys.nextDecisionAt} />}</b> detik
            </span>
          }
        >
          Status Logika (SoC)
        </CardTitle>
        <p className="-mt-2 mb-4 text-sm text-slate-500">
          SoC sekarang <b className="text-ink">{adaSoc ? `${fmt(t.soc!, 1)} %` : "—"}</b>
          {adaSoc && ` (${t.soc_kal ? "terkalibrasi, pernah penuh" : "belum terkalibrasi"})`} · arus aki <b className="text-ink">{fmt(t.i, 2)} A</b> ·
          tegangan {teganganValid(t) ? `${fmt(t.v, 2)} V` : "tidak terbaca"}
          {t.dasar === "tegangan" && " · alat masih memakai tegangan karena SoC belum ada (firmware lama)"}
          {!loading && !adaSoc && teganganValid(t) && " · ESP32 belum mengirim SoC: unggah firmware terbaru"}
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((st) => {
            const active = step === st.n;
            return (
              <div key={st.n} className={cx("relative rounded-xl border-2 p-4 transition-all duration-500", active ? "border-brand bg-brand/5 shadow-lg shadow-brand/10" : "border-slate-100 bg-slate-50/60 opacity-70")}>
                <div className="flex items-center gap-3 pr-12">
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-extrabold text-white", active ? toneBg[st.tone] : "bg-slate-300")}>{st.n}</span>
                  <p className="leading-tight font-bold">{st.title}</p>
                </div>
                <p className="mt-2 text-sm text-slate-500">{st.cond}</p>
                <p className={cx("mt-2 text-sm font-bold", active ? "text-brand" : "text-slate-500")}>→ {st.act}</p>
                {active && <span className="absolute top-3 right-3 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">AKTIF</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-slate-100 pt-4">
          {[
            { label: `SoC ≥ ${fmt(settings.socNyala, 0)} % (siap tambah beban)`, on: step === 1, lamp: LAMP.warn },
            { label: `SoC < ${fmt(settings.socLepas, 0)} % (lepas beban)`, on: step === 3, lamp: LAMP.orange },
            { label: `Pengaman tegangan < ${fmt(TEGANGAN_DARURAT, 1)} V / data hilang`, on: step === 4, lamp: LAMP.danger },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-3 font-semibold">
              <span className={cx("h-4 w-4 rounded-full transition-all", l.on ? l.lamp : LAMP.off)} />
              <span className={l.on ? "text-ink" : "text-slate-400"}>{l.label}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Ambang SoC, waktu tunggu, dan kapasitas aki diatur di Pengaturan. Proteksi beban lebih ada di Simulasi Beban; firmware tidak memakai jendela jam.
        </p>
      </Card>

      <RumusSoc t={t} settings={settings} loading={loading} />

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


/** Rumus & perhitungan SoC coulomb counting (SPEC 7.27, 7.46) dengan angka alat sekarang. */
function RumusSoc({ t, settings, loading }: { t: Telemetry; settings: Settings; loading: boolean }) {
  const kap = settings.kapasitasAh;
  const adaSoc = t.soc !== undefined && Number.isFinite(t.soc);
  const soc = adaSoc ? t.soc! : null;
  const ah = soc === null ? null : (soc / 100) * kap;
  const i = t.i;
  const mengisi = i > 0;
  const ahPerJam = mengisi ? i * EFISIENSI_ISI : i; // + bertambah, − berkurang
  const dAh2s = (ahPerJam * DT_DETIK) / 3600;
  const pctPerJam = (ahPerJam / kap) * 100;
  // Perkiraan sampai ambang berikutnya pada arus sekarang
  let menuju: string | null = null;
  if (soc !== null && Math.abs(i) >= 0.05) {
    if (mengisi && soc < settings.socNyala) menuju = `±${fmtJam(((settings.socNyala - soc) / 100) * kap / ahPerJam)} lagi sampai SoC ${fmt(settings.socNyala, 0)} % (nyalakan beban)`;
    else if (!mengisi && soc > settings.socLepas) menuju = `±${fmtJam(((soc - settings.socLepas) / 100) * kap / -ahPerJam)} lagi sampai SoC ${fmt(settings.socLepas, 0)} % (lepas beban)`;
  }
  const baris = (label: string, nilai: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-1.5 last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold tabular-nums">{nilai}</span>
    </div>
  );
  return (
    <Card>
      <CardTitle>Rumus &amp; Perhitungan SoC</CardTitle>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            SoC dihitung ESP32 dari arus aki yang diukur INA226 tiap ±{DT_DETIK} detik (<i>coulomb counting</i>): Ah yang masuk ditambah, Ah yang keluar
            dikurangi. Layar PZEM-015 tidak dipakai (angka SoC-nya bukan hasil hitungan alat ini).
          </p>
          <div className="space-y-2 rounded-md border border-slate-300 bg-slate-50 p-4 font-mono text-sm leading-relaxed">
            <p>SoC = Ah<sub>tersimpan</sub> ÷ Kapasitas × 100 %</p>
            <p>Ah<sub>tersimpan</sub> (baru) = Ah<sub>tersimpan</sub> (lama) + ΔAh</p>
            <p>ΔAh = I × Δt × {fmt(EFISIENSI_ISI, 2)} &nbsp;(I &gt; 0, mengisi)</p>
            <p>ΔAh = I × Δt &nbsp;(I &lt; 0, menyuplai beban)</p>
            <p>Δt = {DT_DETIK} s = {fmt(DT_DETIK / 3600, 6)} jam</p>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>
              <b>{fmt(EFISIENSI_ISI * 100, 0)} %</b> = efisiensi pengisian aki timbal (tidak semua Ah yang masuk tersimpan).
            </li>
            <li>
              <b>Kalibrasi 100 % otomatis</b>: tegangan ≥ {fmt(settings.floatV - 0.1, 1)} V (float − 0,1) dan |I| &lt; {fmt(ARUS_PENUH_A, 1)} A selama 5 menit
              (charger/SCC sudah membatasi arus = aki penuh).
            </li>
            <li>
              <b>Nilai awal</b> (sekali, bila memori ESP32 kosong): perkiraan dari tegangan aki VRLA; setelah itu hanya coulomb counting. Nilai disimpan di
              memori ESP32 (tidak hilang saat mati listrik).
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-2 font-bold">Perhitungan dengan data alat sekarang</p>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat…</p>
          ) : (
            <div className="text-sm">
              {baris("Kapasitas aki", `${fmt(kap, 1)} Ah`)}
              {baris("SoC dari ESP32", soc === null ? "— (belum dikirim)" : `${fmt(soc, 1)} %${t.soc_kal ? "" : " (belum terkalibrasi)"}`)}
              {baris("Ah tersimpan", ah === null ? "—" : `${fmt(soc! / 100, 3)} × ${fmt(kap, 1)} = ${fmt(ah, 2)} Ah`)}
              {baris("Arus INA226 (I)", `${i > 0 ? "+" : ""}${fmt(i, 2)} A (${arahArus(i) === "isi" ? "mengisi" : arahArus(i) === "suplai" ? "menyuplai" : "diam"})`)}
              {baris(
                "ΔAh tiap 2 detik",
                `${fmt(i, 2)} × ${fmt(DT_DETIK / 3600, 6)}${mengisi ? ` × ${fmt(EFISIENSI_ISI, 2)}` : ""} = ${dAh2s >= 0 ? "+" : ""}${fmt(dAh2s, 5)} Ah`,
              )}
              {baris("Per jam (arus tetap)", `${ahPerJam >= 0 ? "+" : ""}${fmt(ahPerJam, 3)} Ah = ${pctPerJam >= 0 ? "+" : ""}${fmt(pctPerJam, 2)} % SoC`)}
              {t.ah_keluar !== undefined && baris("Ah keluar sejak terakhir penuh", `${fmt(t.ah_keluar, 2)} Ah`)}
              {menuju && baris("Perkiraan", menuju)}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function fmtJam(jam: number) {
  if (!Number.isFinite(jam) || jam <= 0) return "—";
  const m = Math.round(jam * 60);
  return m >= 60 ? `${Math.floor(m / 60)} jam ${m % 60} menit` : `${m} menit`;
}
