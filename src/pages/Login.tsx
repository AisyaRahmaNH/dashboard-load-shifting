import { useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, LogIn, LogOut, Sun } from "lucide-react";
import { keluar, lupaPassword, masuk, type Sesi } from "../services/sesi";
import { btnGhost, btnPrimary, cx } from "../components/ui";

const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 font-semibold outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/15";

function Layar({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-ink to-navy p-4">
      <div className="pop w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
            <Sun className="h-7 w-7 text-warn" strokeWidth={1.9} />
          </div>
          <div className="leading-tight">
            <p className="text-xl font-extrabold tracking-tight">LSH-A02</p>
            <p className="text-sm text-white/60">Load Shifting Otomatis</p>
          </div>
        </div>
        <div className="rounded-2xl bg-white p-7 shadow-2xl">{children}</div>
      </div>
    </div>
  );
}

function Kotak({ jenis, children }: { jenis: "galat" | "info"; children: ReactNode }) {
  const I = jenis === "galat" ? AlertCircle : CheckCircle2;
  return (
    <p
      role={jenis === "galat" ? "alert" : "status"}
      className={cx(
        "flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold",
        jenis === "galat" ? "bg-danger/10 text-[#b91c1c]" : "bg-ok/10 text-[#15803d]",
      )}
    >
      <I className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function FormMasuk() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lihat, setLihat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    setSibuk(true);
    setGalat(null);
    setInfo(null);
    const g = await masuk(email, password);
    // Kalau berhasil, SesiProvider otomatis pindah ke dashboard.
    if (g) {
      setGalat(g);
      setSibuk(false);
    }
  };

  const reset = async () => {
    setGalat(null);
    setInfo(null);
    const g = await lupaPassword(email);
    if (g) setGalat(g);
    else setInfo(`Kalau ${email.trim()} terdaftar, tautan untuk membuat password baru sudah dikirim. Cek juga folder Spam.`);
  };

  return (
    <form onSubmit={kirim} className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Masuk</h1>
        <p className="mt-0.5 text-slate-500">Smart Home &amp; Aquarium · Monitoring &amp; Control System</p>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Email</span>
        <input className={input} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Password</span>
        <span className="relative">
          <input
            className={cx(input, "pr-12")}
            type={lihat ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setLihat((x) => !x)}
            aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 hover:text-ink"
          >
            {lihat ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </span>
      </label>
      {galat && <Kotak jenis="galat">{galat}</Kotak>}
      {info && <Kotak jenis="info">{info}</Kotak>}
      <button type="submit" className={cx(btnPrimary, "py-3")} disabled={sibuk}>
        {sibuk ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />} {sibuk ? "Memeriksa…" : "Masuk"}
      </button>
      <button type="button" onClick={reset} className="self-center text-sm font-semibold text-brand hover:underline">
        Lupa password?
      </button>
      <p className="border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
        Akun dibuat oleh admin rumah. Tidak ada pendaftaran mandiri.
      </p>
    </form>
  );
}

/** Semua layar sebelum dashboard: memuat, belum dikonfigurasi, ditolak, dan form masuk. */
export default function Login({ sesi }: { sesi: Exclude<Sesi, { status: "masuk" }> }) {
  if (sesi.status === "memuat")
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gradient-to-b from-ink to-navy text-white">
        <Loader2 className="h-9 w-9 animate-spin text-white/70" />
        <p className="font-semibold text-white/80">Memeriksa akun…</p>
      </div>
    );

  if (sesi.status === "belum-konfigurasi")
    return (
      <Layar>
        <h1 className="text-xl font-extrabold">Konfigurasi Firebase belum ada</h1>
        <p className="mt-2 text-slate-600">
          Buat file <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm">.env.local</code> di folder paling atas proyek berisi
          variabel <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm">VITE_FB_*</code> (lihat SPEC.md bagian 6.5), lalu
          jalankan ulang <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm">npm run dev</code>.
        </p>
      </Layar>
    );

  if (sesi.status === "ditolak")
    return (
      <Layar>
        <h1 className="text-xl font-extrabold">Tidak bisa membuka dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">{sesi.email}</p>
        <div className="mt-4">
          <Kotak jenis="galat">{sesi.pesan}</Kotak>
        </div>
        <button className={cx(btnGhost, "mt-5 w-full")} onClick={keluar}>
          <LogOut className="h-4 w-4" /> Keluar dan ganti akun
        </button>
      </Layar>
    );

  return (
    <Layar>
      <FormMasuk />
    </Layar>
  );
}
