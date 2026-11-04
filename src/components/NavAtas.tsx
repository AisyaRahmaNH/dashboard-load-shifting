/**
 * NavAtas — navigasi atas dengan menu tarik-turun berkolom (SPEC 6.1/6.2, 4 Nov 2026), menggantikan sidebar.
 * Referensi Aisya: menu Notion (kolom pertama huruf besar tebal), XM (judul kolom kapital abu + garis pemisah kolom),
 * Harvard (panel navy layar penuh berikon untuk HP).
 *
 * Bilah 1 (laptop): identitas proyek · akun · tema. Bilah 2: logo, Pantau ▾, Kendali ▾, Simulasi Beban, Pengaturan,
 * status alat. Menu terbuka saat diklik atau disorot mouse; Esc / klik di luar menutup.
 */
import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from "react";
import {
  CalendarDays,
  ChevronDown,
  CloudSun,
  Droplets,
  FlaskConical,
  Flame,
  History,
  House,
  Lightbulb,
  LogOut,
  Menu,
  Moon,
  Radio,
  Settings,
  SlidersHorizontal,
  Sun,
  BatteryMedium,
  Workflow,
  X,
} from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, fmtDate, fmtUmur, type ChannelId, type SystemState } from "../services/dataService";
import { sekarang, useJam } from "../services/jam";
import { LABEL_PERAN, keluar, useRumah } from "../services/sesi";
import { setModeWaktu, usePilihanWaktu } from "../services/tampilan";
import { tanggalWIB } from "../services/sumberAsli";
import { gantiTema, useTema } from "../services/tema";
import { cx } from "./ui";

export type PageKey = "beranda" | "manual" | "otomatis" | "simulasi" | "riwayat" | "pengaturan";
/** Halaman yang memakai header lengkap (Langsung/History, badge simulasi); halaman lain tanpa header (SPEC 6.1). */
export const HALAMAN_BERHEADER: PageKey[] = ["beranda", "otomatis"];

/** Pindah halaman; `jangkar` = id bagian di halaman tujuan yang perlu digulir ke layar. */
export type Navigasi = (p: PageKey, jangkar?: string) => void;

type Ikon = typeof House;
const IKON_KANAL: Record<ChannelId, Ikon> = { ch1: Droplets, ch2: Flame, ch3: Lightbulb };
const HARI = 86_400_000;

/* ----------------------------------------- isi menu ----------------------------------------- */
interface ItemBesar {
  page: PageKey;
  label: string;
  ket: string;
  ikon: Ikon;
}
const PANTAU: ItemBesar[] = [
  { page: "beranda", label: "Beranda", ket: "Kondisi alat sekarang", ikon: House },
  { page: "riwayat", label: "Riwayat Data", ket: "Grafik, log kejadian, unduh CSV", ikon: History },
];
const KENDALI: ItemBesar[] = [
  { page: "manual", label: "Kontrol Manual", ket: "AUTO / ON / OFF tiap kanal", ikon: SlidersHorizontal },
  { page: "otomatis", label: "Status Aki dan Prioritas Beban", ket: "SoC aki, logika keputusan, rumus, prioritas", ikon: Workflow },
];
type IdMenu = "pantau" | "kendali";
const GRUP: Record<IdMenu, PageKey[]> = { pantau: ["beranda", "riwayat"], kendali: ["manual", "otomatis"] };

/** Tanggal yang bisa dibuka cepat di mode History: kemarin s.d. 3 hari lalu */
function daftarHari() {
  const kini = sekarang();
  return [1, 2, 3].map((n) => {
    const ts = kini - n * HARI;
    return { tanggal: tanggalWIB(ts), label: n === 1 ? "Kemarin" : `${n} hari lalu`, tgl: fmtDate(ts) };
  });
}

