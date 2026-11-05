/**
 * Rincian energi dialihkan per hari (SPEC 7.45, 7.74): tooltip grafik batang Riwayat Data dan tabel per hari.
 * Energi = TOTAL terukur PZEM-004T selama relai AUTO menyala (PZEM tidak bisa memisah per beban), jadi per beban hanya
 * ditampilkan berapa kali dan berapa lama menyala. Angkanya dari `ringkasEnergi` (riwayat.ts), sama dengan Ringkasan Beranda.
 */
import { CHANNEL_IDS, CHANNEL_META, fmt, type ChannelId } from "../services/dataService";
import type { RingkasHari } from "../services/riwayat";

export const WARNA_KANAL: Record<ChannelId, string> = { ch1: "#1E88E5", ch2: "#22C55E", ch3: "#F59E0B" };
/** Lama menyala: "1 j 05 m 12 d", "20 m 35 d", "45 d" (SPEC 7.75) */
export const teksDurasi = (detik: number) => {
  const j = Math.floor(detik / 3600);
  const m = Math.floor((detik % 3600) / 60);
  const d = Math.round(detik % 60);
  const dua = (x: number) => String(x).padStart(2, "0");
  if (j) return `${j} j ${dua(m)} m ${dua(d)} d`;
  if (m) return `${m} m ${dua(d)} d`;
  return `${d} d`;
};

/** Tooltip grafik batang: energi total (PZEM), lalu berapa kali & lama menyala tiap beban. */
export function TipEnergi({ active, label, rincian }: { active?: boolean; label?: string; rincian?: RingkasHari[] }) {
  const r = rincian?.find((x) => x.label === label);
  if (!active || !r) return null;
  return (
    <div className="rounded-xl bg-ink px-3.5 py-2.5 text-sm text-white shadow-xl">
      <p className="mb-1 font-bold">
        {label} · {fmt(r.totalWh, 1)} Wh <span className="font-normal text-slate-300">(PZEM-004T)</span>
      </p>
      {CHANNEL_IDS.map((k) => (
        <p key={k} className="flex items-center gap-2 tabular-nums">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: WARNA_KANAL[k] }} />
          {CHANNEL_META[k].code} {CHANNEL_META[k].short}
          <span className="text-slate-300">
            · {r.kanal[k].nyala}× nyala · {teksDurasi(r.kanal[k].detik)}
          </span>
        </p>
      ))}
      {r.menitTanpaPzem > 0 && <p className="mt-1 text-xs text-amber-300">{r.menitTanpaPzem} menit relai AUTO menyala tanpa data PZEM (tidak dihitung)</p>}
    </div>
  );
}

/** Tabel per hari, terbaru di atas. */
export function TabelEnergi({ rincian }: { rincian: RingkasHari[] }) {
  const baris = [...rincian].reverse();
  return (
    <details open={baris.length <= 7} className="mt-3">
      <summary className="cursor-pointer text-sm font-bold text-brand">Rincian per hari</summary>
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
              <th className="py-2 font-semibold">Energi dialihkan</th>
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
                          {r.kanal[k].nyala}×<span className="block text-xs text-slate-500">{teksDurasi(r.kanal[k].detik)}</span>
                        </>
                      )}
                    </td>
                  ))}
                  <td className="py-1.5 font-bold">
                    {kosong ? <span className="font-normal text-slate-400">—</span> : `${fmt(r.totalWh, 1)} Wh`}
                    {!kosong && r.menitTanpaPzem > 0 && <span className="block text-xs font-normal text-[#b45309]">{r.menitTanpaPzem} m tanpa PZEM</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Energi dialihkan = daya terukur PZEM-004T × waktu, dihitung pada menit saat relai menyala dan semuanya dalam mode AUTO. PZEM mengukur total ketiga
        beban sekaligus, jadi per beban hanya ditampilkan berapa kali menyala ("×") dan lama menyala (jam, menit, detik; detik dari jam kejadian ON/OFF di Log
        Kejadian, selain itu per menit). Hari ini sama dengan kartu Ringkasan di Beranda.
      </p>
    </details>
  );
}
