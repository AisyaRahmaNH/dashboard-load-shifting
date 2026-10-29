import type { ReactNode } from "react";
import { Activity, CalendarRange } from "lucide-react";
import { fmt, fmtClock, fmtDuration, fmtInt } from "../services/dataService";
import { useKinerja, type Angka, type Jenis, type Kinerja } from "../services/kinerja";
import { Card, CardTitle, Skeleton } from "./ui";

/** Kinerja load shifting (SPEC 7.13, 7.21): sesi ini & sejak pertama dipasang, hanya data alat asli dari riwayat Firebase. */
const bagi = (a: number, b: number) => (b > 0 ? a / b : 0);
const tglPendek = (t: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(Date.parse(`${t}T12:00:00+07:00`));

function Nilai({ label, angka, satuan, kecil }: { label: string; angka: string; satuan?: string; kecil?: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="text-xl font-extrabold tabular-nums">
        {angka}
        {satuan && <span className="ml-1 text-sm font-bold text-slate-400">{satuan}</span>}
      </p>
      {kecil && <p className="text-xs text-slate-500">{kecil}</p>}
    </div>
  );
}

function Panel({ ikon, judul, sub, children }: { ikon: ReactNode; judul: string; sub: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
      <div>
        <p className="flex items-center gap-2 font-bold">
          {ikon}
          {judul}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{sub}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>
    </div>
  );
}

/** Isi baku: lama menyala, energi, perpindahan, dan rata-rata per jam menyala. */
function Isi({ a, tarif }: { a: Omit<Angka, "hari">; tarif: number }) {
  const jam = a.detik / 3600;
  return (
    <>
      <Nilai label="Lama menyala" angka={fmtDuration(a.detik)} />
      <Nilai label="Energi dialihkan" angka={fmt(a.wh, a.wh < 100 ? 1 : 0)} satuan="Wh" kecil={`± Rp ${fmtInt((a.wh / 1000) * tarif)}`} />
      <Nilai label="Perpindahan relai" angka={fmtInt(a.pindah)} satuan="kali" />
      <Nilai label="Rata-rata energi" angka={fmt(bagi(a.wh, jam), 1)} satuan="Wh/jam" />
      <Nilai label="Rata-rata perpindahan" angka={fmt(bagi(a.pindah, jam), 1)} satuan="kali/jam" />
    </>
  );
}

export function KinerjaLoadShifting({ tarif }: { tarif: number }) {
  const { kinerja, galat } = useKinerja();
  return <TampilanKinerja k={kinerja} galat={galat} tarif={tarif} />;
}

export function TampilanKinerja({ k, galat, tarif }: { k: Kinerja | null; galat: string | null; tarif: number }) {
  // Hanya data alat asli; data uji ESP32 palsu tidak ditampilkan (SPEC 7.21)
  const jenis: Jenis = "asli";
  const t = k?.total[jenis];

  return (
    <Card>
      <CardTitle right={<span className="rounded-full bg-ok/12 px-2.5 py-0.5 text-xs font-bold text-[#15803d]">ALAT ASLI</span>}>Kinerja Load Shifting</CardTitle>
      {galat && !k ? (
        <p className="py-6 text-center font-semibold text-slate-400">Statistik belum bisa dibaca dari Firebase ({galat}).</p>
      ) : !k || !t ? (
        <Skeleton className="h-44 w-full" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel
            ikon={<Activity className="h-5 w-5 text-ok" />}
            judul={k.sesi?.aktif ? "Sesi ini" : "Sesi terakhir hari ini"}
            sub={
              k.sesi ? (
                <>
                  Mulai {fmtClock(k.sesi.mulai)}
                  {k.sesi.aktif ? " · masih menyala" : ` · berhenti ${fmtClock(k.sesi.akhir)}`}
                </>
              ) : (
                "Belum ada riwayat alat asli hari ini (ESP32 menulis satu baris tiap ±60 detik)"
              )
            }
          >
            {k.sesi && <Isi a={k.sesi} tarif={tarif} />}
          </Panel>
          <Panel
            ikon={<CalendarRange className="h-5 w-5 text-brand" />}
            judul="Sejak pertama dipasang"
            sub={k.mulai[jenis] ? `Sejak ${tglPendek(k.mulai[jenis]!)} · ${t.hari} hari menyala` : "Belum ada data alat asli"}
          >
            {t.detik > 0 && (
              <>
                <Isi a={t} tarif={tarif} />
                <Nilai label="Rata-rata per hari menyala" angka={fmt(bagi(t.wh, t.hari), 1)} satuan="Wh/hari" />
              </>
            )}
          </Panel>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-400">
        Dari riwayat Firebase (diperbarui tiap ±60 detik). Lama menyala = waktu alat mengirim data; energi dialihkan = rating kanal yang dinyalakan CSTC
        (mode AUTO) × lama menyala (taksiran); perpindahan = relai dinyalakan/dimatikan CSTC. Rata-rata dibagi lama menyala saja, bukan 24 jam. Hanya data
        alat asli: data uji ESP32 palsu, mode DEMO, dan simulasi tidak dihitung.
      </p>
    </Card>
  );
}
