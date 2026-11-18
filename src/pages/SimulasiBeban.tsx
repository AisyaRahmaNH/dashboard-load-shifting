import { Eye, FlaskConical, Info, Play, Square } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, fmt, type SystemState } from "../services/dataService";
import { useJam } from "../services/jam";
import { useAkses } from "../services/sesi";
import {
  AMBANG_SOC,
  PURWARUPA,
  RUMAH,
  SKALA,
  aturRelai,
  hentikanSimulasi,
  kwhKurva,
  kePurwarupa,
  keRumah,
  mulaiSimulasi,
  teksRumah,
  useSimulasiBeban,
} from "../services/simulasiBeban";
import { Card, CardTitle, ChannelIcon, PageHeading, Toggle, btnPrimary, cx } from "../components/ui";
import { GrafikHarianDess } from "../components/GrafikHarianDess";
import { FW, useDemo } from "../services/demoFirmware";
import { KartuAturan } from "../components/ModeAlat";

/**
 * Menu Simulasi Beban Rumah (SPEC 7.25, 7.36): demo proteksi beban lebih, skala rumah 4,95 kWp → purwarupa 50 Wp.
 * Dua sumber data: Sekarang (alat langsung, relai nyata ikut diputus) atau History (seandainya pada hari yang sudah lewat).
 * Alat tidak bisa memprediksi masa depan, jadi tidak ada jam yang diputar ke depan.
 */
