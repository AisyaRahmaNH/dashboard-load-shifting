import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, GripVertical, Timer } from "lucide-react";
import { CHANNEL_META, fmt, setPriority, type ChannelId, type Settings, type SystemState, type Telemetry } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, ChannelIcon, Countdown, PageHeading, cx } from "../components/ui";
import { ReplaySimulator } from "../components/ReplaySimulator";

const LAMP = {
  warn: "bg-warn shadow-[0_0_0_6px_rgba(245,158,11,0.2),0_0_18px_rgba(245,158,11,0.7)]",
  orange: "bg-orange-500 shadow-[0_0_0_6px_rgba(249,115,22,0.2),0_0_18px_rgba(249,115,22,0.7)]",
  danger: "bg-danger shadow-[0_0_0_6px_rgba(239,68,68,0.2),0_0_18px_rgba(239,68,68,0.7)]",
  off: "bg-slate-300",
};

/**
 * Konstanta firmware (firmware/lsh_a02/lsh_a02.ino versi 4 Nov 2026, SPEC 7.52) yang ikut tampil di aturan & rumus.
 * Hanya floatV, waitSec, dan prioritas yang bisa diubah dari dashboard; sisanya tetap di firmware.
 */
const KAPASITAS_AH = 27;
const EFISIENSI_CAS = 0.9;
const JAM_RATING = 20;
const ARUS_RATING_A = KAPASITAS_AH / JAM_RATING; // 1,35 A
const PEUKERT_K = 1.15;
const ARUS_DEADBAND_A = 0.05;
const ARUS_EKOR_A = 0.02 * KAPASITAS_AH; // 0,54 A
const MENIT_SINKRON = 3;
const MAKS_SOC_HITUNG = 99.5;
const BATAS_PENUH_SOC = 98;
const BATAS_LEPAS_SOC = 90;
const TEGANGAN_AMAN = 12.7; // cadangan proteksi firmware (SPEC 7.59: tetap 12,7 V, keputusan Aisya)
const DT_DETIK = 2.13; // INA226 dirata-rata 256 × 4,156 ms × 2

/**
 * Langkah keputusan yang sedang berlaku. Firmware mengirim `limit` = syarat tambah beban (aki PENUH & V ≥ float − 0,1)
 * dan `kuras` = syarat lepas beban (SoC < 90 % atau V < 12,7 V), jadi dashboard tidak menebak sendiri.
 */
function langkahFirmware(t: Telemetry, online: boolean): 1 | 2 | 3 | 4 {
  if (!online) return 4;
  if (t.kuras) return 3;
  if (t.limit) return 1;
  return 2;
}

