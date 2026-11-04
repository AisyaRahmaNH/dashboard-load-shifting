import { useEffect, useState } from "react";
import { mulaiData, sendCommand, setScenario, useSystem, type Command } from "./services/dataService";
import { HALAMAN_BERHEADER, Sidebar, StatusAkun, type PageKey } from "./components/Sidebar";
import { Header } from "./components/Header";
import { ProtectionBanner } from "./components/ProtectionBanner";
import { DaftarNotifikasi } from "./components/Notifikasi";
import { ReplayBar } from "./components/ReplayBar";
import { aturParameter, sysReplay, useReplay } from "./services/replay";
import { CommandContext, cx } from "./components/ui";
import { Beranda } from "./pages/Beranda";
import { KontrolManual } from "./pages/KontrolManual";
import { Otomatis } from "./pages/Otomatis";
import { RiwayatData } from "./pages/RiwayatData";
import { UnduhHari } from "./components/UnduhHari";
import { Pengaturan } from "./pages/Pengaturan";
import { SimulasiBeban } from "./pages/SimulasiBeban";
import { hentikanSimulasi, useSimulasiBeban } from "./services/simulasiBeban";
import Login from "./pages/Login";
import SesiProvider, { useAkses, useRumah, type Sesi } from "./services/sesi";
import { useJagaLayar } from "./services/layar";
import { setModeWaktu, usePilihanWaktu } from "./services/tampilan";
import { ChevronLeft, ChevronRight, FlaskConical, History, TriangleAlert } from "lucide-react";
import { fmt, fmtDate, teganganValid } from "./services/dataService";
import { sekarang } from "./services/jam";
import { tanggalWIB } from "./services/sumberAsli";

/** Tanggal WIB "YYYY-MM-DD" digeser n hari. */
const geserTanggal = (t: string, n: number) => tanggalWIB(Date.parse(`${t}T12:00:00+07:00`) + n * 86_400_000);

export default function App() {
  return (
    <SesiProvider>
      <Gerbang />
    </SesiProvider>
  );
}

/** Dashboard hanya tampil setelah login sebagai admin/anggota/tamu. */
function Gerbang() {
  const sesi = useRumah();
  return sesi.status === "masuk" ? <Dashboard sesi={sesi} /> : <Login sesi={sesi} />;
}

