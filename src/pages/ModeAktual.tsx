/**
 * Mode Alat → Aktual (SPEC 7.88): logika normal firmware. Beban AUTO hanya menyala saat aki benar-benar PENUH oleh PLTS
 * (sinkron coulomb counting), dilepas saat aki tidak penuh lagi. Ambang tegangannya berbeda dengan mode uji.
 */
import { TriangleAlert } from "lucide-react";
import { fmt, teganganValid, type SystemState } from "../services/dataService";
import { StatusLogika } from "../components/StatusAki";
import { AmbangTegangan, KartuAturan, RelaiRingkas, type Zona } from "../components/ModeAlat";
import { Card, CardTitle, PageHeading } from "../components/ui";

/** Konstanta logika normal firmware (firmware/lsh_a02/lsh_a02.ino, 18 Nov 2026) */
export const AKTUAL = { teganganAman: 12.7, lepasSoc: 98, matiSoc: 90, arusEkorA: 0.54, sinkronMenit: 3, proteksiSoc: 50, pulihSoc: 55, pulihDv: 0.5, jedaMenit: 10 };

export function ModeAktual({ sys }: { sys: SystemState }) {
  const t = sys.telemetry;
  const { floatV, waitSec, protV } = sys.settings;
  const vPenuh = floatV - 0.1;
  const ada = sys.online && sys.ready && teganganValid(t);
  const zona: Zona[] = [
    { dari: 10.8, sampai: protV, label: `≤ ${fmt(protV, 1)} V: proteksi, semua kanal OFF`, nada: "danger" },
    { dari: protV, sampai: AKTUAL.teganganAman, label: `< ${fmt(AKTUAL.teganganAman, 1)} V: semua kanal AUTO dilepas`, nada: "orange" },
    { dari: AKTUAL.teganganAman, sampai: vPenuh, label: `${fmt(AKTUAL.teganganAman, 1)}–${fmt(vPenuh, 1)} V: tahan`, nada: "ok" },
    { dari: vPenuh, sampai: 15, label: `≥ ${fmt(vPenuh, 1)} V: tegangan ditahan SCC (syarat aki PENUH)`, nada: "warn" },
  ];
  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Mode Aktual"
        desc="Logika normal firmware saat dipasang di PLTS: beban AUTO hanya menyala saat aki benar-benar penuh oleh panel surya, dan dilepas begitu aki tidak penuh lagi."
      />
      {sys.online && t.uji && (
        <p className="flex items-start gap-2 rounded-xl bg-warn/15 px-4 py-3 font-semibold text-[#92400e]">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
          ESP32 sedang mode uji, jadi aturan di halaman ini belum berlaku. Matikan dulu di menu Mode Alat → Simulasi AUTO firmware.
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7" offline={!sys.online} offlineText="Alat terputus: tegangan tidak terbaca">
          <CardTitle right={<span className="text-sm text-slate-500">aturan normal</span>}>Tegangan aki sekarang</CardTitle>
          <AmbangTegangan v={t.v} ada={ada} zona={zona} min={11.4} max={14.2} />
          <p className="mt-4 text-sm text-slate-500">
            SoC <b className="text-ink">{t.soc !== undefined ? `${fmt(t.soc, 1)} %` : "—"}</b> · arus aki <b className="text-ink">{ada ? `${fmt(t.i, 2)} A` : "—"}</b>. Tegangan
            saja tidak cukup untuk menyalakan beban: aki juga harus berstatus PENUH dari SoC.
          </p>
        </Card>
        <Card className="xl:col-span-5">
          <CardTitle>Beda dengan mode lain</CardTitle>
          <ul className="list-disc space-y-2 pl-5 text-slate-700">
            <li>
              <b>Aktual</b>: tambah beban di ≥ {fmt(vPenuh, 1)} V <i>dan</i> aki PENUH; lepas bila SoC &lt; {AKTUAL.lepasSoc} % atau V &lt; {fmt(AKTUAL.teganganAman, 1)} V. Butuh PLTS.
            </li>
            <li>
              <b>Simulasi AUTO firmware</b>: tambah di ≥ 12,5 V, lepas di &lt; 12,2 V, tanpa syarat aki penuh. Cukup aki terisi.
            </li>
            <li>
              <b>Fast-forward</b>: satu hari data rumah diputar cepat; keputusan memakai SoC simulasi, relai asli ikut digerakkan.
            </li>
            <li>Ketiganya memakai proteksi yang sama: V ≤ {fmt(protV, 1)} V atau SoC &lt; {AKTUAL.proteksiSoc} % → semua kanal OFF.</li>
          </ul>
        </Card>
      </div>

      <StatusLogika sys={sys} />

      <KartuAturan
        judul="Aturan mode aktual"
        keterangan="firmware/lsh_a02, 18 Nov 2026"
        baris={[
          {
            kondisi: `Aki PENUH: V ≥ ${fmt(vPenuh, 1)} V dan |I| ≤ ${fmt(AKTUAL.arusEkorA, 2)} A bertahan ${AKTUAL.sinkronMenit} menit`,
            aksi: "SoC disetel 100 % (sinkron); status PENUH bertahan selama SoC ≥ 98 %",
            nada: "warn",
          },
          { kondisi: `Status PENUH dan V ≥ ${fmt(vPenuh, 1)} V bertahan ${waitSec} s`, aksi: `Nyalakan 1 kanal AUTO berikutnya sesuai prioritas, tidak dalam ${AKTUAL.jedaMenit} menit setelah pelepasan`, nada: "warn" },
          { kondisi: `SoC ≥ ${AKTUAL.lepasSoc} % dan V ≥ ${fmt(AKTUAL.teganganAman, 1)} V`, aksi: "Pertahankan kanal yang menyala", nada: "ok" },
          {
            kondisi: `${AKTUAL.matiSoc} % ≤ SoC < ${AKTUAL.lepasSoc} % bertahan 6 s`,
            aksi: `Lepas kanal AUTO prioritas terendah satu per satu; kanal prioritas 1 (pompa) disisakan. Penambahan ditunda ${AKTUAL.jedaMenit} menit`,
            nada: "orange",
          },
          { kondisi: `SoC < ${AKTUAL.matiSoc} % atau V < ${fmt(AKTUAL.teganganAman, 1)} V bertahan 6 s`, aksi: "Lepas kanal AUTO satu per satu sampai semua mati, termasuk pompa", nada: "orange" },
          {
            kondisi: `V ≤ ${fmt(protV, 1)} V atau SoC < ${AKTUAL.proteksiSoc} % bertahan 6 s`,
            aksi: `Proteksi tegangan rendah: semua kanal OFF termasuk MANUAL. Pulih bila V ≥ ${fmt(protV + AKTUAL.pulihDv, 1)} V dan SoC ≥ ${AKTUAL.pulihSoc} % selama 60 s`,
            nada: "danger",
          },
          { kondisi: "Data INA226 hilang > 10 s", aksi: "Semua kanal AUTO OFF", nada: "danger" },
        ]}
      />

      <RelaiRingkas sys={sys} />
    </div>
  );
}
