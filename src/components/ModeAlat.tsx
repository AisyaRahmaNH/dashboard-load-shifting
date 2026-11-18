/**
 * Bagian bersama menu Mode Alat (SPEC 7.88): Fast-forward, Simulasi AUTO firmware (mode uji), dan Aktual.
 * Tiap mode memakai aturan tegangan yang BERBEDA, jadi tiap halaman menampilkan skala tegangannya sendiri
 * (AmbangTegangan) dan tabel aturannya sendiri (KartuAturan).
 */
import type { ReactNode } from "react";
import { CHANNEL_META, fmt, type SystemState } from "../services/dataService";
import { Card, CardTitle, ChannelIcon, cx } from "./ui";

export type Nada = "ok" | "warn" | "orange" | "danger" | "netral";
const latar: Record<Nada, string> = {
  ok: "bg-ok/25",
  warn: "bg-warn/35",
  orange: "bg-orange-400/35",
  danger: "bg-danger/30",
  netral: "bg-slate-200",
};
const titik: Record<Nada, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  orange: "bg-orange-500",
  danger: "bg-danger",
  netral: "bg-slate-400",
};

export interface Zona {
  dari: number;
  sampai: number;
  label: string;
  nada: Nada;
}

/**
 * Skala tegangan aki dengan zona keputusan dan jarum tegangan sekarang. `v` = tegangan mentah dari telemetri
 * (firmware memutuskan dengan tegangan terfilter EMA, jadi keputusan bisa tertinggal ±10 s dari jarum).
 */
export function AmbangTegangan({ v, zona, min, max, ada }: { v: number; zona: Zona[]; min: number; max: number; ada: boolean }) {
  const pos = (x: number) => `${((Math.min(max, Math.max(min, x)) - min) / (max - min)) * 100}%`;
  const batas = [...new Set(zona.flatMap((z) => [z.dari, z.sampai]).filter((x) => x > min && x < max))].sort((a, b) => a - b);
  const aktif = ada ? zona.find((z) => v >= z.dari && v < z.sampai) : undefined;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-4xl leading-none font-extrabold tabular-nums">
          {ada ? fmt(v, 2) : "—"} <span className="text-xl font-bold text-slate-500">V</span>
        </p>
        {aktif && (
          <p className="flex items-center gap-2 font-semibold">
            <span className={cx("h-3 w-3 rounded-full", titik[aktif.nada])} />
            {aktif.label}
          </p>
        )}
      </div>
      <div className="relative mt-7 mb-9">
        <div className="flex h-4 overflow-hidden rounded-full">
          {zona.map((z) => (
            <div key={z.dari} className={latar[z.nada]} style={{ width: `${((Math.min(max, z.sampai) - Math.max(min, z.dari)) / (max - min)) * 100}%` }} title={z.label} />
          ))}
        </div>
        {batas.map((x) => (
          <div key={x} className="absolute top-0 h-4 w-0.5 bg-white" style={{ left: pos(x) }}>
            <span className="absolute top-5 -translate-x-1/2 text-xs font-bold whitespace-nowrap text-slate-600 tabular-nums">{fmt(x, 1)}</span>
          </div>
        ))}
        {ada && (
          <div className="absolute -top-2.5 h-9 -translate-x-1/2 transition-all duration-700" style={{ left: pos(v) }} aria-hidden>
            <div className="mx-auto h-full w-1 rounded-full bg-ink ring-2 ring-white" />
          </div>
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {zona.map((z) => (
          <li key={z.dari} className="flex items-center gap-2 text-slate-600">
            <span className={cx("h-2.5 w-2.5 rounded-full", titik[z.nada])} />
            {z.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarisAturan {
  kondisi: ReactNode;
  aksi: ReactNode;
  nada: Nada;
}

/** Tabel aturan satu mode: kondisi → tindakan. */
export function KartuAturan({ id, judul, keterangan, baris, catatan }: { id?: string; judul: string; keterangan?: string; baris: BarisAturan[]; catatan?: ReactNode }) {
  return (
    <Card id={id}>
      <CardTitle right={keterangan ? <span className="text-sm text-slate-500">{keterangan}</span> : undefined}>{judul}</CardTitle>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left">
          <thead className="text-sm text-slate-500">
            <tr>
              <th className="py-2 pr-4 font-semibold">Kondisi</th>
              <th className="py-2 font-semibold">Tindakan firmware</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {baris.map((b, k) => (
              <tr key={k} className="align-top">
                <td className="py-2.5 pr-4">
                  <span className="flex items-start gap-2.5">
                    <span className={cx("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", titik[b.nada])} />
                    <span className="font-semibold">{b.kondisi}</span>
                  </span>
                </td>
                <td className="py-2.5 text-slate-700">{b.aksi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {catatan && <div className="mt-3 text-sm text-slate-500">{catatan}</div>}
    </Card>
  );
}

/** Ringkasan relai nyata: urut prioritas, nyala/mati, mode. */
export function RelaiRingkas({ sys, judul = "Relai (beban nyata)" }: { sys: SystemState; judul?: string }) {
  return (
    <Card offline={!sys.online} offlineText="Alat terputus: status relai tidak diketahui">
      <CardTitle right={<span className="text-sm text-slate-500">urut prioritas firmware</span>}>{judul}</CardTitle>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {sys.priority.map((id, n) => {
          const c = sys.status[id];
          return (
            <li key={id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
              <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", c.on ? "bg-ok/15 text-ok" : "bg-slate-100 text-slate-400")}>
                <ChannelIcon id={id} className="h-6 w-6" />
              </span>
              <div className="min-w-0 leading-tight">
                <p className="font-bold">
                  {CHANNEL_META[id].code} {CHANNEL_META[id].name}
                </p>
                <p className="text-sm text-slate-500">
                  Prioritas {n + 1} · {c.mode} · <b className={c.on ? "text-ok" : "text-slate-500"}>{c.on ? "ON" : "OFF"}</b>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