function Dashboard({ sesi }: { sesi: Extract<Sesi, { status: "masuk" }> }) {
  const sys = useSystem();
  const { bisaKontrol } = useAkses();
  const [page, setPage] = useState<PageKey>(() => (["manual", "otomatis", "simulasi", "riwayat", "pengaturan"].find((k) => location.hash === `#${k}`) as PageKey) ?? "beranda");
  const waktu = usePilihanWaktu();
  const tsHistoris = Date.parse(`${waktu.tanggal}T12:00:00+07:00`);
  const hariIni = tanggalWIB(sekarang());
  const pakaiHeader = HALAMAN_BERHEADER.includes(page);

  // Simulasi Beban (SPEC 7.25): dihentikan saat keluar (semua kanal kembali AUTO, sebelum sumber data ditutup);
  // menutup/memuat ulang tab saat simulasi aktif meminta konfirmasi karena relai tetap MANUAL
  const sim = useSimulasiBeban();
  useEffect(() => () => hentikanSimulasi(), []);
  useEffect(() => {
    if (!sim.aktif) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", tahan);
    return () => removeEventListener("beforeunload", tahan);
  }, [sim.aktif]);
  // Sumber data (MQTT / Firebase / DEMO) berjalan selama login; berhenti saat keluar.
  useEffect(() => mulaiData({ rumahId: sesi.rumahId, uid: sesi.uid, peran: sesi.peran }), [sesi.rumahId, sesi.uid, sesi.peran]);
  useJagaLayar(); // "Layar tetap menyala" (Pengaturan → Layar Perangkat Ini)
  // Mode Request (SPEC 7.16): kartu, grafik, dan alur energi memakai simulasi; kontrol & pengaturan tetap alat asli
  const replay = useReplay();
  useEffect(() => aturParameter(sys.settings, sys.priority), [sys.settings, sys.priority]);
  const tampil = replay.mode === "request" ? sysReplay(sys, replay) : sys;

  useEffect(() => {
    const k = new URLSearchParams(location.search).get("skenario");
    if (k === "proteksi" || k === "offline") setScenario(k);
  }, []);

  // Perintah langsung dikirim, termasuk MANUAL ON pemanas (peringatan konfirmasi dihapus atas permintaan tim, SPEC 7.18)
  const request = (c: Command) => {
    if (!bisaKontrol) return; // tamu: mode lihat saja
    sendCommand(c);
  };

  return (
    <CommandContext.Provider value={request}>
      <div className="min-h-screen bg-canvas">
        <Sidebar page={page} onNavigate={setPage} alat={{ online: sys.online, lastSeen: sys.lastSeen, ready: sys.ready }} />
        <DaftarNotifikasi daftar={sys.notifikasi} />
        <main className="px-4 pt-4 pb-24 md:ml-[15rem] md:px-7 md:py-5">
          <div className="mx-auto flex max-w-[110rem] flex-col gap-5">
            {/* Header (Langsung/History, badge simulasi) hanya di halaman yang memerlukannya (SPEC 6.1) */}
            {pakaiHeader ? (
              <Header online={sys.online} lastSeen={sys.lastSeen} ready={sys.ready} simulasi={sys.simulasi} />
            ) : (
              <div className="rounded-xl bg-white px-4 py-2.5 shadow-card md:hidden">
                <StatusAkun online={sys.online} lastSeen={sys.lastSeen} ready={sys.ready} />
              </div>
            )}
            {pakaiHeader && replay.mode === "request" && <ReplayBar r={replay} />}
            {sys.status.proteksi && sys.online && <ProtectionBanner v={sys.telemetry.v} protV={sys.settings.protV} />}
            {/* SPEC 7.30: tegangan 0 V = VBS INA226 tidak tersambung; firmware mematikan semua kanal AUTO sampai terbaca */}
            {sys.online && sys.ready && replay.mode !== "request" && !teganganValid(sys.telemetry) && (
              <div role="alert" className="flex flex-wrap items-start gap-3 rounded-2xl bg-danger/10 px-4 py-3 font-semibold text-danger">
                <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="flex-1">
                  Tegangan aki tidak terbaca ({fmt(sys.telemetry.v, 2)} V), padahal arus masih terbaca. Pin <b>VBS INA226</b> tidak mendapat
                  tegangan: cek fuse <b>F5</b> dan kabel <b>W12b</b> (F5 → VBS). Selama ini relai AUTO <b>tidak akan menyala</b> karena
                  firmware menganggap data aki tidak aman. Bila layar PZEM-015 menunjukkan tegangan normal, F5 baik dan masalahnya di kabel/pin VBS.
                </p>
              </div>
            )}
            {sim.aktif && page !== "simulasi" && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-warn/15 px-4 py-3 font-semibold text-[#92400e]">
                <FlaskConical className="h-5 w-5 shrink-0" />
                <p className="flex-1">Simulasi Beban aktif: relai dikendalikan simulasi dan proteksi beban lebih, CSTC dijeda.</p>
                <button className="rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-[#92400e] shadow-card hover:bg-slate-50" onClick={() => setPage("simulasi")}>
                  Buka Simulasi Beban
                </button>
              </div>
            )}
            {pakaiHeader && waktu.mode === "historis" && replay.mode !== "request" && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand/10 px-4 py-3 font-semibold text-brand">
                <History className="h-5 w-5 shrink-0" />
                <p className="min-w-[16rem] flex-1">
                  Mode History: grafik menampilkan <b>{fmtDate(tsHistoris)} {waktu.tanggal.slice(0, 4)}</b>. Kartu, kontrol, dan relai tetap
                  menunjukkan kondisi alat <b>sekarang</b>; alat berjalan normal.
                </p>
                {/* SPEC 7.26: pilih tanggal riwayat (sampai hari ini) */}
                <div className="flex items-center gap-1">
                  <button aria-label="Hari sebelumnya" className="rounded-lg p-1.5 hover:bg-white" onClick={() => setModeWaktu("historis", geserTanggal(waktu.tanggal, -1))}>
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <input
                    type="date"
                    aria-label="Tanggal riwayat"
                    value={waktu.tanggal}
                    max={hariIni}
                    onChange={(e) => e.target.value && setModeWaktu("historis", e.target.value > hariIni ? hariIni : e.target.value)}
                    className="rounded-lg border border-brand/30 bg-white px-2 py-1 font-semibold text-ink"
                  />
                  <button
                    aria-label="Hari berikutnya"
                    disabled={waktu.tanggal >= hariIni}
                    className="rounded-lg p-1.5 hover:bg-white disabled:opacity-40"
                    onClick={() => setModeWaktu("historis", geserTanggal(waktu.tanggal, 1))}
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
                <button className="rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-brand shadow-card hover:bg-slate-50" onClick={() => setModeWaktu("langsung")}>
                  Kembali ke Langsung
                </button>
                {/* SPEC 7.39: unduh data & log tanggal ini, tautan ke Riwayat Data */}
                <div className="basis-full">
                  <UnduhHari sys={sys} tanggal={waktu.tanggal} onRiwayat={() => setPage("riwayat")} />
                </div>
              </div>
            )}
            <div key={page} className={cx("pop")}>
              {page === "beranda" && <Beranda sys={tampil} />}
              {page === "manual" && <KontrolManual sys={sys} />}
              {page === "otomatis" && <Otomatis sys={tampil} />}
              {page === "simulasi" && <SimulasiBeban sys={sys} />}
              {page === "riwayat" && <RiwayatData sys={sys} onNavigate={setPage} />}
              {page === "pengaturan" && <Pengaturan sys={sys} />}
            </div>
          </div>
        </main>
      </div>
    </CommandContext.Provider>
  );
}
