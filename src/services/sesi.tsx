import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { get, ref } from "firebase/database";
import { auth, db, firebaseSiap } from "../lib/firebase";

export type Peran = "admin" | "anggota" | "tamu";
export const LABEL_PERAN: Record<Peran, string> = { admin: "Admin", anggota: "Anggota", tamu: "Tamu" };

export type Sesi =
  | { status: "memuat" }
  | { status: "belum-konfigurasi" }
  | { status: "keluar" }
  | { status: "ditolak"; email: string; pesan: string }
  | { status: "masuk"; uid: string; email: string; rumahId: string; nama: string; peran: Peran };

export const SesiContext = createContext<Sesi>({ status: "memuat" });

/** Sesi login + data anggota rumah (nama, peran) dari Realtime Database. */
export const useRumah = () => useContext(SesiContext);

/** Hak akses: tamu hanya melihat, pengaturan & prioritas hanya admin. */
export function useAkses() {
  const s = useRumah();
  const peran = s.status === "masuk" ? s.peran : null;
  return { peran, bisaKontrol: peran === "admin" || peran === "anggota", bisaAtur: peran === "admin" };
}

export default function SesiProvider({ children }: { children: ReactNode }) {
  const [sesi, setSesi] = useState<Sesi>(firebaseSiap ? { status: "memuat" } : { status: "belum-konfigurasi" });

  useEffect(() => {
    if (!auth || !db) return;
    const database = db;
    let giliran = 0; // abaikan hasil lama kalau user berganti di tengah jalan
    return onAuthStateChanged(auth, async (user) => {
      const ini = ++giliran;
      if (!user) return setSesi({ status: "keluar" });
      setSesi({ status: "memuat" });
      const email = user.email ?? "";
      const tolak = (pesan: string) => ini === giliran && setSesi({ status: "ditolak", email, pesan });
      try {
        // Jalur & aturan akses: SPEC.md bagian 5.2 dan firebase/database.rules.json
        const rumahId: string | null = (await get(ref(database, `pengguna/${user.uid}/rumah`))).val();
        const anggota: { nama?: string; peran?: string } | null = rumahId
          ? (await get(ref(database, `rumah/${rumahId}/anggota/${user.uid}`))).val()
          : null;
        if (ini !== giliran) return;
        if (!rumahId || !anggota) return tolak("Akun ini belum ditambahkan ke rumah mana pun. Minta admin menambahkannya.");
        if (anggota.peran === "perangkat") return tolak("Akun perangkat (ESP32) tidak bisa dipakai untuk membuka dashboard.");
        if (anggota.peran !== "admin" && anggota.peran !== "anggota" && anggota.peran !== "tamu")
          return tolak(`Peran akun "${anggota.peran ?? "-"}" tidak dikenal. Minta admin memeriksanya.`);
        setSesi({ status: "masuk", uid: user.uid, email, rumahId, nama: anggota.nama || email, peran: anggota.peran });
      } catch (e) {
        const ditolakRules = e instanceof Error && /permission/i.test(e.message);
        tolak(
          ditolakRules
            ? "Akun ini belum ditambahkan ke rumah mana pun. Minta admin menambahkannya."
            : "Gagal membaca data akun. Periksa koneksi internet lalu muat ulang halaman.",
        );
      }
    });
  }, []);

  return <SesiContext.Provider value={sesi}>{children}</SesiContext.Provider>;
}

function pesanGalat(e: unknown) {
  const kode = (e as { code?: string })?.code ?? "";
  switch (kode) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau password salah.";
    case "auth/invalid-email":
      return "Format email tidak valid.";
    case "auth/missing-password":
      return "Password belum diisi.";
    case "auth/missing-email":
      return "Email belum diisi.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
    case "auth/network-request-failed":
      return "Tidak ada koneksi internet.";
    case "auth/user-disabled":
      return "Akun ini dinonaktifkan. Hubungi admin.";
    default:
      return `Terjadi kesalahan${kode ? ` (${kode})` : ""}. Coba lagi.`;
  }
}

/** Mengembalikan pesan galat dalam Bahasa Indonesia, atau null kalau berhasil. */
export async function masuk(email: string, password: string): Promise<string | null> {
  if (!auth) return "Konfigurasi Firebase belum diisi.";
  try {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    return null;
  } catch (e) {
    return pesanGalat(e);
  }
}

export async function lupaPassword(email: string): Promise<string | null> {
  if (!auth) return "Konfigurasi Firebase belum diisi.";
  if (!email.trim()) return "Isi email dulu, lalu klik Lupa password.";
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return null;
  } catch (e) {
    return pesanGalat(e);
  }
}

export function keluar() {
  if (auth) void signOut(auth);
}