/* ------------------------------------------ bagian kecil ------------------------------------------ */
function StatusAlat({ sys, ringkas, gelap }: { sys: SystemState; ringkas?: boolean; gelap?: boolean }) {
  const now = useJam();
  return (
    <p className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap" title={sys.ready ? `Data terakhir ${fmtUmur(now - sys.lastSeen)}` : undefined}>
      <span className={cx("h-2.5 w-2.5 shrink-0 rounded-full", sys.online ? "pulse-ring bg-ok" : "bg-danger")} />
      <span className={gelap ? (sys.online ? "text-[#4ade80]" : "text-[#f87171]") : sys.online ? "text-ok" : "text-danger"}>{sys.online ? "Alat online" : "Alat offline"}</span>
      {!ringkas && sys.ready && <span className="text-slate-500">· data {fmtUmur(now - sys.lastSeen)}</span>}
    </p>
  );
}

function Logo({ onClick, terang }: { onClick: () => void; terang?: boolean }) {
  const tema = useTema();
  const gelap = terang || tema === "gelap";
  return (
    <button onClick={onClick} className="flex shrink-0 items-center gap-2.5" aria-label="LSH-A02, ke Beranda">
      <img src={`${import.meta.env.BASE_URL}${gelap ? "favicon-gelap.svg" : "favicon-terang.svg"}`} alt="" className="h-9 w-9" />
      <span className="font-display text-2xl leading-none font-extrabold tracking-tight">LSH-A02</span>
    </button>
  );
}

/** Judul kolom ala XM: kapital kecil abu-abu */
const JudulKolom = ({ children, gelap }: { children: ReactNode; gelap?: boolean }) => (
  <p className={cx("eyebrow mb-3", gelap ? "text-white/55" : "text-slate-400")}>{children}</p>
);

