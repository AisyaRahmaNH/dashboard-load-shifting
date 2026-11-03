import { useState, type ReactNode } from "react";
import { BatteryFull, Check, Lock, Monitor, Plug, Radio, Save, Sun } from "lucide-react";
import { KAPASITAS_LABEL_AH, ambilHambatan, fmt, fmtClock, samakanSoc, saveSettings, socAki, setScenario, sohAki, type Scenario, type Settings, type SystemState } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { layarDidukung, setLayarMenyala, useLayarMenyala, useStatusLayar } from "../services/layar";
import { setTampilkanUji, useTampilkanUji } from "../services/dataUji";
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
type KunciAngka = "floatV" | "kurasA" | "protV" | "waitSec" | "tarif" | "kapasitasAh";
const LABEL_ANGKA: Record<KunciAngka, string> = {
  floatV: "Tegangan float",
  kurasA: "Ambang kuras",
  protV: "Tegangan proteksi",
  waitSec: "Waktu tunggu keputusan",
  tarif: "Tarif listrik",
  kapasitasAh: "Kapasitas aki terukur",
};
const keTeks = (n: number) => String(n).replace(".", ",");
const keAngka = (t: string) => (t.trim() === "" ? NaN : Number(t.replace(",", ".")));

/** Pengaturan dibaca ESP32 secara langsung, jadi nilai yang tidak masuk akal ditolak sebelum disimpan. */
function periksa(d: Settings, teks: Record<KunciAngka, string>): string | null {
  for (const k of Object.keys(LABEL_ANGKA) as KunciAngka[]) {
    if (Number.isNaN(keAngka(teks[k]))) return `${LABEL_ANGKA[k]} belum diisi atau bukan angka.`;
  }
  if (d.floatV < 12.5 || d.floatV > 15) return "Tegangan float harus antara 12,5 dan 15 V.";
  if (d.protV < 10.5 || d.protV > 12.5) return "Tegangan proteksi harus antara 10,5 dan 12,5 V.";
  if (d.protV >= d.floatV - 0.5) return "Tegangan proteksi harus jauh di bawah tegangan float.";
  if (d.kurasA < 0.05 || d.kurasA > 5) return "Ambang kuras harus antara 0,05 dan 5 A.";
  if (!Number.isInteger(d.waitSec) || d.waitSec < 5 || d.waitSec > 3600) return "Waktu tunggu harus bilangan bulat 5–3600 detik.";
  if (d.tarif <= 0) return "Tarif listrik harus lebih dari 0.";
  if (d.kapasitasAh < 5 || d.kapasitasAh > 60) return "Kapasitas aki harus antara 5 dan 60 Ah.";
  if (d.windowStart >= d.windowEnd) return "Jam mulai jendela operasi harus sebelum jam selesai.";
  return null;
}

const input = "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-bold tabular-nums outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/15 disabled:cursor-not-allowed disabled:text-slate-500";