export function Otomatis({ sys }: { sys: SystemState }) {
  const { telemetry: t, settings } = sys;
  const loading = !sys.ready;
  const step = loading ? null : langkahFirmware(t, sys.online);
  const adaSoc = t.soc !== undefined && Number.isFinite(t.soc);
  const vPenuh = settings.floatV - 0.1;
  const steps = [
    // SPEC 7.52: aturan firmware versi 4 Nov 2026 (jalankanLoadShifting)
    {
      n: 1,
      title: "Aki PENUH & tegangan tertahan",
      cond: `Status PENUH (sinkron) dan V ≥ ${fmt(vPenuh, 1)} V bertahan ${settings.waitSec} s`,
      act: "Nyalakan 1 kanal AUTO berikutnya (urut prioritas), tidak dalam 10 menit setelah pelepasan",
      tone: "warn",
    },
    { n: 2, title: "Tahan", cond: `SoC ≥ ${BATAS_LEPAS_SOC} % dan V ≥ ${fmt(TEGANGAN_AMAN, 1)} V, tetapi aki belum PENUH / tegangan turun`, act: "Pertahankan kanal yang menyala", tone: "ok" },
    { n: 3, title: `SoC < ${BATAS_LEPAS_SOC} % atau V < ${fmt(TEGANGAN_AMAN, 1)} V`, cond: "Bertahan 6 s", act: "Lepas kanal AUTO prioritas terendah, tunda penambahan 10 menit", tone: "orange" },
    { n: 4, title: "Data aki hilang", cond: "INA226 tidak terbaca > 10 s (alat terputus dari dashboard)", act: "Semua kanal AUTO OFF", tone: "danger" },
  ] as const;
  const toneBg = { warn: "bg-warn", ok: "bg-ok", orange: "bg-orange-500", danger: "bg-danger" };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Status Aki dan Prioritas Beban"
        desc="Keputusan alat memakai SoC aki dari coulomb counting ESP32 + INA226: beban dinyalakan satu per satu saat aki PENUH dan PV masih surplus, dilepas saat SoC turun di bawah 90 %, urut prioritas."
      />

      <Card id="status-logika">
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
          SoC sekarang <b className="text-ink">{adaSoc ? `${fmt(t.soc!, 1)} %` : "—"}</b> · arus aki <b className="text-ink">{fmt(t.i, 2)} A</b> · tegangan{" "}
          <b className="text-ink">{fmt(t.v, 2)} V</b>
          {!loading && !adaSoc && " · SoC belum punya acuan (menunggu aki penuh atau istirahat 30 menit)"}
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
            { label: `Aki PENUH & V ≥ ${fmt(vPenuh, 1)} V (siap tambah beban)`, on: step === 1, lamp: LAMP.warn },
            { label: `SoC < ${BATAS_LEPAS_SOC} % atau V < ${fmt(TEGANGAN_AMAN, 1)} V (lepas beban)`, on: step === 3, lamp: LAMP.orange },
            { label: "Data aki hilang", on: step === 4, lamp: LAMP.danger },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-3 font-semibold">
              <span className={cx("h-4 w-4 rounded-full transition-all", l.on ? l.lamp : LAMP.off)} />
              <span className={l.on ? "text-ink" : "text-slate-400"}>{l.label}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Urutan prioritas diatur di kartu Prioritas Kanal di bawah; tegangan float, waktu tunggu, ambang SoC 90 %, 12,7 V, dan kapasitas {KAPASITAS_AH} Ah tetap di firmware.
          Proteksi beban lebih ada di Simulasi Beban.
        </p>
      </Card>

      <RumusSoc t={t} settings={settings} loading={loading} />

      <PriorityCard priority={sys.priority} />
      <div id="simulator-replay" className="scroll-mt-28">
        <ReplaySimulator sys={sys} />
      </div>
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
    <Card id="prioritas-kanal">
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


/** Rumus & perhitungan SoC coulomb counting firmware (SPEC 7.52) dengan angka alat sekarang. */
function RumusSoc({ t, settings, loading }: { t: Telemetry; settings: Settings; loading: boolean }) {
  const adaSoc = t.soc !== undefined && Number.isFinite(t.soc);
  const soc = adaSoc ? t.soc! : null;
  const ah = soc === null ? null : (soc / 100) * KAPASITAS_AH;
  const i = t.i;
  const diam = Math.abs(i) < ARUS_DEADBAND_A;
  const mengisi = !diam && i > 0;
  const peukert = !diam && !mengisi && -i > ARUS_RATING_A;
  const iEfektif = peukert ? ARUS_RATING_A * Math.pow(-i / ARUS_RATING_A, PEUKERT_K) : -i;
  const ahPerJam = diam ? 0 : mengisi ? i * EFISIENSI_CAS : -iEfektif; // + bertambah, − berkurang
  const dAh = (ahPerJam * DT_DETIK) / 3600;
  const pctPerJam = (ahPerJam / KAPASITAS_AH) * 100;
  let menuju: string | null = null;
  if (soc !== null && !diam) {
    if (mengisi && soc < MAKS_SOC_HITUNG) menuju = `±${fmtJam((((MAKS_SOC_HITUNG - soc) / 100) * KAPASITAS_AH) / ahPerJam)} lagi sampai ${fmt(MAKS_SOC_HITUNG, 1)} % (lalu menunggu sinkron PENUH)`;
    else if (!mengisi && soc > BATAS_LEPAS_SOC) menuju = `±${fmtJam((((soc - BATAS_LEPAS_SOC) / 100) * KAPASITAS_AH) / -ahPerJam)} lagi sampai SoC ${BATAS_LEPAS_SOC} % (lepas beban)`;
  }
  const baris = (label: string, nilai: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-1.5 last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold tabular-nums">{nilai}</span>
    </div>
  );
  const f6 = fmt(DT_DETIK / 3600, 6);
  return (
    <Card id="rumus-soc">
      <CardTitle>Rumus &amp; Perhitungan SoC</CardTitle>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            SoC dihitung ESP32 dari arus aki yang diukur INA226 (<i>coulomb counting</i>). INA226 merata-rata arus ±{fmt(DT_DETIK, 2)} detik, lalu arus itu
            dikali selang waktu nyata antar sampel, jadi tidak ada waktu yang lolos dari hitungan.
          </p>
          <div className="space-y-2 rounded-md border border-slate-300 bg-slate-50 p-4 font-mono text-sm leading-relaxed">
            <p>SoC = Ah<sub>tersisa</sub> ÷ {KAPASITAS_AH} Ah × 100 %</p>
            <p>Ah<sub>tersisa</sub> (baru) = Ah<sub>tersisa</sub> (lama) + ΔAh</p>
            <p>Mengisi (I &gt; 0): ΔAh = I × Δt × {fmt(EFISIENSI_CAS, 2)}</p>
            <p>Membuang, |I| ≤ {fmt(ARUS_RATING_A, 2)} A: ΔAh = I × Δt</p>
            <p>
              Membuang, |I| &gt; {fmt(ARUS_RATING_A, 2)} A: ΔAh = −{fmt(ARUS_RATING_A, 2)} × (|I| ÷ {fmt(ARUS_RATING_A, 2)})<sup>{fmt(PEUKERT_K, 2)}</sup> × Δt
            </p>
            <p>|I| &lt; {fmt(ARUS_DEADBAND_A, 2)} A dianggap 0 · Δt ≈ {fmt(DT_DETIK, 2)} s = {f6} jam</p>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>
              <b>{fmt(EFISIENSI_CAS * 100, 0)} %</b> = efisiensi coulomb saat mengisi aki timbal. <b>Peukert {fmt(PEUKERT_K, 2)}</b>: arus buang di atas arus rating
              20 jam ({fmt(ARUS_RATING_A, 2)} A) menguras kapasitas efektif lebih cepat.
            </li>
            <li>
              <b>Sinkron PENUH</b>: V ≥ {fmt(settings.floatV - 0.1, 1)} V (float − 0,1) dan |I| ≤ {fmt(ARUS_EKOR_A, 2)} A (2 % C) selama {MENIT_SINKRON} menit → SoC
              = 100 % dan status PENUH. Sebelum itu hasil hitungan dibatasi {fmt(MAKS_SOC_HITUNG, 1)} %; status PENUH lepas bila SoC &lt; {BATAS_PENUH_SOC} %.
            </li>
            <li>
              <b>Nilai awal</b> (bila memori ESP32 kosong): dari tabel tegangan istirahat (OCV) setelah aki diam 30 menit, maksimal 95 %, atau langsung 100 %
              saat sinkron penuh pertama. SoC disimpan di memori ESP32 dan dipulihkan saat menyala lagi.
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-2 font-bold">Perhitungan dengan data alat sekarang</p>
          {loading ? (
            <p className="text-sm text-slate-500">Memuat…</p>
          ) : (
            <div className="text-sm">
              {baris("Kapasitas aki (tetap di firmware)", `${KAPASITAS_AH} Ah`)}
              {baris("SoC dari ESP32", soc === null ? "— (belum punya acuan)" : `${fmt(soc, 1)} %`)}
              {baris("Ah tersisa", ah === null ? "—" : `${fmt(soc! / 100, 3)} × ${KAPASITAS_AH} = ${fmt(ah, 2)} Ah`)}
              {baris("Arus INA226 (I)", `${i > 0 ? "+" : ""}${fmt(i, 2)} A (${diam ? "di bawah deadband, tidak dihitung" : mengisi ? "mengisi" : peukert ? "membuang, koreksi Peukert" : "membuang"})`)}
              {baris(
                `ΔAh tiap ±${fmt(DT_DETIK, 2)} detik`,
                diam
                  ? "0 Ah"
                  : mengisi
                    ? `${fmt(i, 2)} × ${f6} × ${fmt(EFISIENSI_CAS, 2)} = +${fmt(dAh, 5)} Ah`
                    : peukert
                      ? `−${fmt(ARUS_RATING_A, 2)} × (${fmt(-i, 2)} ÷ ${fmt(ARUS_RATING_A, 2)})^${fmt(PEUKERT_K, 2)} × ${f6} = ${fmt(dAh, 5)} Ah`
                      : `${fmt(i, 2)} × ${f6} = ${fmt(dAh, 5)} Ah`,
              )}
              {baris("Per jam (arus tetap)", `${ahPerJam >= 0 ? "+" : ""}${fmt(ahPerJam, 3)} Ah = ${pctPerJam >= 0 ? "+" : ""}${fmt(pctPerJam, 2)} % SoC`)}
              {menuju && baris("Perhitungan waktu", menuju)}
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
