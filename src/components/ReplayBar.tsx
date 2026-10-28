import { useRef, useState } from "react";
import { FlaskConical, Pause, Play, Radio, RotateCcw } from "lucide-react";
import { fmtHour } from "../services/dataService";
import { jamDesimalWIB } from "../services/jam";
import { tanggalWIB } from "../services/sumberAsli";
import {
  DETIK_PER_LANGKAH,
  KECEPATAN,
  MENIT_LANGKAH,
  hariKe,
  hariReplay,
  keLangsung,
  mulaiRequest,
  setKecepatan,
  setPutar,
  setWaktu,
  ulangRequest,
  type KeadaanReplay,
} from "../services/replay";
import { btnGhost, btnPrimary, cx } from "./ui";

const fmtTanggalPanjang = (ts: number) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(ts);

/**
 * Bilah mode Request (SPEC 7.16): tanggal & jam simulasi, jalur hari 00.00–24.00 (geser saat jeda), putar/jeda, ulang,
 * kecepatan 1×–16×, dan tanggal mulai. Seluruh dashboard mengikuti jam ini, kecuali Kontrol Perangkat (alat asli).
 */
export function ReplayBar({ r }: { r: KeadaanReplay }) {
  const jalurRef = useRef<HTMLDivElement>(null);
  const [seret, setSeret] = useState(false);
  const tanggal = tanggalWIB(r.ts);
  const awal = Date.parse(`${tanggal}T00:00:00+07:00`);
  const jam = jamDesimalWIB(r.ts);
  const h = hariReplay(tanggal);
  const posisi = `${(jam / 24) * 100}%`;
  const keWaktu = (clientX: number) => {
    const b = jalurRef.current?.getBoundingClientRect();
    if (!b) return;
    const q = Math.max(0, Math.min(1, (clientX - b.left) / b.width));
    setWaktu(awal + Math.min(q * 24, 24 - MENIT_LANGKAH / 60) * 3600_000);
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-l-4 border-slate-200 border-l-warn bg-white px-4 py-3 shadow-card" aria-label="Mode Request">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warn/15 text-[#b45309]">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="text-xs font-extrabold tracking-wide text-[#b45309]">MODE REQUEST · SIMULASI ×{r.speed}</p>
            <p className="text-lg font-extrabold">{fmtTanggalPanjang(r.ts)}</p>
          </div>
          <div className="ml-2 text-center leading-none">
            <p className="text-3xl font-extrabold tabular-nums">{fmtHour(jam)}</p>
            <p className="mt-1 text-xs text-slate-500">hari ke-{hariKe(r)}</p>
          </div>
        </div>

        <div className="min-w-[12rem] flex-1">
          <div
            ref={jalurRef}
            role="slider"
            tabIndex={0}
            aria-label="Jam simulasi hari ini (geser saat dijeda)"
            aria-valuemin={0}
            aria-valuemax={24}
            aria-valuenow={Math.round(jam * 100) / 100}
            aria-valuetext={`${fmtTanggalPanjang(r.ts)} ${fmtHour(jam)}`}
            className={cx("relative touch-none rounded-full bg-slate-200", r.playing ? "h-2" : "h-2.5 cursor-grab", seret && "cursor-grabbing")}
            onPointerDown={(e) => {
              if (r.playing) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setSeret(true);
              keWaktu(e.clientX);
            }}
            onPointerMove={(e) => seret && keWaktu(e.clientX)}
            onPointerUp={() => setSeret(false)}
            onKeyDown={(e) => {
              if (r.playing) return;
              if (e.key === "ArrowRight") setWaktu(Math.min(awal + (24 * 60 - MENIT_LANGKAH) * 60_000, r.ts + MENIT_LANGKAH * 60_000));
              if (e.key === "ArrowLeft") setWaktu(Math.max(awal, r.ts - MENIT_LANGKAH * 60_000));
            }}
          >
            <div className={cx("absolute inset-y-0 left-0 rounded-full", r.playing ? "bg-brand" : "bg-warn")} style={{ width: posisi }} />
            {!r.playing && <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-warn shadow-md" style={{ left: posisi }} />}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-slate-400">
            {["00.00", "06.00", "12.00", "18.00", "24.00"].map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
          {!r.playing && <p className="mt-0.5 text-xs font-semibold text-[#b45309]">↔ Saat dijeda, geser titik oranye untuk memindahkan jam simulasi</p>}
        </div>

        <div className="flex items-center gap-2">
          <button className={cx(btnPrimary, "px-3")} onClick={() => setPutar(!r.playing)} aria-label={r.playing ? "Jeda" : "Putar"}>
            {r.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span className="hidden sm:inline">{r.playing ? "Jeda" : "Putar"}</span>
          </button>
          <button className={cx(btnGhost, "px-3")} onClick={ulangRequest} aria-label="Ulang dari tanggal mulai" title="Ulang dari tanggal mulai pukul 06.00">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Kecepatan">
          {KECEPATAN.map((v) => (
            <button
              key={v}
              aria-pressed={r.speed === v}
              onClick={() => setKecepatan(v)}
              className={cx("rounded-lg px-2.5 py-1.5 text-sm font-bold tabular-nums transition", r.speed === v ? "bg-brand text-white" : "text-slate-500 hover:text-ink")}
            >
              {v}×
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <label className="flex items-center gap-2 font-semibold text-slate-600">
          Tanggal mulai
          <input
            type="date"
            value={r.mulai}
            onChange={(e) => e.target.value && mulaiRequest(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-ink"
          />
        </label>
        <span className="min-w-0 flex-1">
          Simulasi purwarupa 50 Wp dengan cuaca asli Dess{h?.tanggalData ? ` ${h.tanggalData}` : ""}, langkah {MENIT_LANGKAH} menit (1× = satu langkah tiap{" "}
          {DETIK_PER_LANGKAH} detik), berlanjut ke hari berikutnya. Kartu, grafik, dan alur energi menampilkan simulasi; <b>Kontrol Perangkat tetap
          alat asli</b> dan tidak ada perintah yang dikirim oleh simulasi.
        </span>
        {!h && !r.galat && <span className="font-semibold text-brand">Menghitung simulasi…</span>}
        {r.galat && <span className="font-semibold text-danger">Simulasi gagal: {r.galat}</span>}
        <button className={cx(btnGhost, "px-3 py-1.5 text-sm")} onClick={keLangsung}>
          <Radio className="h-4 w-4" /> Kembali ke Langsung
        </button>
      </div>
    </section>
  );
}