/* -------------------------------------------- panel -------------------------------------------- */
function PanelPantau({ pergi, page }: { pergi: Navigasi; page: PageKey }) {
  const w = usePilihanWaktu();
  return (
    <div className="grid grid-cols-[1.2fr_auto_auto] divide-x divide-slate-200">
      <div className="pr-8">
        <JudulKolom>Halaman</JudulKolom>
        {PANTAU.map((it) => (
          <button key={it.page} onClick={() => pergi(it.page)} className="group mb-3 block text-left last:mb-0">
            <span className={cx("font-display block text-[1.6rem] leading-tight font-bold group-hover:text-brand", page === it.page && "text-brand")}>{it.label}</span>
            <span className="text-sm text-slate-500">{it.ket}</span>
          </button>
        ))}
      </div>
      <div className="px-8">
        <JudulKolom>Lihat tanggal</JudulKolom>
        <ul className="space-y-2.5">
          <li>
            <button
              onClick={() => {
                setModeWaktu("langsung");
                pergi("beranda");
              }}
              className={cx("flex items-center gap-2 whitespace-nowrap hover:text-brand", w.mode === "langsung" && "font-bold")}
            >
              <Radio className="h-4 w-4 text-ok" /> Sekarang (Langsung)
            </button>
          </li>
          {daftarHari().map((h) => (
            <li key={h.tanggal}>
              <button
                onClick={() => {
                  setModeWaktu("historis", h.tanggal);
                  pergi("beranda");
                }}
                className={cx("flex items-baseline gap-2 whitespace-nowrap hover:text-brand", w.mode === "historis" && w.tanggal === h.tanggal && "font-bold")}
              >
                {h.label} <span className="text-sm text-slate-500">{h.tgl}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="pl-8">
        <JudulKolom>Data rumah Dess</JudulKolom>
        <ul className="space-y-2.5">
          <li>
            <button onClick={() => pergi("riwayat", "beban-aki-dess")} className="flex items-center gap-2 hover:text-brand">
              <BatteryMedium className="h-4 w-4 text-slate-500" /> Beban &amp; aki setahun
            </button>
          </li>
          <li>
            <button onClick={() => pergi("riwayat", "cuaca-setahun")} className="flex items-center gap-2 hover:text-brand">
              <CloudSun className="h-4 w-4 text-slate-500" /> Cuaca setahun
            </button>
          </li>
          <li>
            <button onClick={() => pergi("simulasi")} className="flex items-center gap-2 hover:text-brand">
              <CalendarDays className="h-4 w-4 text-slate-500" /> Profil beban harian
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

function PanelKendali({ pergi, page, sys }: { pergi: Navigasi; page: PageKey; sys: SystemState }) {
  return (
    <div className="grid grid-cols-[1.25fr_1.4fr] divide-x divide-slate-200">
      <div className="pr-8">
        <JudulKolom>Halaman</JudulKolom>
        {KENDALI.map((it) => (
          <button key={it.page} onClick={() => pergi(it.page)} className="group mb-3 block text-left last:mb-0">
            <span className={cx("font-display block text-[1.6rem] leading-tight font-bold group-hover:text-brand", page === it.page && "text-brand")}>{it.label}</span>
            <span className="text-sm text-slate-500">{it.ket}</span>
          </button>
        ))}
      </div>
      <div className="pl-8">
        <JudulKolom>Kanal sekarang</JudulKolom>
        <ul className="divide-y divide-slate-100">
          {CHANNEL_IDS.map((id) => {
            const k = sys.status[id];
            const I = IKON_KANAL[id];
            return (
              <li key={id}>
                <button onClick={() => pergi("manual")} className="flex w-full items-center gap-3 py-2 text-left hover:text-brand">
                  <I className="h-4 w-4 shrink-0 text-slate-500" />
                  <span className="flex-1">
                    <b>{CHANNEL_META[id].code}</b> {CHANNEL_META[id].short}
                  </span>
                  <span className={cx("text-sm font-bold", k.on ? "text-ok" : "text-slate-500")}>{k.on ? "ON" : "OFF"}</span>
                  <span className="w-16 text-right text-xs font-semibold text-slate-500">{k.mode}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {sys.status.proteksi && <p className="mt-2 text-sm font-bold text-danger">Proteksi aki aktif: semua beban dimatikan.</p>}
      </div>
    </div>
  );
}

/* ----------------------------------------- panel HP (Harvard) ----------------------------------------- */
function MenuHP({ sys, page, pergi, tutup }: { sys: SystemState; page: PageKey; pergi: Navigasi; tutup: () => void }) {
  const sesi = useRumah();
  const tema = useTema();
  const w = usePilihanWaktu();
  const tombolX = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    tombolX.current?.focus();
    const tahan = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = tahan;
    };
  }, []);
  const item = (p: PageKey, label: string, I: Ikon) => (
    <button key={p} onClick={() => pergi(p)} className={cx("flex items-center gap-3 py-2.5 text-lg font-semibold", page === p ? "text-white" : "text-white/80")}>
      <I className="h-5 w-5 shrink-0" />
      <span className={cx(page === p && "underline decoration-2 underline-offset-[6px]")}>{label}</span>
    </button>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 overflow-y-auto bg-ink px-5 pt-4 pb-10 text-white md:hidden">
      <div className="flex items-center justify-between">
        <button ref={tombolX} onClick={tutup} aria-label="Tutup menu" className="-ml-1 p-1">
          <X className="h-8 w-8" strokeWidth={2.5} />
        </button>
        <StatusAlat sys={sys} ringkas gelap />
      </div>
      <p className="font-display mt-5 border-b border-white/30 pb-3 text-4xl font-bold">Menu</p>

      <div className="mt-4 grid gap-6">
        <section>
          <JudulKolom gelap>Pantau</JudulKolom>
          {item("beranda", "Beranda", House)}
          {item("riwayat", "Riwayat Data", History)}
          <button
            onClick={() => {
              setModeWaktu(w.mode === "historis" ? "langsung" : "historis", tanggalWIB(sekarang() - HARI));
              pergi("beranda");
            }}
            className="flex items-center gap-3 py-2.5 text-lg font-semibold text-white/80"
          >
            <CalendarDays className="h-5 w-5 shrink-0" /> {w.mode === "historis" ? "Kembali ke Langsung" : "Lihat kemarin (History)"}
          </button>
        </section>
        <section>
          <JudulKolom gelap>Kendali</JudulKolom>
          {item("manual", "Kontrol Manual", SlidersHorizontal)}
          {item("otomatis", "Status Aki dan Prioritas Beban", Workflow)}
          {item("simulasi", "Simulasi Beban", FlaskConical)}
        </section>
        <section>
          <JudulKolom gelap>Sistem</JudulKolom>
          {item("pengaturan", "Pengaturan", Settings)}
          <button onClick={gantiTema} className="flex items-center gap-3 py-2.5 text-lg font-semibold text-white/80">
            {tema === "gelap" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />} Mode {tema === "gelap" ? "terang" : "gelap"}
          </button>
        </section>
      </div>

      {sesi.status === "masuk" && (
        <div className="mt-8 flex items-center justify-between border-t border-white/30 pt-4">
          <div className="leading-tight">
            <p className="font-bold">{sesi.nama}</p>
            <p className="text-sm text-white/60">{LABEL_PERAN[sesi.peran]}{sesi.peran === "tamu" ? " · lihat saja" : ""}</p>
          </div>
          <button onClick={keluar} className="flex items-center gap-2 border border-white/60 px-4 py-2 font-bold">
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------- utama ------------------------------------------------- */
export function NavAtas({ page, onNavigate, sys }: { page: PageKey; onNavigate: Navigasi; sys: SystemState }) {
  const sesi = useRumah();
  const tema = useTema();
  const [buka, setBuka] = useState<IdMenu | null>(null);
  const [hp, setHp] = useState(false);
  const akar = useRef<HTMLDivElement>(null);
  const tundaTutup = useRef<number | undefined>(undefined);
  /** Menu dibuka karena disorot mouse: klik berikutnya menahan menu tetap terbuka, bukan menutupnya */
  const dariSorot = useRef(false);

  const pergi: Navigasi = (p, jangkar) => {
    setBuka(null);
    setHp(false);
    onNavigate(p, jangkar);
  };

  // Esc & klik di luar menutup menu
  useEffect(() => {
    if (!buka) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setBuka(null);
      akar.current?.querySelector<HTMLButtonElement>(`[data-menu="${buka}"]`)?.focus();
    };
    const luar = (e: PointerEvent) => !akar.current?.contains(e.target as Node) && setBuka(null);
    addEventListener("keydown", esc);
    addEventListener("pointerdown", luar);
    return () => {
      removeEventListener("keydown", esc);
      removeEventListener("pointerdown", luar);
    };
  }, [buka]);

  // Sorot mouse: buka langsung, tutup dengan jeda kecil supaya mouse sempat pindah ke panel
  const masuk = (id: IdMenu) => (e: PE) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(tundaTutup.current);
    setBuka((b) => {
      if (b !== id) dariSorot.current = true;
      return id;
    });
  };
  const keluarMouse = (e: PE) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(tundaTutup.current);
    tundaTutup.current = window.setTimeout(() => setBuka(null), 180);
  };
  const tetap = () => clearTimeout(tundaTutup.current);

  const pemicu = (id: IdMenu, label: string) => {
    const aktif = GRUP[id].includes(page);
    return (
      <div onPointerEnter={masuk(id)} onPointerLeave={keluarMouse} className="relative flex h-full items-stretch">
        <button
          data-menu={id}
          aria-expanded={buka === id}
          aria-haspopup="true"
          onClick={() => {
            const tutup = buka === id && !dariSorot.current;
            dariSorot.current = false;
            setBuka(tutup ? null : id);
          }}
          className={cx(
            "flex items-center gap-1.5 border-b-2 px-4 font-semibold transition",
            aktif ? "border-brand text-brand" : "border-transparent hover:text-brand",
            buka === id && "text-brand",
          )}
        >
          {label}
          <ChevronDown className={cx("h-4 w-4 transition-transform", buka === id && "rotate-180")} />
        </button>
      </div>
    );
  };
  const tautan = (p: PageKey, label: string) => (
    <button
      onClick={() => pergi(p)}
      className={cx("flex items-center border-b-2 px-4 font-semibold transition", page === p ? "border-brand text-brand" : "border-transparent hover:text-brand")}
    >
      {label}
    </button>
  );

  return (
    <div ref={akar} className="sticky top-0 z-40">
      {/* Bilah 1 (XM): identitas & akun */}
      <div className="hidden border-b border-slate-200 bg-slate-50 md:block">
        <div className="mx-auto flex h-9 max-w-[110rem] items-center justify-between px-7 text-sm">
          <p className="min-w-0 truncate pr-4 text-slate-500" title="Load Shifter PLTS 50 Wp · JDSS EMS: Manajemen Energi Sisi Beban PLTS Off-grid · Capstone A-02 DTETI UGM">Load Shifter PLTS 50 Wp · JDSS EMS: Manajemen Energi Sisi Beban PLTS Off-grid · Capstone A-02 DTETI UGM</p>
          <div className="flex shrink-0 items-center divide-x divide-slate-300">
            {sesi.status === "masuk" && (
              <>
                <span className="px-3 font-semibold">
                  {sesi.nama} <span className="font-medium text-slate-500">· {LABEL_PERAN[sesi.peran]}{sesi.peran === "tamu" ? " (lihat saja)" : ""}</span>
                </span>
                <button onClick={keluar} className="flex items-center gap-1.5 px-3 font-semibold text-brand hover:underline">
                  <LogOut className="h-3.5 w-3.5" /> Keluar
                </button>
              </>
            )}
            <button onClick={gantiTema} className="flex items-center gap-1.5 pl-3 font-semibold hover:text-brand" aria-label={tema === "gelap" ? "Ganti ke mode terang" : "Ganti ke mode gelap"}>
              {tema === "gelap" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />} {tema === "gelap" ? "Terang" : "Gelap"}
            </button>
          </div>
        </div>
      </div>

      {/* Bilah 2: logo + menu + status alat */}
      <nav aria-label="Menu utama" className="border-b border-slate-200 bg-white">
        <div className="relative mx-auto flex h-16 max-w-[110rem] items-stretch gap-2 px-4 md:px-7">
          <div className="flex items-center pr-4">
            <Logo onClick={() => pergi("beranda")} />
          </div>
          <div className="hidden items-stretch md:flex">
            {pemicu("pantau", "Pantau")}
            {pemicu("kendali", "Kendali")}
            {tautan("simulasi", "Simulasi Beban")}
            {tautan("pengaturan", "Pengaturan")}
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden sm:block">
              <StatusAlat sys={sys} />
            </span>
            <span className="sm:hidden">
              <StatusAlat sys={sys} ringkas />
            </span>
            <button onClick={() => setHp(true)} className="flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 font-bold md:hidden" aria-label="Buka menu">
              <Menu className="h-5 w-5" /> Menu
            </button>
          </div>

          {/* Panel tarik-turun (Notion/XM): menempel di bawah bilah, rata kiri dengan menu */}
          {buka && (
            <div
              onPointerEnter={tetap}
              onPointerLeave={keluarMouse}
              className="absolute top-full left-4 z-50 mt-2 hidden w-[min(54rem,calc(100vw-2rem))] rounded-lg border border-slate-300 bg-white p-7 shadow-[0_18px_40px_-18px_rgba(11,37,69,0.35)] md:left-7 md:block"
            >
              {buka === "pantau" ? <PanelPantau pergi={pergi} page={page} /> : <PanelKendali pergi={pergi} page={page} sys={sys} />}
            </div>
          )}
        </div>
      </nav>

      {hp && <MenuHP sys={sys} page={page} pergi={pergi} tutup={() => setHp(false)} />}
    </div>
  );
}
