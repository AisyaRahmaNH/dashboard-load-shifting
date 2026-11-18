/**
 * NavAtas — navigasi atas (SPEC 6.1/6.2). Sejak 5 Nov 2026 (SPEC 7.62, permintaan Aisya): menu Pantau & Kendali diganti
 * Beranda ▾ · Kontrol Beban ▾ · Riwayat Data ▾ · Simulasi Beban ▾ · Pengaturan ▾ (7.66), lalu (dipisah garis) Rumah 4,95 kWp ▾.
 * Tiap menu punya daftar tarik-turun berisi bagian-bagian halamannya (jangkar gulir); bagian yang punya anak membuka
 * sub-menu ke kanan (inspirasi: situs Padukuhan Blunyah Gede, menu Lembaga → LPM → UMKM).
 *
 * Mouse: sorot membuka daftar, klik label membuka halaman. Keyboard: Tab masuk ke daftar (focus-within), Esc menutup.
 * Layar sentuh: ketuk label/bagian yang punya anak hanya membuka daftarnya. HP: tombol Menu → panel navy layar penuh.
 */
import { useEffect, useRef, useState, type KeyboardEvent as KE, type PointerEvent as PE } from "react";
import { Activity, ChevronDown, ChevronRight, FastForward, FlaskConical, History, Home, House, LogOut, Menu, Moon, Settings, SlidersHorizontal, Sun, X } from "lucide-react";
import { CHANNEL_IDS, CHANNEL_META, fmtUmur, type SystemState } from "../services/dataService";
import { useJam } from "../services/jam";
import { LABEL_PERAN, keluar, useRumah } from "../services/sesi";
import { gantiTema, useTema } from "../services/tema";
import { cx } from "./ui";

export type PageKey = "beranda" | "manual" | "simulasi" | "modeuji" | "aktual" | "riwayat" | "pengaturan" | "rumah";
/** Halaman yang memakai header lengkap (Langsung/History, badge simulasi); halaman lain tanpa header (SPEC 6.1). */
export const HALAMAN_BERHEADER: PageKey[] = ["beranda"];

/** Pindah halaman; `jangkar` = id bagian di halaman tujuan yang perlu digulir ke layar. */
export type Navigasi = (p: PageKey, jangkar?: string) => void;

type Ikon = typeof House;

/* ----------------------------------------- isi menu ----------------------------------------- */
/** Satu baris di daftar tarik-turun: bagian halaman (`id` = jangkar) atau halaman utuh (tanpa `id`). */
interface Item {
  label: string;
  page: PageKey;
  id?: string;
  ikon?: Ikon;
  anak?: Item[];
}
interface MenuUtama {
  kunci: string;
  label: string;
  /** halaman yang dibuka saat label diklik; kosong = menu pengelompok saja */
  page?: PageKey;
  ikon: Ikon;
  anak?: Item[];
}

const b = (label: string, page: PageKey, id: string, anak?: Item[]): Item => ({ label, page, id, anak });

/** Urutan menu purwarupa (SPEC 7.62). Id jangkar dipasang di halaman masing-masing. */
const MENU: MenuUtama[] = [
  {
    kunci: "beranda",
    label: "Beranda",
    page: "beranda",
    ikon: House,
    anak: [
      b("Bacaan Sensor", "beranda", "bacaan-sensor", [
        b("Baterai (SoC)", "beranda", "sensor-baterai"),
        b("Arus Aki", "beranda", "sensor-arus"),
        b("Beban Saat Ini", "beranda", "sensor-beban"),
      ]),
      b("Alur Energi", "beranda", "alur-energi"),
      b("Ringkasan Hari Ini", "beranda", "ringkasan"),
      b("Pengisian Aki", "beranda", "pengisian-aki"),
      b("Pengukuran Listrik", "beranda", "pengukuran-listrik"),
      b("Data Aki dan Konsumsi", "beranda", "data-aki-konsumsi"),
    ],
  },
  {
    kunci: "kontrol",
    label: "Kontrol Beban",
    page: "manual",
    ikon: SlidersHorizontal,
    anak: CHANNEL_IDS.map((id) => b(`${CHANNEL_META[id].code} · ${CHANNEL_META[id].name}`, "manual", `kanal-${id}`)),
  },
  {
    kunci: "riwayat",
    label: "Riwayat Data",
    page: "riwayat",
    ikon: History,
    anak: [
      b("Tegangan & Arus Aki", "riwayat", "tegangan-arus-aki"),
      b("Energi Teralihkan per Kanal", "riwayat", "energi-teralihkan"),
      b("Log Kejadian", "riwayat", "log-kejadian"),
    ],
  },
  {
    // SPEC 7.88: menu Simulasi Beban (7.66) menjadi Mode Alat dengan tiga mode; tiap mode punya aturan tegangan sendiri
    kunci: "mode",
    label: "Mode Alat",
    page: "simulasi",
    ikon: FlaskConical,
    anak: [
      {
        label: "Fast-forward (sensor asli)",
        page: "simulasi",
        ikon: FastForward,
        anak: [b("Simulasi Cara Kerja Alat", "simulasi", "cara-kerja-alat"), b("Skala Rumah ↔ Purwarupa", "simulasi", "skala")],
      },
      { label: "Simulasi AUTO firmware (tanpa PLTS)", page: "modeuji", ikon: FlaskConical },
      { label: "Aktual", page: "aktual", ikon: Activity },
    ],
  },
  {
    // SPEC 7.63: halaman Status Aki dan Prioritas Beban digabung ke Pengaturan
    kunci: "pengaturan",
    label: "Pengaturan",
    page: "pengaturan",
    ikon: Settings,
    anak: [
      b("Prioritas Kanal", "pengaturan", "prioritas-kanal"),
      b("Tarif Listrik", "pengaturan", "tarif-listrik"),
      b("Status Logika (SoC)", "pengaturan", "status-logika"),
      b("Rumus & Perhitungan SoC", "pengaturan", "rumus-soc"),
    ],
  },
];
/** SPEC 7.61: menu rumah user dipisah dari menu purwarupa */
const MENU_RUMAH: MenuUtama = {
  kunci: "rumah",
  label: "Rumah 4,95 kWp",
  page: "rumah",
  ikon: Home,
  anak: [b("Rata-rata Beban & Aki", "rumah", "beban-aki-dess"), b("Cuaca Setahun", "rumah", "cuaca-setahun")],
};

