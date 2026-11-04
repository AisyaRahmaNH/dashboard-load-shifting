/**
 * Rincian energi dialihkan per beban per hari (SPEC 7.45): tooltip grafik batang Riwayat Data dan tabel per hari.
 * Angkanya dari `ringkasEnergi` (riwayat.ts), rumus yang sama dengan kartu Ringkasan di Beranda.
 */
import { CHANNEL_IDS, CHANNEL_META, fmt, type ChannelId } from "../services/dataService";
import type { RingkasHari } from "../services/riwayat";

export const WARNA_KANAL: Record<ChannelId, string> = { ch1: "#1E88E5", ch2: "#22C55E", ch3: "#F59E0B" };
const teksMenit = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} m`);

/** Tooltip grafik batang: Wh, berapa kali menyala, lama menyala tiap beban. */
export function TipEnergi({ active, label, rincian }: { active?: boolean; label?: string; rincian?: RingkasHari[] }) {
  const r = rincian?.find((x) => x.label === label);
  if (!active || !r) return null;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">{label}</p>
      {CHANNEL_IDS.map((k) => (
        <p key={k} className="flex items-center gap-2 tabular-nums">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: WARNA_KANAL[k] }} />
          {CHANNEL_META[k].code} {CHANNEL_META[k].short}: <b>{fmt(r.kanal[k].wh, 1)} Wh</b>
          <span className="text-slate-300">
            · {r.kanal[k].nyala}× nyala · {teksMenit(r.kanal[k].menit)}
          </span>
        </p>
      ))}
      <p className="mt-1 border-t border-white/20 pt-1 font-bold">Total {fmt(r.totalWh, 1)} Wh</p>
    </div>
  );
}

/** Tabel per hari, terbaru di atas. */
export function TabelEnergi({ rincian }: { rincian: RingkasHari[] }) {
  const baris = [...rincian].reverse();
  return (
    <details open={baris.length <= 7} className="mt-3">
      <summary className="cursor-pointer text-sm font-bold text-brand">Rincian per beban per hari</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-right text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 text-left font-semibold">Tanggal</th>
              {CHANNEL_IDS.map((k) => (
                <th key={k} className="py-2 font-semibold">
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: WARNA_KANAL[k] }} />
                  {CHANNEL_META[k].code} {CHANNEL_META[k].short}
                </th>
              ))}
              <th className="py-2 font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((r) => {
              const kosong = r.nBaris === 0;
              return (
                <tr key={r.awal} className="border-b border-slate-100 last:border-0">
                  <td className="py-1.5 text-left font-semibold">{r.label}</td>
                  {CHANNEL_IDS.map((k) => (
                    <td key={k} className="py-1.5">
                      {kosong ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <>
                          <b>{fmt(r.kanal[k].wh, 1)} Wh</b>
                          <span className="block text-xs text-slate-500">
                            {r.kanal[k].nyala}× · {teksMenit(r.kanal[k].menit)}
                          </span>
                        </>
                      )}
                    </td>
                  ))}
                  <td className="py-1.5 font-bold">{kosong ? <span className="font-normal text-slate-400">—</span> : `${fmt(r.totalWh, 1)} Wh`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Wh = energi dialihkan (rating × menit menyala dalam mode AUTO). "×" = berapa kali beban berubah dari mati ke menyala; menit = lama menyala semua
        mode. Hari ini sama dengan kartu Ringkasan di Beranda.
      </p>
    </details>
  );
}
