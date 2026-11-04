import { useState } from "react";
import { Eye, FlaskConical, History, Info, Play, Radio, Square } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHANNEL_IDS, CHANNEL_META, fmt, fmtClockDetik, type SystemState } from "../services/dataService";
import { useJam } from "../services/jam";
import { useAkses } from "../services/sesi";
import {
  ALAT,
  PROFIL,
  PURWARUPA,
  RUMAH,
  SKALA,
  SKENARIO,
  aturAlat,
  aturBatas,
  aturKwhHarian,
  aturLain,
  aturProfil,
  aturRelai,
  hentikanSimulasi,
  cariProfil,
  hitung,
  kePurwarupa,
  keRumah,
  menitSekarang,
  KECEPATAN,
  aturKecepatan,
  keJamAsli,
  mulaiSimulasi,
  pakaiSkenario,
  profilRumah,
  teksJam,
  teksRumah,
  type KeadaanSim,
  useSimulasiBeban,
} from "../services/simulasiBeban";
import { Card, CardTitle, ChannelIcon, PageHeading, Toggle, btnPrimary, cx } from "../components/ui";
import { SimulasiHistory } from "../components/SimulasiHistory";
import { GrafikHarianDess } from "../components/GrafikHarianDess";

/**
 * Menu Simulasi Beban Rumah (SPEC 7.25, 7.36): demo proteksi beban lebih, skala rumah 4,95 kWp → purwarupa 50 Wp.
 * Dua sumber data: Sekarang (alat langsung, relai nyata ikut diputus) atau History (seandainya pada hari yang sudah lewat).
 * Alat tidak bisa memprediksi masa depan, jadi tidak ada jam yang diputar ke depan.
 */
