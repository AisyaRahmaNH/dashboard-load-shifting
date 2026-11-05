/**
 * Pengaturan (dirombak 5 Nov 2026, SPEC 7.62): hanya nilai yang dipakai PERHITUNGAN DASHBOARD.
 * Dihapus: tegangan float & waktu tunggu (aturan tetap di firmware), Mode DEMO & skenario, kartu Koneksi, kapasitas aki,
 * pilihan sumber pengisian (panel/charger), tabel pencocokan PZEM-015 (tidak dipakai sistem), dan "Layar tetap menyala".
 */
import { useState } from "react";
import { Calculator, Check, Lock, Save } from "lucide-react";
import { fmtInt, saveSettings, type SystemState } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { setTampilkanUji, useTampilkanUji } from "../services/dataUji";
import { Card, CardTitle, PageHeading, Toggle, btnPrimary } from "../components/ui";

const keTeks = (n: number) => String(n).replace(".", ",");
const keAngka = (t: string) => (t.trim() === "" ? NaN : Number(t.replace(",", ".")));
const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-bold tabular-nums outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/15 disabled:cursor-not-allowed disabled:text-slate-500";

export function Pengaturan({ sys }: { sys: SystemState }) {
  const { bisaAtur } = useAkses();
  const tampilkanUji = useTampilkanUji();
  const [teks, setTeks] = useState(() => keTeks(sys.settings.tarif));
  const [saved, setSaved] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const tarif = keAngka(teks);
  const dirty = tarif !== sys.settings.tarif;

  const simpan = async () => {
    if (Number.isNaN(tarif)) return setGalat("Tarif listrik belum diisi atau bukan angka.");
    if (tarif <= 0) return setGalat("Tarif listrik harus lebih dari 0.");
    setMenyimpan(true);
    const g = await saveSettings({ ...sys.settings, tarif });
    setMenyimpan(false);
    setGalat(g);
    setSaved(!g);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Pengaturan"
        desc="Nilai yang dipakai perhitungan di dashboard. Aturan kendali alat (SoC, tegangan, waktu tunggu) tetap di firmware ESP32."
        right={
          <button className={btnPrimary} disabled={!dirty || !bisaAtur || menyimpan} onClick={simpan}>
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />} {saved ? "Tersimpan" : "Simpan"}
          </button>
        }
      />
      {galat && <p className="-mt-2 rounded-xl bg-danger/10 px-4 py-3 font-semibold text-danger">{galat}</p>}
      {!bisaAtur && (
        <p className="-mt-2 flex items-center gap-2 rounded-xl bg-slate-200/60 px-4 py-3 font-semibold text-slate-600">
          <Lock className="h-5 w-5 shrink-0" /> Hanya admin yang bisa mengubah tarif. Kamu bisa melihat nilai yang sedang aktif.
        </p>
      )}

      <Card id="tarif-listrik">
        <CardTitle right={<Calculator className="h-5 w-5 text-slate-400" />}>Tarif Listrik</CardTitle>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">Tarif listrik</span>
            <span className="flex items-center gap-2">
              <input
                className={input}
                inputMode="decimal"
                disabled={!bisaAtur}
                value={teks}
                onChange={(e) => {
                  const t = e.target.value.replace(/[^\d.,]/g, "");
                  if ((t.match(/[.,]/g) ?? []).length > 1) return; // hanya satu tanda desimal
                  setTeks(t);
                  setSaved(false);
                  setGalat(null);
                }}
              />
              <span className="w-20 text-sm font-semibold text-slate-400">Rp/kWh</span>
            </span>
            <span className="text-xs text-slate-400">Tarif PLN rumah tangga, misalnya 1.444,70 Rp/kWh (R-1 1.300–2.200 VA).</span>
          </label>
          <div className="rounded-xl bg-canvas px-4 py-3 text-sm text-slate-600">
            <p className="font-bold text-ink">Dipakai untuk</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              <li>Beranda → Ringkasan: nilai rupiah energi yang dialihkan ke beban.</li>
              <li>Tentang → Status Aki dan Prioritas Beban → Simulator: nilai rupiah penghematan.</li>
            </ul>
            <p className="mt-2">
              Contoh: 100 Wh dialihkan = 0,1 kWh × Rp {fmtInt(Number.isNaN(tarif) ? sys.settings.tarif : tarif)} ={" "}
              <b className="text-ink">Rp {fmtInt(0.1 * (Number.isNaN(tarif) ? sys.settings.tarif : tarif))}</b>
            </p>
          </div>
        </div>
      </Card>

      {/* Bukan pengaturan alat: hanya memilih data mana yang ikut dihitung di grafik & ringkasan (per browser, SPEC 7.14) */}
      <Card id="data-perhitungan">
        <CardTitle>Data yang Ikut Dihitung</CardTitle>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-canvas p-4">
          <div>
            <p className="font-bold">Sertakan data uji &amp; simulasi</p>
            <p className="text-sm text-slate-500">
              Mati (bawaan): grafik riwayat, log kejadian, dan ringkasan hanya menghitung data alat asli; hari tanpa data alat dibiarkan kosong.
              Nyala: data uji ESP32 palsu ikut dihitung. Data tidak dihapus. Hanya berlaku di browser ini.
            </p>
          </div>
          <Toggle size="lg" label="Sertakan data uji dan simulasi" on={tampilkanUji} onChange={setTampilkanUji} />
        </div>
      </Card>
    </div>
  );
}
