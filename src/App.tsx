import { useEffect, useState } from "react";
import { mulaiData, sendCommand, setScenario, useSystem, type Command } from "./services/dataService";
import { Sidebar, type PageKey } from "./components/Sidebar";
import { Header } from "./components/Header";
import { ProtectionBanner } from "./components/ProtectionBanner";
import { DaftarNotifikasi } from "./components/Notifikasi";
import { ReplayBar } from "./components/ReplayBar";
import { aturParameter, sysReplay, useReplay } from "./services/replay";
import { CommandContext, Modal, btnGhost, cx } from "./components/ui";
import { Beranda } from "./pages/Beranda";
import { KontrolManual } from "./pages/KontrolManual";
import { Otomatis } from "./pages/Otomatis";
import { RiwayatData } from "./pages/RiwayatData";
import { Pengaturan } from "./pages/Pengaturan";
import Login from "./pages/Login";
import SesiProvider, { useAkses, useRumah, type Sesi } from "./services/sesi";
import { useJagaLayar } from "./services/layar";
import { setModeWaktu, usePilihanWaktu } from "./services/tampilan";
import { History } from "lucide-react";
import { fmtDate } from "./services/dataService";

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
  const [page, setPage] = useState<PageKey>(() => (["manual", "otomatis", "riwayat", "pengaturan"].find((k) => location.hash === `#${k}`) as PageKey) ?? "beranda");
  const [pending, setPending] = useState<Command | null>(null);
  const waktu = usePilihanWaktu();
  const tsHistoris = Date.parse(`${waktu.tanggal}T12:00:00+07:00`);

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

  const request = (c: Command) => {
    if (!bisaKontrol) return; // tamu: mode lihat saja
    if (c.channel === "ch2" && c.mode === "MANUAL" && c.on) setPending(c);
    else sendCommand(c);
  };

  return (
    <CommandContext.Provider value={request}>
      <div className="min-h-screen bg-canvas">
        <Sidebar page={page} onNavigate={setPage} />
        <DaftarNotifikasi daftar={sys.notifikasi} />
        <main className="px-4 pt-4 pb-24 md:ml-[15rem] md:px-7 md:py-5">
          <div className="mx-auto flex max-w-[110rem] flex-col gap-5">
            <Header online={sys.online} lastSeen={sys.lastSeen} ready={sys.ready} simulasi={sys.simulasi} />
            {replay.mode === "request" && <ReplayBar r={replay} />}
            {sys.status.proteksi && sys.online && <ProtectionBanner v={sys.telemetry.v} protV={sys.settings.protV} />}
            {waktu.mode === "historis" && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand/10 px-4 py-3 font-semibold text-brand">
                <History className="h-5 w-5 shrink-0" />
                <p className="flex-1">
                  Mode historis: grafik menampilkan <b>{fmtDate(tsHistoris)} {waktu.tanggal.slice(0, 4)}</b>. Kartu, kontrol, dan relai tetap
                  menunjukkan kondisi alat <b>sekarang</b>; alat berjalan normal.
                </p>
                <button className="rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-brand shadow-card hover:bg-slate-50" onClick={() => setModeWaktu("langsung")}>
                  Kembali ke Langsung
                </button>
              </div>
            )}
            <div key={page} className={cx("pop")}>
              {page === "beranda" && <Beranda sys={tampil} asli={sys} />}
              {page === "manual" && <KontrolManual sys={sys} />}
              {page === "otomatis" && <Otomatis sys={tampil} />}
              {page === "riwayat" && <RiwayatData sys={sys} />}
              {page === "pengaturan" && <Pengaturan sys={sys} />}
            </div>
          </div>
        </main>
      </div>
      <Modal
        open={!!pending}
        title="Nyalakan pemanas akuarium?"
        actions={
          <>
            <button className={btnGhost} onClick={() => setPending(null)}>Batal</button>
            <button
              className="rounded-xl bg-warn px-4 py-2.5 font-semibold text-white hover:bg-[#d97706]"
              onClick={() => {
                if (pending) sendCommand(pending);
                setPending(null);
              }}
            >
              Ya, nyalakan
            </button>
          </>
        }
      >
        Pemanas (25 W) adalah beban terbesar dan akan keluar dari logika otomatis. Pantau suhu air dan kondisi aki selama mode MANUAL.
      </Modal>
    </CommandContext.Provider>
  );
}