export function SimulasiBeban({ sys }: { sys: SystemState }) {
  const sim = useSimulasiBeban();
  const [sumber, setSumber] = useState<"sekarang" | "history">("sekarang");
  useJam(); // profil mode Sekarang ikut jam asli
  const { bisaKontrol } = useAkses();
  const offline = !sys.online;
  const { relai, profil, tambahan, total, batas } = hitung(sim, sys);
  const rasio = batas > 0 ? total / batas : 0;
  const keadaan = rasio > 1 ? "lebih" : rasio > 0.9 ? "dekat" : "aman";
  const skalaBar = Math.max(batas * 1.4, total * 1.05);
  const urut = sys.priority;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Simulasi Beban Rumah"
        desc={
          sumber === "sekarang"
            ? `Demo proteksi beban lebih: PLTS rumah ${fmt(RUMAH.panelWp / 1000, 2)} kWp diskalakan 1 : ${SKALA} ke purwarupa ${PURWARUPA.panelWp} Wp. Relai nyata ikut diputus/dinyalakan.`
            : "Seandainya beban rumah ditambah pada hari yang sudah lewat: rekaman alat + profil rumah + beban tambahan, tanpa menggerakkan relai."
        }
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Sumber data simulasi" className="flex rounded-md bg-white p-1 shadow-card">
              {(
                [
                  ["sekarang", "Sekarang", Radio],
                  ["history", "Hari history", History],
                ] as const
              ).map(([k, label, Ikon]) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={sumber === k}
                  onClick={() => setSumber(k)}
                  className={cx("flex items-center gap-1.5 rounded px-3 py-2 text-sm font-bold transition", sumber === k ? "bg-ink text-white" : "text-slate-500 hover:bg-slate-50")}
                >
                  <Ikon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
            {sumber === "sekarang" && (sim.aktif ? (
            <button className={cx(btnPrimary, "bg-danger hover:bg-[#c81e1e]")} onClick={hentikanSimulasi} disabled={!bisaKontrol}>
              <Square className="h-4 w-4" /> Selesai simulasi
            </button>
          ) : (
            <button className={btnPrimary} onClick={mulaiSimulasi} disabled={!bisaKontrol || offline}>
              <Play className="h-4 w-4" /> Mulai simulasi
            </button>
            ))}
          </div>
        }
      />
      {sumber === "history" ? (
        <SimulasiHistory sys={sys} sim={sim} />
      ) : (
        <>
      {!bisaKontrol && (
        <p className="flex items-center gap-2 rounded-xl bg-warn/10 px-4 py-3 font-semibold text-[#92400e]">
          <Eye className="h-5 w-5 shrink-0" /> Mode lihat saja: akun tamu tidak bisa menjalankan simulasi.
        </p>
      )}
      <p className={cx("flex items-start gap-2 rounded-xl px-4 py-3 font-semibold", sim.aktif ? "bg-brand/10 text-brand" : "bg-slate-100 text-slate-600")}>
        {sim.aktif ? <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" /> : <Info className="mt-0.5 h-5 w-5 shrink-0" />}
        {sim.aktif
          ? "Simulasi aktif: semua kanal MANUAL, CSTC dijeda. Bila beban total melewati batas, relai prioritas terendah diputus otomatis. Tekan Selesai untuk mengembalikan semua kanal ke AUTO."
          : "Simulasi belum berjalan: relai masih dikendalikan CSTC. Alat rumah boleh dipilih dulu, proteksi baru bekerja setelah Mulai simulasi."}
      </p>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Meter beban total vs batas */}
        <Card className="xl:col-span-7">
          <CardTitle
            right={
              <span
                className={cx(
                  "rounded-full px-3 py-1 text-sm font-bold",
                  keadaan === "lebih" ? "bg-danger/12 text-danger" : keadaan === "dekat" ? "bg-warn/15 text-[#b45309]" : "bg-ok/15 text-[#15803d]",
                )}
              >
                {keadaan === "lebih" ? "BEBAN LEBIH" : keadaan === "dekat" ? "Mendekati batas" : "Aman"}
              </span>
            }
          >
            Beban total vs batas
          </CardTitle>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
            <p className="text-5xl font-extrabold tracking-tight">
              {fmt(total)} <span className="text-2xl text-slate-500">W</span>
            </p>
            <p className="pb-1.5 text-lg font-semibold text-slate-500">
              setara <b className="text-ink">{teksRumah(keRumah(total))}</b> di rumah · batas {fmt(batas)} W ({teksRumah(sim.batasRumah)})
            </p>
          </div>
          <div className="relative mt-4 h-5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Beban ${fmt(total)} W dari batas ${fmt(batas)} W`}>
            <div className="absolute inset-y-0 left-0 bg-brand transition-all" style={{ width: `${(relai.total / skalaBar) * 100}%` }} />
            <div
              className="absolute inset-y-0 bg-warn transition-all"
              style={{ left: `${(relai.total / skalaBar) * 100}%`, width: `${(profil / skalaBar) * 100}%` }}
            />
            <div
              className="absolute inset-y-0 bg-violet-500 transition-all"
              style={{ left: `${((relai.total + profil) / skalaBar) * 100}%`, width: `${(tambahan / skalaBar) * 100}%` }}
            />
            <div className="absolute inset-y-0 w-0.5 bg-danger" style={{ left: `${(batas / skalaBar) * 100}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <p>
              <span className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-brand" />
              <b>Relai nyata {fmt(relai.total)} W</b>
              <br />
              <span className="text-slate-500">{relai.sumber === "pzem" ? "terukur PZEM-004T" : "taksiran rating (PZEM belum terbaca)"}</span>
            </p>
            <p>
              <span className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-warn" />
              <b>Profil rumah {fmt(profil)} W</b>
              <br />
              <span className="text-slate-500">
                {cariProfil(sim.profil).nama}, pukul {teksJam(menitSekarang())}
                {sim.jam ? ` (simulasi ×${sim.percepat})` : ""}
              </span>
            </p>
            <p>
              <span className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-violet-500" />
              <b>Tambahan {fmt(tambahan)} W</b>
              <br />
              <span className="text-slate-500">alat besar ÷ {SKALA}</span>
            </p>
            <p>
              <span className="mr-1.5 inline-block h-3 w-0.5 bg-danger align-middle" /> <b>Batas {fmt(batas)} W</b>
              <br />
              <span className="text-slate-500">batas daya rumah {teksRumah(sim.batasRumah)}</span>
            </p>
          </div>
          <label className="mt-5 block">
            <span className="text-sm font-bold text-slate-600">
              Batas daya rumah: {teksRumah(sim.batasRumah)} → {fmt(kePurwarupa(sim.batasRumah))} W purwarupa
            </span>
            <input
              type="range"
              min={2000}
              max={8000}
              step={100}
              value={sim.batasRumah}
              onChange={(e) => aturBatas(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
          <p className="mt-3 text-sm text-slate-500">
            Daya aki sekarang {sys.telemetry.p >= 0 ? "+" : "−"}
            {fmt(Math.abs(sys.telemetry.p))} W ({sys.telemetry.p >= 0 ? "mengisi" : "menyuplai"}, ≈ {teksRumah(keRumah(Math.abs(sys.telemetry.p)))} rumah) · aki{" "}
            {fmt(sys.telemetry.v, 2)} V
          </p>
        </Card>

        {/* Relai nyata */}
        <Card className="xl:col-span-5" offline={offline} offlineText="Alat terputus: relai tidak bisa dikendalikan">
          <CardTitle right={<span className="text-sm font-semibold text-slate-500">diputus mulai prioritas terendah</span>}>Relai (beban nyata)</CardTitle>
          <ul className="flex flex-col gap-3">
            {urut.map((id, n) => {
              const c = sys.status[id];
              const putus = sim.diputus.includes(id);
              return (
                <li key={id} className={cx("flex items-center gap-3 rounded-xl border p-3", putus ? "border-danger/50 bg-danger/5" : "border-slate-200")}>
                  <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", c.on ? "bg-ok/15 text-ok" : "bg-slate-100 text-slate-400")}>
                    <ChannelIcon id={id} className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="font-bold">
                      {CHANNEL_META[id].code} {CHANNEL_META[id].name}
                    </p>
                    <p className="text-sm text-slate-500">
                      Prioritas {n + 1} · {CHANNEL_META[id].watt} W ≈ {teksRumah(keRumah(CHANNEL_META[id].watt))} rumah · {c.mode}
                    </p>
                    {putus && <p className="text-sm font-bold text-danger">Diputus proteksi beban lebih</p>}
                  </div>
                  <Toggle on={c.on} onChange={(v) => aturRelai(id, v)} disabled={!sim.aktif || !bisaKontrol || offline} label={`Relai ${CHANNEL_META[id].name}`} />
                </li>
              );
            })}
          </ul>
          {!sim.aktif && <p className="mt-3 text-sm text-slate-500">Saklar aktif setelah simulasi dimulai.</p>}
        </Card>

        {/* Profil beban harian menurut jam */}
        <Card className="xl:col-span-12">
          <ProfilHarian sim={sim} />
        </Card>

        {/* SPEC 7.48: PV, beban & baterai rumah Dess terukur (hari terbaru) + simulasi load shifting LSH skala rumah */}
        <div className="xl:col-span-12">
          <GrafikHarianDess sim={sim} prioritas={sys.priority} />
        </div>

        {/* Beban tambahan: alat besar */}
        <Card className="xl:col-span-7">
          <CardTitle
            right={
              <div className="flex flex-wrap gap-2">
                {SKENARIO.map((s) => (
                  <button key={s.nama} className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-600 hover:bg-slate-200" onClick={() => pakaiSkenario(s.alat)}>
                    {s.nama}
                  </button>
                ))}
                <button className="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-500 hover:bg-slate-100" onClick={() => pakaiSkenario([])}>
                  Kosongkan
                </button>
              </div>
            }
          >
            Beban tambahan (alat besar)
          </CardTitle>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ALAT.map((a) => (
              <div key={a.id} className={cx("flex items-center gap-3 rounded-xl border px-3 py-2", sim.alat[a.id] ? "border-warn/60 bg-warn/8" : "border-slate-200")}>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="font-bold">{a.nama}</p>
                  <p className="text-sm text-slate-500">
                    {teksRumah(a.wattRumah)} → {fmt(kePurwarupa(a.wattRumah))} W
                  </p>
                </div>
                <Toggle on={!!sim.alat[a.id]} onChange={(v) => aturAlat(a.id, v)} label={a.nama} />
              </div>
            ))}
          </div>
          <label className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-sm font-bold text-slate-600">Beban lain (W rumah)</span>
            <input
              type="number"
              min={0}
              max={10000}
              step={100}
              value={sim.lain}
              onChange={(e) => aturLain(Number(e.target.value))}
              className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
            />
            <span className="text-sm text-slate-500">= {fmt(kePurwarupa(sim.lain))} W purwarupa</span>
          </label>
        </Card>

        {/* Kejadian */}
        <Card className="xl:col-span-5">
          <CardTitle>Kejadian simulasi</CardTitle>
          {sim.kejadian.length ? (
            <ol className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
              {sim.kejadian.map((e, n) => (
                <li
                  key={`${e.ts}-${n}`}
                  className={cx(
                    "rounded-lg border-l-4 bg-slate-50 px-3 py-2 text-sm",
                    e.nada === "danger" ? "border-danger" : e.nada === "ok" ? "border-ok" : "border-brand",
                  )}
                >
                  <span className="font-bold text-slate-500">{fmtClockDetik(e.ts)}</span> {e.teks}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-slate-500">Belum ada kejadian. Mulai simulasi, lalu tambahkan alat besar sampai melewati batas.</p>
          )}
        </Card>
      </div>
        </>
      )}

      {/* Skala */}
      <Card>
        <CardTitle>Skala rumah ↔ purwarupa (1 : {SKALA})</CardTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left">
            <thead className="text-sm text-slate-500">
              <tr>
                <th className="py-2 pr-4 font-semibold">Besaran</th>
                <th className="py-2 pr-4 font-semibold">Rumah percontohan</th>
                <th className="py-2 font-semibold">Purwarupa expo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 pr-4">Panel surya</td>
                <td className="py-2 pr-4 font-semibold">{fmt(RUMAH.panelWp / 1000, 2)} kWp</td>
                <td className="py-2 font-semibold">{PURWARUPA.panelWp} Wp</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Konsumsi harian</td>
                <td className="py-2 pr-4 font-semibold">± {fmt(sim.kwhHarian, 1)} kWh/hari (rata-rata {fmt(sim.kwhHarian / 24, 2)} kW)</td>
                <td className="py-2 font-semibold">
                  ± {Math.round((sim.kwhHarian * 1000) / SKALA)} Wh/hari (rata-rata {fmt((sim.kwhHarian * 1000) / 24 / SKALA)} W)
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Baterai</td>
                <td className="py-2 pr-4 font-semibold">setara ± {fmt((PURWARUPA.akiWh * SKALA) / 1000, 0)} kWh (± {fmt((PURWARUPA.akiWh * SKALA) / 2000, 0)} kWh terpakai)</td>
                <td className="py-2 font-semibold">12 V 27 Ah = {PURWARUPA.akiWh} Wh (aki timbal, ± 50% terpakai)</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Batas daya (daya tersambung / inverter)</td>
                <td className="py-2 pr-4 font-semibold">{teksRumah(sim.batasRumah)}</td>
                <td className="py-2 font-semibold">{fmt(kePurwarupa(sim.batasRumah))} W (inverter fisik 300 W tidak dipakai sebagai batas)</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Beban relai CH1 / CH2 / CH3</td>
                <td className="py-2 pr-4 font-semibold">{CHANNEL_IDS.map((id) => teksRumah(keRumah(CHANNEL_META[id].watt))).join(" / ")}</td>
                <td className="py-2 font-semibold">{CHANNEL_IDS.map((id) => CHANNEL_META[id].watt).join(" / ")} W</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Skala dari rasio panel ({RUMAH.panelWp} Wp ÷ {PURWARUPA.panelWp} Wp ≈ {SKALA}), dipakai untuk daya dan energi. Konsumsi harian (bawaan{" "}
          {fmt(RUMAH.bebanHarianKwh, 1)} kWh) = rata-rata beban rumah terukur data Dess setahun; daya alat besar adalah asumsi tipikal.
        </p>
      </Card>
    </div>
  );
}

/** Profil beban harian (SPEC 7.25/7.36): bentuk kurva pilihan × konsumsi rumah; garis tegak = jam profil (asli atau dipercepat, SPEC 7.44). */
function ProfilHarian({ sim }: { sim: KeadaanSim }) {
  const p = cariProfil(sim.profil);
  const data = Array.from({ length: 49 }, (_, n) => ({ menit: n * 30, profil: profilRumah(p, sim.kwhHarian, n * 30) / 1000 }));
  const puncak = data.reduce((a, d) => (d.profil > a.profil ? d : a));
  const terendah = data.reduce((a, d) => (d.profil < a.profil ? d : a));
  // Sumbu Y mengikuti rentang profil (bukan dari 0) supaya bentuk kurva terlihat; batas daya ada di meter beban di atas
  const bawah = Math.max(0, Math.floor(terendah.profil * 0.9 * 10) / 10);
  const atas = Math.ceil(puncak.profil * 1.05 * 10) / 10;
  return (
    <>
      <CardTitle
        right={
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Profil beban harian">
            {PROFIL.map((x) => (
              <button
                key={x.id}
                role="radio"
                aria-checked={sim.profil === x.id}
                onClick={() => aturProfil(x.id)}
                className={cx(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold",
                  sim.profil === x.id ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.warna }} />
                {x.nama}
              </button>
            ))}
          </div>
        }
      >
        Profil beban harian rumah
      </CardTitle>
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 lg:grid-cols-2">
        {/* SPEC 7.44: jam profil bisa dipercepat; data alat tetap data sekarang */}
        <div className="self-center">
          <p className="text-sm font-bold text-slate-600">
            {sim.jam ? "Jam simulasi" : "Sekarang"} pukul <span className="text-lg text-ink">{teksJam(menitSekarang())}</span>
            {sim.jam && <span className="ml-1.5 rounded bg-warn/15 px-1.5 py-0.5 text-xs text-[#92400e]">×{sim.percepat}</span>} · profil{" "}
            {teksRumah(profilRumah(p, sim.kwhHarian, menitSekarang()))} rumah
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-500">Kecepatan jam</span>
            <div className="flex divide-x divide-slate-300 overflow-hidden rounded-md border border-slate-300" role="radiogroup" aria-label="Kecepatan jam profil">
              {KECEPATAN.map((x) => (
                <button
                  key={x}
                  role="radio"
                  aria-checked={sim.percepat === x}
                  onClick={() => aturKecepatan(x)}
                  className={cx("px-3 py-1.5 text-sm font-bold tabular-nums", sim.percepat === x ? "bg-ink text-white" : "bg-white text-slate-600 hover:bg-slate-100")}
                >
                  {x}×
                </button>
              ))}
            </div>
            {sim.jam && (
              <button onClick={keJamAsli} className="text-sm font-bold text-brand hover:underline">
                Kembali ke jam sekarang
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {sim.jam
              ? `Hanya jam kurva beban rumah yang dipercepat (1 jam profil = ${fmt(60 / sim.percepat, 1)} menit asli); aki, panel, dan relai tetap data alat sekarang.`
              : "Jam profil mengikuti jam asli. Percepat untuk melihat beban puncak lebih cepat saat demo."}
          </p>
        </div>
        <label>
          <span className="text-sm font-bold text-slate-600">
            Konsumsi rumah <span className="text-lg text-ink">{fmt(sim.kwhHarian, 1)} kWh/hari</span> · puncak {teksRumah(puncak.profil * 1000)} pukul{" "}
            {teksJam(puncak.menit)}
          </span>
          <input
            type="range"
            min={5}
            max={60}
            step={0.1}
            value={sim.kwhHarian}
            onChange={(e) => aturKwhHarian(Number(e.target.value))}
            className="mt-1 w-full accent-brand"
            aria-label="Konsumsi rumah per hari"
          />
        </label>
      </div>
      <div className="mt-3 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 4" vertical={false} />
            <XAxis
              dataKey="menit"
              type="number"
              domain={[0, 1440]}
              ticks={[0, 180, 360, 540, 720, 900, 1080, 1260, 1440]}
              tickFormatter={(m: number) => (m === 1440 ? "24.00" : teksJam(m))}
              tick={{ fontSize: 12, fill: "#64748b" }}
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1" }}
            />
            <YAxis
              domain={[bawah, atas]}
              tickFormatter={(v: number) => fmt(v, 1)}
              tick={{ fontSize: 12, fill: "#64748b" }}
              tickLine={false}
              axisLine={false}
              width={44}
              label={{ value: "kW rumah", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 12 }}
            />
            <Tooltip
              formatter={(v) => [`${fmt(Number(v), 2)} kW (${fmt((Number(v) * 1000) / SKALA)} W purwarupa)`, "Profil rumah"]}
              labelFormatter={(m) => `Pukul ${teksJam(Number(m) % 1440)}`}
            />
            <ReferenceLine x={menitSekarang()} stroke="#0B2545" strokeWidth={2} />
            <Line dataKey="profil" name="profil" stroke={p.warna} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {/* Keterangan diringkas atas permintaan Aisya (SPEC 7.38); rincian sumber & rumus ada di SPEC 7.25/7.37 */}
      <p className="mt-2 text-sm text-slate-500">
        Data dari grafik rata-rata beban harian Indonesia yang sudah dibandingkan dengan grafik penggunaan beban rumah tangga user sampel PLTS atap 4,95 kW
        (Dess).
      </p>
    </>
  );
}