/** Halaman yang termasuk sebuah menu (untuk garis bawah menu aktif) */
const halamanMenu = (m: MenuUtama): PageKey[] => [...(m.page ? [m.page] : []), ...(m.anak ?? []).map((a) => a.page)];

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

const JudulKolom = ({ children }: { children: string }) => <p className="eyebrow mb-1 text-white/55">{children}</p>;

/* -------------------------------------- daftar tarik-turun (laptop) -------------------------------------- */
/** Kelas tampil/sembunyi daftar: muncul saat grup disorot atau ada fokus di dalamnya (keyboard / ketuk) */
const daftarKelas = "rounded-lg border border-slate-200 bg-white py-2 shadow-[0_18px_40px_-18px_rgba(11,37,69,0.35)]";

function BarisMenu({ it, page, pilih }: { it: Item; page: PageKey; pilih: (it: Item, e: React.MouseEvent) => void }) {
  const aktif = !it.id && it.page === page;
  return (
    <li className="group/sub relative">
      <button
        onClick={(e) => pilih(it, e)}
        aria-haspopup={it.anak ? "true" : undefined}
        className={cx(
          "flex w-full items-center justify-between gap-8 px-4 py-2.5 text-left text-[0.95rem] whitespace-nowrap transition hover:bg-slate-100 focus-visible:bg-slate-100 group-hover/sub:bg-slate-100",
          aktif ? "font-bold text-brand" : "text-ink",
        )}
      >
        <span className="flex items-center gap-2.5">
          {it.ikon && <it.ikon className="h-4 w-4 shrink-0 text-slate-500" />}
          {it.label}
        </span>
        {it.anak && <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
      </button>
      {it.anak && (
        <div className="invisible absolute top-0 left-full z-10 -mt-2 pl-1.5 opacity-0 transition group-focus-within/sub:visible group-focus-within/sub:opacity-100 group-hover/sub:visible group-hover/sub:opacity-100">
          <ul className={cx(daftarKelas, "min-w-52")}>
            {it.anak.map((a) => (
              <BarisMenu key={a.id ?? a.page} it={a} page={page} pilih={pilih} />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/* ----------------------------------------- panel HP (Harvard) ----------------------------------------- */
function MenuHP({ sys, page, pergi, tutup }: { sys: SystemState; page: PageKey; pergi: Navigasi; tutup: () => void }) {
  const sesi = useRumah();
  const tema = useTema();
  const tombolX = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    tombolX.current?.focus();
    const tahan = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = tahan;
    };
  }, []);
  const besar = (p: PageKey, label: string, I: Ikon) => (
    <button key={p + label} onClick={() => pergi(p)} className={cx("flex items-center gap-3 py-2 text-lg font-semibold", page === p ? "text-white" : "text-white/85")}>
      <I className="h-5 w-5 shrink-0" />
      <span className={cx(page === p && "underline decoration-2 underline-offset-[6px]")}>{label}</span>
    </button>
  );
  const kecil = (it: Item) => (
    <button key={it.id} onClick={() => pergi(it.page, it.id)} className="block py-1 pl-8 text-left text-[0.95rem] text-white/70 hover:text-white">
      {it.label}
    </button>
  );
  const kelompok = (m: MenuUtama) => (
    <section key={m.kunci}>
      {m.page ? besar(m.page, m.label, m.ikon) : <JudulKolom>{m.label}</JudulKolom>}
      {m.anak?.map((it) => (it.id ? kecil(it) : <div key={it.page}>{besar(it.page, it.label, it.ikon ?? m.ikon)}{it.anak?.map(kecil)}</div>))}
    </section>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 overflow-y-auto bg-ink px-5 pt-4 pb-10 text-white lg:hidden">
      <div className="flex items-center justify-between">
        <button ref={tombolX} onClick={tutup} aria-label="Tutup menu" className="-ml-1 p-1">
          <X className="h-8 w-8" strokeWidth={2.5} />
        </button>
        <StatusAlat sys={sys} ringkas gelap />
      </div>
      <p className="font-display mt-5 border-b border-white/30 pb-3 text-4xl font-bold">Menu</p>

      <div className="mt-4 grid gap-5">
        {MENU.map(kelompok)}
        <div className="border-t border-white/30 pt-4">
          <JudulKolom>Rumah user</JudulKolom>
          {kelompok(MENU_RUMAH)}
        </div>
        <button onClick={gantiTema} className="flex items-center gap-3 py-2 text-lg font-semibold text-white/85">
          {tema === "gelap" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />} Mode {tema === "gelap" ? "terang" : "gelap"}
        </button>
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
  const [hp, setHp] = useState(false);
  /** Menu yang baru dipakai untuk pindah halaman: disembunyikan sampai mouse keluar dari menu itu */
  const [ditutup, setDitutup] = useState<string | null>(null);
  /** Ketukan terakhir dari layar sentuh/pena (bukan mouse) */
  const sentuh = useRef(false);

  const pergi: Navigasi = (p, jangkar) => {
    setHp(false);
    onNavigate(p, jangkar);
  };
  const tutupDaftar = (kunci: string) => {
    setDitutup(kunci);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const menuAtas = (m: MenuUtama) => {
    const aktif = halamanMenu(m).includes(page);
    const tutup = ditutup === m.kunci;
    const pilih = (it: Item, e: React.MouseEvent) => {
      // Layar sentuh: bagian yang punya anak cukup membuka sub-menunya (fokus), tidak pindah halaman
      if (sentuh.current && it.anak) return (e.currentTarget as HTMLElement).focus();
      tutupDaftar(m.kunci);
      pergi(it.page, it.id);
    };
    const kelasLabel = cx(
      "flex items-center gap-1.5 px-3 font-semibold xl:px-4 whitespace-nowrap transition",
      // SPEC 7.86: halaman aktif = pil biru cerah (#1976D2) bertulisan putih tebal, kontras ±4,6 : 1 (WCAG AA)
      aktif
        ? "my-3 rounded-md bg-brand font-bold text-white shadow-sm"
        : "h-full border-b-2 border-transparent hover:text-brand group-focus-within:text-brand",
    );
    if (!m.anak)
      return (
        <button key={m.kunci} onClick={() => m.page && pergi(m.page)} className={kelasLabel}>
          {m.label}
        </button>
      );
    return (
      <div key={m.kunci} className="group relative flex items-stretch" onPointerLeave={() => tutup && setDitutup(null)}>
        <button
          aria-haspopup="true"
          onClick={(e) => {
            if (sentuh.current || !m.page) return (e.currentTarget as HTMLElement).focus();
            tutupDaftar(m.kunci);
            pergi(m.page);
          }}
          className={kelasLabel}
        >
          {m.label}
          <ChevronDown className="h-4 w-4 transition-transform group-focus-within:rotate-180 group-hover:rotate-180" />
        </button>
        <div
          className={cx(
            "invisible absolute top-full left-0 z-50 pt-1 opacity-0 transition",
            !tutup && "group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100",
          )}
        >
          <ul className={cx(daftarKelas, "min-w-60")}>
            {m.anak.map((it) => (
              <BarisMenu key={it.id ?? it.page} it={it} page={page} pilih={pilih} />
            ))}
          </ul>
        </div>
      </div>
    );
  };

  return (
    <div
      className="sticky top-0 z-40"
      onPointerDownCapture={(e: PE) => (sentuh.current = e.pointerType !== "mouse")}
      onKeyDown={(e: KE) => {
        if (e.key === "Escape") (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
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
          <div className="flex items-center pr-2">
            <Logo onClick={() => pergi("beranda")} />
          </div>
          <div className="hidden items-stretch lg:flex">
            {MENU.map(menuAtas)}
            <span className="mx-2 my-4 w-px bg-slate-300" aria-hidden="true" />
            {menuAtas(MENU_RUMAH)}
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden 2xl:block">
              <StatusAlat sys={sys} />
            </span>
            <span className="2xl:hidden">
              <StatusAlat sys={sys} ringkas />
            </span>
            <button onClick={() => setHp(true)} className="flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 font-bold lg:hidden" aria-label="Buka menu">
              <Menu className="h-5 w-5" /> Menu
            </button>
          </div>
        </div>
      </nav>

      {hp && <MenuHP sys={sys} page={page} pergi={pergi} tutup={() => setHp(false)} />}
    </div>
  );
}
