import { BatteryMedium, Plug, Sun, Timer, Zap } from "lucide-react";
import { arahArus, dayaBeban, fmt, socAki, sumberTerukur, teganganValid, teksDaya, type SystemState } from "../services/dataService";
import { StatCard } from "../components/StatCard";
import { EnergyFlow } from "../components/EnergyFlow";
import { EnergyChart } from "../components/EnergyChart";
import { PengukuranListrik } from "../components/PengukuranListrik";
import { PengisianAki } from "../components/PengisianAki";
import { RingkasanHari } from "../components/RingkasanHari";
import { cx } from "../components/ui";
import { N_LATENSI, useLatensi } from "../services/latensi";

export function Beranda({ sys }: { sys: SystemState }) {
  const { telemetry: t, status: s } = sys;
  const loading = !sys.ready;
  const offline = !sys.online;
  const soc = socAki(t); // SPEC 7.27: SoC coulomb counting ESP32, cadangan taksiran tegangan
  const pct = soc.pct;
  const chOn = (["ch1", "ch2", "ch3"] as const).filter((id) => s[id].on).length;
  const vOk = teganganValid(t); // SPEC 7.30: 0 V = VBS INA226 tidak tersambung, bukan aki kosong
  const arah = arahArus(t.i);
  const beban = dayaBeban(t, s); // SPEC 7.19: beban dari PZEM-004T
  const sumberW = sumberTerukur(t); // SPEC 7.29: hanya bila INA226 #2 terpasang
  const lat = useLatensi(); // SPEC 7.93: latensi ESP32 → dashboard
  const detik = (ms: number | null) => (ms === null ? "—" : fmt(ms / 1000, 2));

  return (
    <div className="flex flex-col gap-4">
      {/* SPEC 7.28/7.29: kartu sumber hanya tampil bila daya sumber TERUKUR INA226 #2 (tanpa sensor = tanpa taksiran) */}
      {/* id = jangkar anak menu Beranda (SPEC 7.62) */}
      <div id="bacaan-sensor" className={cx("grid scroll-mt-28 grid-cols-1 gap-4", sumberW === null ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2 xl:grid-cols-5")}>
        {sumberW !== null && (
          <StatCard
            loading={loading}
            offline={offline}
            tone="ok"
            icon={<Sun />}
            title="Panel Surya"
            value={fmt(sumberW, 1)}
            unit="W"
            sub={
              <span className="text-xs">
                terukur INA226 #2 · {fmt(t.pv_v ?? 0, 2)} V × {fmt(t.pv_i ?? 0, 2)} A{t.limit ? " · SCC membatasi" : ""}
              </span>
            }
          />
        )}
        <StatCard
          loading={loading}
          offline={offline}
          id="sensor-baterai"
          tone={pct === null || pct < 30 ? "danger" : "ok"}
          icon={<BatteryMedium />}
          title="Baterai (SoC)"
          value={pct === null ? "—" : String(pct)}
          unit={pct === null ? "" : "%"}
          sub={
            vOk ? (
              <span className="text-xs">
                {fmt(t.v, 2)} V ·{" "}
                {soc.sumber === "esp32" ? "coulomb counting ESP32" : "perkiraan dari tegangan (tabel firmware)"}
              </span>
            ) : (
              <span className="text-xs font-semibold text-danger">Tegangan aki tidak terbaca ({fmt(t.v, 2)} V) · cek F5 → VBS INA226</span>
            )
          }
          footer={
            pct !== null && (
            <div className="flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div className={cx("h-full rounded-full transition-all duration-700", pct < 30 ? "bg-danger" : pct < 50 ? "bg-warn" : "bg-ok")} style={{ width: `${pct}%` }} />
              </div>
              <span className="font-extrabold">{pct}%</span>
            </div>
            )
          }
        />
        <StatCard
          loading={loading}
          offline={offline}
          id="sensor-arus"
          tone={arah === "isi" ? "ok" : arah === "suplai" ? "warn" : "brand"}
          icon={<Zap />}
          title="Arus Aki"
          value={`${t.i >= 0 ? "+" : "−"}${fmt(Math.abs(t.i), 2)}`}
          unit="A"
          sub={
            <span
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold",
                arah === "isi" ? "bg-ok/12 text-[#15803d]" : arah === "suplai" ? "bg-warn/15 text-[#b45309]" : "bg-slate-100 text-slate-600",
              )}
            >
              <span className={cx("h-2 w-2 rounded-full", arah === "isi" ? "bg-ok" : arah === "suplai" ? "bg-warn" : "bg-slate-400")} />
              {arah === "isi" ? "Mengisi" : arah === "suplai" ? "Menyuplai beban" : "Diam (±0,1 A)"}
            </span>
          }
        />
        <StatCard
          loading={loading}
          offline={offline}
          id="sensor-beban"
          tone="brand"
          icon={<Plug />}
          title="Beban Saat Ini"
          value={teksDaya(beban, beban.total)}
          unit="W"
          sub={
            <>
              {chOn} dari 3 kanal menyala
              <span className="text-xs">{beban.sumber === "pzem" ? ` · PZEM-004T (dari aki ≈ ${fmt(t.load_w, 0)} W)` : " · PZEM-004T belum terbaca"}</span>
            </>
          }
        />
        {/* SPEC 7.93: latensi sensor → dashboard (spesifikasi no. 4), rumus ringkas di bawah angka */}
        <StatCard
          loading={loading}
          offline={offline}
          id="sensor-latensi"
          tone={lat.rataMs === null ? "brand" : lat.rataMs <= 2000 ? "ok" : "warn"}
          icon={<Timer />}
          title="Latensi Data"
          value={detik(lat.rataMs)}
          unit={lat.rataMs === null ? "" : "s"}
          sub={
            <span className="text-xs">
              {lat.n ? `rata-rata ${lat.n} pesan · terakhir ${detik(lat.terakhirMs)} s · P95 ${detik(lat.p95Ms)} s` : "menunggu telemetri MQTT dari ESP32"}
              {lat.rataMs !== null && (lat.rataMs <= 2000 ? " · memenuhi target ≤ 2 s" : " · melebihi target 2 s")}
            </span>
          }
          footer={
            <p className="text-[0.7rem] leading-snug text-slate-500">
              <b className="text-ink">L = t<sub>terima</sub> − ts</b>: t<sub>terima</sub> = jam dashboard saat pesan MQTT tiba (dikoreksi jam server Firebase), ts = waktu baca
              sensor dari ESP32 (NTP). Rata-rata & P95 dari {N_LATENSI} pesan terakhir.
              {lat.perDetik && " ts firmware masih per detik, jadi L bisa lebih besar 0–1 s dari sebenarnya."}
              {lat.dibuang > 0 && ` ${lat.dibuang} pesan dibuang (selisih jam > 60 s).`}
            </p>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div id="alur-energi" className="scroll-mt-28 xl:col-span-8">
          <EnergyFlow t={t} s={s} offline={offline} loading={loading} />
        </div>
        <div id="ringkasan" className="scroll-mt-28 xl:col-span-4">
          {/* SPEC 7.45: rumus sama dengan grafik Riwayat Data (per beban: Wh, berapa kali menyala) */}
          <RingkasanHari sys={sys} loading={loading} />
        </div>
      </div>

      {/* SPEC 7.27: demo charging expo — tahap pengisian, arus & energi masuk, SoC, grafik tegangan/arus */}
      <div id="pengisian-aki" className="scroll-mt-28">
        <PengisianAki sys={sys} loading={loading} offline={offline} />
      </div>

      <div id="pengukuran-listrik" className="scroll-mt-28">
        <PengukuranListrik t={t} offline={offline} loading={loading} />
      </div>


      {/* Kontrol Perangkat dihapus dari Beranda (SPEC 7.23): nyala/mati beban hanya di halaman Kontrol Beban */}
      <div id="data-aki-konsumsi" className="scroll-mt-28">
        <EnergyChart sys={sys} />
      </div>
    </div>
  );
}
