import { ShieldAlert } from "lucide-react";

export function ProtectionBanner({ v, protV }: { v: number; protV: number }) {
  return (
    <div role="alert" className="pop flex items-center gap-4 rounded-2xl bg-danger px-5 py-4 text-white shadow-lg shadow-danger/30">
      <ShieldAlert className="h-9 w-9 shrink-0 animate-pulse" strokeWidth={1.9} />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-extrabold">Proteksi aki aktif – semua kanal dimatikan. Perintah manual sementara ditimpa.</p>
        <p className="text-sm text-white/85">
          Tegangan aki {v.toFixed(2).replace(".", ",")} V ≤ ambang proteksi {protV.toFixed(1).replace(".", ",")} V. Kanal pulih otomatis setelah aki terisi.
        </p>
      </div>
    </div>
  );
}
