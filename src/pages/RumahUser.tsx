/**
 * Halaman khusus RUMAH USER: PLTS atap 4,95 kWp milik Dess (SPEC 7.61). Data inverter rumah (bukan purwarupa 50 Wp), jadi
 * dipisah dari menu purwarupa (Pantau, Kendali, Simulasi Beban). Berisi kartu yang sebelumnya ada di Riwayat Data.
 */
import { Home } from "lucide-react";
import { BebanAkiDess } from "../components/BebanAkiDess";
import { CuacaSetahun } from "../components/CuacaSetahun";
import { Card, PageHeading } from "../components/ui";

const DATA = [
  ["Panel surya", "4,95 kWp (PLTS atap)"],
  ["Inverter", "hybrid 48 V / 5 kVA"],
  ["Aki", "LFP 48 V (penuh ±52,5 V)"],
  ["Lokasi", "Yogyakarta"],
  ["Data", "ekspor Dess Monitor ±5 menit, Juli 2026 (dianggap berulang setahun)"],
];

export function RumahUser() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Rumah PLTS 4,95 kWp"
        desc="Data inverter rumah user sampel (Dess), bukan data purwarupa 50 Wp. Pola Juli 2026 dipakai sebagai acuan satu tahun (sama dengan basis Juli × 12 laporan C-501)."
      />
      <Card>
        <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
            <Home className="h-6 w-6" />
          </span>
          <dl className="grid flex-1 grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {DATA.map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow text-slate-500">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
      {/* id = jangkar dari menu atas (SPEC 6.1) */}
      <div id="beban-aki-dess" className="scroll-mt-28">
        <BebanAkiDess />
      </div>
      <div id="cuaca-setahun" className="scroll-mt-28">
        <CuacaSetahun />
      </div>
    </div>
  );
}