export function Pengaturan({ sys }: { sys: SystemState }) {
  const [d, setD] = useState<Settings>(sys.settings);
  const [saved, setSaved] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const { bisaAtur } = useAkses();
  const layarMenyala = useLayarMenyala();
  const tampilkanUji = useTampilkanUji();
  const statusLayar = useStatusLayar();
  const hambatan = ambilHambatan();
  // SPEC 7.27: samakan SoC ESP32 dengan angka SoC di layar PZEM-015 (tidak lewat tombol Simpan)
  const [socPzem, setSocPzem] = useState("");
  const [pesanSoc, setPesanSoc] = useState<{ ok: boolean; teks: string } | null>(null);
  const t = sys.telemetry;
  const soc = socAki(t);
  // Teks isian angka disimpan apa adanya selama mengetik, supaya "0," tidak langsung berubah jadi "0".
  const [teks, setTeks] = useState<Record<KunciAngka, string>>(() => ({
    floatV: keTeks(sys.settings.floatV),
    kurasA: keTeks(sys.settings.kurasA),
    protV: keTeks(sys.settings.protV),
    waitSec: keTeks(sys.settings.waitSec),
    tarif: keTeks(sys.settings.tarif),
    kapasitasAh: keTeks(sys.settings.kapasitasAh),
  }));
  const num = (k: KunciAngka, bulat = false) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = e.target.value.replace(bulat ? /[^\d]/g : /[^\d.,]/g, "");
    if ((t.match(/[.,]/g) ?? []).length > 1) return; // hanya satu tanda desimal
    setTeks({ ...teks, [k]: t });
    const n = keAngka(t);
    if (!Number.isNaN(n)) setD({ ...d, [k]: n });
    setSaved(false);
    setGalat(null);
  };
  const txt = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setD({ ...d, [k]: e.target.value });
    setSaved(false);
  };
  const dirty = JSON.stringify({ ...d, broker: "", topicPrefix: "" }) !== JSON.stringify({ ...sys.settings, broker: "", topicPrefix: "" });
  const sumber = { demo: "DEMO (data tiruan)", mqtt: "Broker MQTT (realtime)", firebase: "Riwayat Firebase (tiap ±60 detik)" }[sys.sumber];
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
            disabled={!dirty || !bisaAtur || menyimpan}
            onClick={async () => {
              const salah = periksa(d, teks);
              if (salah) return setGalat(salah);
              setMenyimpan(true);
              const g = await saveSettings(d);
              setMenyimpan(false);
              setGalat(g);
              setSaved(!g);
            }}
          >
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />} {saved ? "Tersimpan" : "Simpan"}
          </button>
        }
      />
      {galat && <p className="-mt-2 rounded-xl bg-danger/10 px-4 py-3 font-semibold text-danger">{galat}</p>}
      {!bisaAtur && (
        <p className="-mt-2 flex items-center gap-2 rounded-xl bg-slate-200/60 px-4 py-3 font-semibold text-slate-600">
          <Lock className="h-5 w-5 shrink-0" /> Hanya admin yang bisa mengubah pengaturan. Kamu bisa melihat nilai yang sedang aktif.
        </p>
      )}
      <fieldset disabled={!bisaAtur} className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardTitle>Parameter Logika</CardTitle>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Field label="Tegangan float" unit="V" hint="Batas pengisian penuh SCC"><input className={input} inputMode="decimal" value={teks.floatV} onChange={num("floatV")} /></Field>
            <Field label="Ambang kuras" unit="A" hint="Arus negatif yang dianggap terkuras"><input className={input} inputMode="decimal" value={teks.kurasA} onChange={num("kurasA")} /></Field>
            <Field label="Tegangan proteksi" unit="V" hint="Di bawah/sama dengan ini semua kanal OFF"><input className={input} inputMode="decimal" value={teks.protV} onChange={num("protV")} /></Field>
            <Field label="Waktu tunggu keputusan" unit="detik" hint="Jeda antar keputusan ON/OFF"><input className={input} inputMode="numeric" value={teks.waitSec} onChange={num("waitSec", true)} /></Field>
            <Field label="Jendela operasi" hint="Logika load shifting hanya aktif di jam ini">
              <input type="time" className={input} value={d.windowStart} onChange={txt("windowStart")} />
              <span className="font-bold text-slate-400">–</span>
              <input type="time" className={input} value={d.windowEnd} onChange={txt("windowEnd")} />
            </Field>
            <Field label="Tarif listrik" unit="Rp/kWh" hint="Dipakai untuk estimasi penghematan"><input className={input} inputMode="decimal" value={teks.tarif} onChange={num("tarif")} /></Field>
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-canvas p-4">
            <div>
              <p className="font-bold">Mode DEMO</p>
              <p className="text-sm text-slate-500">Memakai data tiruan, hanya di browser ini. Matikan untuk memakai data asli dari alat.</p>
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
              <Field label="Alamat broker MQTT (WebSocket)" hint="Diatur di Firebase rumah/…/rahasia/mqtt">
                <input readOnly className={cx(input, "font-mono !text-sm")} value={sys.settings.broker || (sys.sumber === "demo" ? "– (Mode DEMO)" : "– (tidak ditampilkan untuk tamu)")} />
              </Field>
              <Field label="Prefix topik" hint={`Topik: ${sys.settings.topicPrefix}/telemetri · /status · /online · /cmd/ch1`}>
                <input readOnly className={cx(input, "font-mono !text-sm")} value={sys.settings.topicPrefix} />
              </Field>
              <p className="rounded-xl bg-canvas px-3.5 py-2.5 text-sm text-slate-600">
                Sumber data: <b>{sumber}</b> · Data terakhir <b>{sys.ready ? fmtClock(sys.lastSeen) : "–"}</b>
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

        {/* SPEC 7.27: kapasitas aki (SoC & SoH) dan sumber pengisian (label charger saat expo) */}
        <Card className="xl:col-span-5">
          <CardTitle right={<BatteryFull className="h-5 w-5 text-slate-400" />}>Aki &amp; Pengisian</CardTitle>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="flex flex-col gap-3">
              <Field label="Kapasitas aki terukur" unit="Ah" hint={`Label ${KAPASITAS_LABEL_AH} Ah (3 × 9 Ah). Isi hasil uji kapasitas; dikirim ke ESP32 untuk menghitung SoC.`}>
                <input className={input} inputMode="decimal" value={teks.kapasitasAh} onChange={num("kapasitasAh")} />
              </Field>
              <p className="rounded-xl bg-canvas px-3.5 py-2.5">
                <span className="text-sm font-semibold text-slate-500">SoH (kesehatan aki)</span>
                <br />
                <span className="text-2xl font-extrabold">{sohAki(d.kapasitasAh)}%</span>
                <span className="ml-2 text-sm text-slate-500">= {fmt(d.kapasitasAh, 1)} ÷ {KAPASITAS_LABEL_AH} Ah</span>
              </p>
              <p className="text-sm text-slate-600">
                Hambatan dalam aki:{" "}
                <b className="text-ink">{hambatan ? `± ${fmt(hambatan.mohm, 0)} mΩ` : "belum terukur"}</b>
                <span className="block text-xs text-slate-500">
                  {hambatan
                    ? `Median ${hambatan.n} loncatan arus saat relai berpindah (−ΔV ÷ ΔI). Naik seiring aki menua; bandingkan dengan nilai saat aki baru.`
                    : "Terukur otomatis saat relai berpindah (arus melompat ≥ 0,5 A) selama halaman ini terbuka."}
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-canvas p-4 text-sm text-slate-600">
              <p className="font-bold text-ink">Uji kapasitas (sekali, untuk SoH)</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                <li>Isi aki sampai penuh: ESP32 menyetel SoC 100% setelah tegangan tinggi dan arus &lt; 0,3 A selama 5 menit.</li>
                <li>Lepas charger/panel, nyalakan beban MANUAL sampai tegangan berbeban ±11,8 V.</li>
                <li>Masukkan angka di bawah sebagai kapasitas terukur, lalu Simpan.</li>
              </ol>
              <p className="mt-2">
                Ah keluar sejak penuh (ESP32):{" "}
                <b className="text-ink">{sys.telemetry.ah_keluar !== undefined ? `${fmt(sys.telemetry.ah_keluar, 2)} Ah` : "– (firmware belum mengirim)"}</b>
              </p>
            </div>
            <div>
              <p className="font-semibold">Sumber pengisian aki</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Sumber pengisian aki">
                {(
                  [
                    ["panel", "Panel surya", Sun],
                    ["charger", "Charger aki", Plug],
                  ] as const
                ).map(([k, label, Ikon]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={d.sumberIsi === k}
                    onClick={() => {
                      setD({ ...d, sumberIsi: k });
                      setSaved(false);
                    }}
                    className={cx(
                      "flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-bold transition",
                      d.sumberIsi === k ? "bg-white text-brand shadow" : "text-slate-500 enabled:hover:bg-white",
                    )}
                  >
                    <Ikon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Charger aki = expo di dalam gedung: kartu & alur energi berlabel "Charger Aki". Charger dipasang di BUS (titik keluaran SCC) supaya
                arusnya terbaca INA226.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <p className="font-bold">Cocokkan dengan layar PZEM-015</p>
              <p className="text-sm text-slate-500">
                PZEM-015 dan INA226 memakai shunt yang sama, jadi tegangan, arus, dan daya harus hampir sama. Layar PZEM-015 tidak dibaca ESP32.
              </p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[30rem] text-left text-sm">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-1.5 pr-3 font-semibold">Di layar PZEM-015</th>
                      <th className="py-1.5 pr-3 font-semibold">Dashboard (INA226) sekarang</th>
                      <th className="py-1.5 font-semibold">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-1.5 pr-3">VOLTAGE</td>
                      <td className="py-1.5 pr-3 font-bold">{fmt(t.v, 2)} V</td>
                      <td className="py-1.5 text-slate-500">selisih wajar ±0,1 V</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3">CURRENT</td>
                      <td className="py-1.5 pr-3 font-bold">
                        {Math.abs(t.i) < 1 ? `${Math.round(Math.abs(t.i) * 1000)} mA` : `${fmt(Math.abs(t.i), 2)} A`} {t.i >= 0 ? "(masuk)" : "(keluar)"}
                      </td>
                      <td className="py-1.5 text-slate-500">PZEM-015 tidak memberi tanda +/−; selisih jauh = cek offset arus (SPEC 3.1)</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3">POWER</td>
                      <td className="py-1.5 pr-3 font-bold">{fmt(Math.abs(t.p), 2)} W</td>
                      <td className="py-1.5 text-slate-500">tegangan × arus</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3">CAPACITY (Ah)</td>
                      <td className="py-1.5 pr-3 font-bold">{t.ah_keluar !== undefined ? `${fmt(t.ah_keluar, 2)} Ah keluar sejak penuh` : "–"}</td>
                      <td className="py-1.5 text-slate-500">PZEM-015 menghitung Ah sejak meternya direset (lihat RUNNING TIME), jadi bisa berbeda</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3">SOC</td>
                      <td className="py-1.5 pr-3 font-bold">{soc.pct === null ? "— (tegangan tidak terbaca)" : `${soc.pct}%`}</td>
                      <td className="py-1.5 text-slate-500">samakan dengan tombol di kanan; kapasitas di PZEM-015 sebaiknya sama dengan kapasitas di atas</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3">EXT RESISTANCE</td>
                      <td className="py-1.5 pr-3 font-bold">{Math.abs(t.i) > 0.05 ? `${fmt(t.v / Math.abs(t.i), 1)} Ω` : "–"}</td>
                      <td className="py-1.5 text-slate-500">= tegangan ÷ arus beban, <b>bukan</b> hambatan dalam aki (bukan SoH)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Field label="SoC di layar PZEM-015" unit="%" hint="ESP32 lalu melanjutkan hitungan (coulomb counting) dari angka ini. Tetap disetel 100% otomatis saat aki penuh.">
                <input className={input} inputMode="numeric" value={socPzem} onChange={(e) => {
                    setSocPzem(e.target.value.replace(/[^\d]/g, "").slice(0, 3));
                    setPesanSoc(null);
                  }}
                />
              </Field>
              <button
                type="button"
                className={btnPrimary}
                disabled={socPzem === "" || !sys.online}
                onClick={async () => {
                  const n = Number(socPzem);
                  if (!(n >= 0 && n <= 100)) return setPesanSoc({ ok: false, teks: "SoC harus 0–100%." });
                  const g = await samakanSoc(n);
                  setPesanSoc(g ? { ok: false, teks: g } : { ok: true, teks: `Terkirim: SoC ESP32 disamakan menjadi ${n}%.` });
                }}
              >
                Samakan SoC
              </button>
              {pesanSoc && <p className={cx("text-sm font-semibold", pesanSoc.ok ? "text-[#15803d]" : "text-danger")}>{pesanSoc.teks}</p>}
            </div>
          </div>
        </Card>
      </fieldset>

      {/* Di luar fieldset: hanya mengatur perangkat ini, jadi boleh untuk semua peran */}
      <Card>
        <CardTitle right={<Monitor className="h-5 w-5 text-slate-400" />}>Layar Perangkat Ini</CardTitle>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-canvas p-4">
          <div>
            <p className="font-bold">Layar tetap menyala</p>
            <p className="text-sm text-slate-500">
              Untuk laptop expo: layar tidak meredup atau terkunci selama dashboard terbuka di depan. Hanya berlaku di browser ini.
            </p>
            {!layarDidukung && <p className="mt-1 text-sm font-semibold text-danger">Browser ini tidak mendukung fitur ini. Pakai Chrome atau Edge terbaru.</p>}
            {layarMenyala && statusLayar === "aktif" && <p className="mt-1 text-sm font-semibold text-[#15803d]">Aktif: layar tidak akan meredup selama tab ini terlihat.</p>}
            {layarMenyala && statusLayar === "menunggu" && <p className="mt-1 text-sm font-semibold text-[#b45309]">Menunggu: aktif lagi saat tab dashboard terlihat.</p>}
            {layarMenyala && statusLayar === "ditolak" && (
              <p className="mt-1 text-sm font-semibold text-danger">Ditolak browser. Buka dashboard di Chrome/Edge biasa (bukan jendela tertanam), lalu matikan dan nyalakan lagi sakelar ini.</p>
            )}
          </div>
          <Toggle size="lg" label="Layar tetap menyala" on={layarMenyala} disabled={!layarDidukung} onChange={setLayarMenyala} />
        </div>
        <div className="mt-3 flex items-center justify-between gap-4 rounded-xl bg-canvas p-4">
          <div>
            <p className="font-bold">Tampilkan data uji &amp; simulasi</p>
            <p className="text-sm text-slate-500">
              Mati (bawaan): grafik riwayat, log kejadian, dan ringkasan hari ini hanya memakai data alat asli; hari tanpa data alat dibiarkan
              kosong. Nyala: ikut menampilkan data uji ESP32 palsu. Data tidak dihapus. Hanya berlaku di browser ini. Untuk cerita cuaca saat
              expo, pakai mode <b>Request</b> dari Simulator di halaman Otomatis (selalu simulasi, tidak terpengaruh tombol ini).
            </p>
          </div>
          <Toggle size="lg" label="Tampilkan data uji dan simulasi" on={tampilkanUji} onChange={setTampilkanUji} />
        </div>
      </Card>
    </div>
  );
}