export function SimulasiBeban({ sys }: { sys: SystemState }) {
  const sim = useSimulasiBeban();
  const demo = useDemo(); // SPEC 7.55: demo cara kerja alat (grafik Dess) bisa mengendalikan relai nyata
  // Konsumsi harian di tabel skala: beban rumah hari Dess terpilih (SPEC 7.50), cadangan rata-rata setahun (RUMAH.bebanHarianKwh)
  const kwhRumah = sim.kurvaHari ? kwhKurva(sim.kurvaHari.w) : RUMAH.bebanHarianKwh;
  useJam(); // profil mode Sekarang ikut jam asli
  const { bisaKontrol } = useAkses();
  const offline = !sys.online;
  const urut = sys.priority;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Fast-forward (sensor asli)"
        desc={`Satu hari data rumah ${fmt(RUMAH.panelWp / 1000, 2)} kWp diputar cepat dan diskalakan 1 : ${SKALA} ke purwarupa ${PURWARUPA.panelWp} Wp. Relai purwarupa asli ikut digerakkan, sehingga INA226 dan PZEM-004T mengukur beban sungguhan. Tombol di kanan menjalankan demo proteksi beban lebih.`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {/* SPEC 7.60: pilihan "Hari history" dihapus (riwayat sudah ada di Beranda mode History) */}
            {sim.aktif ? (
            <button className={cx(btnPrimary, "bg-danger hover:bg-[#c81e1e]")} onClick={hentikanSimulasi} disabled={!bisaKontrol}>
              <Square className="h-4 w-4" /> Selesai simulasi
            </button>
          ) : (
            <button
              className={btnPrimary}
              onClick={mulaiSimulasi}
              disabled={!bisaKontrol || offline || demo.relai}
              title={demo.relai ? "Relai sedang dikendalikan demo cara kerja alat; hentikan dulu di kartu demo" : undefined}
            >
              <Play className="h-4 w-4" /> Mulai simulasi
            </button>
            )}
          </div>
        }
      />
      {!bisaKontrol && (
        <p className="flex items-center gap-2 rounded-xl bg-warn/10 px-4 py-3 font-semibold text-[#92400e]">
          <Eye className="h-5 w-5 shrink-0" /> Mode lihat saja: akun tamu tidak bisa menjalankan simulasi.
        </p>
      )}
      <p className={cx("flex items-start gap-2 rounded-xl px-4 py-3 font-semibold", sim.aktif ? "bg-brand/10 text-brand" : "bg-slate-100 text-slate-600")}>
        {sim.aktif ? <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" /> : <Info className="mt-0.5 h-5 w-5 shrink-0" />}
        {sim.aktif
          ? "Simulasi aktif: semua kanal MANUAL, CSTC dijeda. Bila beban total melewati batas, relai prioritas terendah diputus otomatis. Tekan Selesai untuk mengembalikan semua kanal ke AUTO."
          : "Simulasi belum berjalan: relai masih dikendalikan CSTC. Proteksi beban lebih baru bekerja setelah Mulai simulasi."}
      </p>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* SPEC 7.70: kartu "Beban total vs batas" dihapus (permintaan Aisya); proteksi beban lebih tetap memakai batas bawaan */}
        {/* Relai nyata */}
        <Card className="xl:col-span-12" offline={offline} offlineText="Alat terputus: relai tidak bisa dikendalikan">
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

        {/* SPEC 7.48/7.50: PV, beban & baterai rumah Dess terukur ÷ 99 (skala purwarupa) + simulasi load shifting LSH.
            Grafik profil beban harian tiruan dihapus (7.50); beban rumah meter = beban rumah hari Dess yang dipilih di sini. */}
        <div id="cara-kerja-alat" className="scroll-mt-28 xl:col-span-12">
          <GrafikHarianDess sys={sys} />
        </div>

        {/* SPEC 7.76: kartu "Beban tambahan" & "Kejadian simulasi" dihapus (kelompok tidak jadi memakai beban rumah tambahan) */}
      </div>

      {/* SPEC 7.88: aturan fast-forward berbeda dengan mode uji & aktual — keputusan memakai SoC simulasi, bukan tegangan */}
      <KartuAturan
        id="aturan-fastforward"
        judul="Aturan fast-forward"
        keterangan="keputusan dari SoC simulasi, bukan tegangan"
        baris={[
          {
            kondisi: "Aki rumah DESS penuh (PV terpotong) dan SoC simulasi purwarupa mencapai status PENUH",
            aksi: "Nyalakan 1 kanal berikutnya sesuai prioritas firmware, paling cepat tiap 10 menit simulasi (1 → 1+2 → 1+2+3)",
            nada: "warn",
          },
          { kondisi: `SoC simulasi ≥ ${FW.batasPenuhSoc} %`, aksi: "Pertahankan kanal yang menyala", nada: "ok" },
          {
            kondisi: `${AMBANG_SOC.lepasSimulasi} % ≤ SoC simulasi < ${AMBANG_SOC.mulaiLepas} %`,
            aksi: "Lepas 1 kanal prioritas terendah per langkah 5 menit; kanal prioritas 1 (pompa) disisakan",
            nada: "orange",
          },
          { kondisi: `SoC simulasi < ${AMBANG_SOC.lepasSimulasi} %`, aksi: "Lepas kanal yang tersisa", nada: "orange" },
        ]}
        catatan={
          <>
            Aki purwarupa 12 V 27 Ah disimulasikan dengan rumus SoC firmware (coulomb counting, efisiensi 0,90, Peukert 1,15). Tegangan aki asli hanya diukur, tidak
            dipakai untuk keputusan. Saat <b>Kendalikan relai nyata</b> aktif, tiap perubahan relai dikirim ke ESP32 sebagai perintah MANUAL, jadi firmware tidak
            memutuskan sendiri; proteksi tegangan rendah firmware ({`V ≤ ${fmt(sys.settings.protV, 1)} V`}) tetap aktif.
          </>
        }
      />

      {/* Skala */}
      <Card id="skala">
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
                <td className="py-2 pr-4 font-semibold">± {fmt(kwhRumah, 1)} kWh/hari (rata-rata {fmt(kwhRumah / 24, 2)} kW)</td>
                <td className="py-2 font-semibold">
                  ± {Math.round((kwhRumah * 1000) / SKALA)} Wh/hari (rata-rata {fmt((kwhRumah * 1000) / 24 / SKALA)} W)
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Baterai (kapasitas nominal)</td>
                <td className="py-2 pr-4 font-semibold">{fmt(RUMAH.akiWh / 1000, 0)} kWh (LFP 48 V, 5 × 100 Ah)</td>
                <td className="py-2 font-semibold">{PURWARUPA.akiWh} Wh (aki timbal 12 V 27 Ah) · skala baterai 1 : {Math.round(RUMAH.akiWh / PURWARUPA.akiWh)}</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Energi keluar aki per hari (coulomb counting)</td>
                <td className="py-2 pr-4 font-semibold">
                  ± {fmt(RUMAH.akiKeluarHarianKwh, 1)} kWh/hari (± {Math.round((RUMAH.akiKeluarHarianKwh * 1000 * 100) / RUMAH.akiWh)} % kapasitas)
                </td>
                <td className="py-2 font-semibold">
                  ± {Math.round((RUMAH.akiKeluarHarianKwh * 1000) / SKALA)} Wh/hari bila beban diskalakan 1 : {SKALA} (±{" "}
                  {Math.round((RUMAH.akiKeluarHarianKwh * 1000 * 100) / SKALA / PURWARUPA.akiWh)} % kapasitas)
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Jendela load shifting (SoC 100 → {AMBANG_SOC.lepasSimulasi} %)</td>
                <td className="py-2 pr-4 font-semibold">± {fmt((RUMAH.akiWh * (100 - AMBANG_SOC.lepasSimulasi)) / 100 / 1000, 1)} kWh</td>
                <td className="py-2 font-semibold">± {Math.round((PURWARUPA.akiWh * (100 - AMBANG_SOC.lepasSimulasi)) / 100)} Wh</td>
              </tr>
              <tr>
                <td className="py-2 pr-4">Batas aman aki (bukan pemakaian rutin)</td>
                <td className="py-2 pr-4 font-semibold">diatur BMS/inverter rumah</td>
                <td className="py-2 font-semibold">semua kanal OFF bila SoC &lt; {AMBANG_SOC.proteksi} % atau V ≤ 11,9 V (proteksi firmware)</td>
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
          Skala daya dan energi dari rasio panel ({RUMAH.panelWp} Wp ÷ {PURWARUPA.panelWp} Wp ≈ {SKALA}); baterai memakai kapasitas asli masing-masing
          (rasio 1 : {Math.round(RUMAH.akiWh / PURWARUPA.akiWh)}), jadi persentase SoC-lah yang sebanding, bukan Wh. Beban otomatis hanya bekerja di jendela
          100 → {AMBANG_SOC.lepasSimulasi} % (sama di simulasi dan firmware alat: lepas bertahap mulai {AMBANG_SOC.mulaiLepas} %, pompa disisakan sampai
          {AMBANG_SOC.lepasSimulasi} %); batas {AMBANG_SOC.proteksi} % adalah pengaman terakhir,
          bukan kapasitas yang dipakai sehari-hari. Konsumsi harian ={" "}
          {sim.kurvaHari ? "beban rumah pada contoh hari simulasi (grafik di atas)" : `rata-rata beban rumah Dess setahun (${fmt(RUMAH.bebanHarianKwh, 1)} kWh)`}.
        </p>
      </Card>
    </div>
  );
}
