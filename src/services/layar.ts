/**
 * layar.ts — "Layar tetap menyala" untuk laptop expo (SPEC.md bagian 7.6).
 * Memakai Screen Wake Lock API: selama pilihan aktif dan tab dashboard terlihat, layar tidak meredup
 * atau terkunci. Pilihan disimpan per browser (seperti Mode DEMO), jadi HP juri tidak ikut terpengaruh.
 */
import { useEffect, useSyncExternalStore } from "react";

const KUNCI = "lsh-layar-menyala";
const pendengar = new Set<() => void>();

function baca() {
  try {
    return localStorage.getItem(KUNCI) === "1";
  } catch {
    return false;
  }
}
let aktif = baca();

/** false di browser lama / bukan HTTPS (localhost dan Vercel sudah HTTPS atau dianggap aman). */
export const layarDidukung = typeof navigator !== "undefined" && "wakeLock" in navigator;

export function setLayarMenyala(v: boolean) {
  aktif = v;
  try {
    localStorage.setItem(KUNCI, v ? "1" : "0");
  } catch {
    /* mode privat: pilihan tidak diingat */
  }
  pendengar.forEach((l) => l());
}

const langganan = (l: () => void) => {
  pendengar.add(l);
  return () => pendengar.delete(l);
};

export function useLayarMenyala(): boolean {
  return useSyncExternalStore(langganan, () => aktif);
}

/** Apa yang sebenarnya terjadi, supaya terlihat di Pengaturan kalau browser menolak. */
export type StatusLayar = "mati" | "aktif" | "ditolak" | "menunggu";
let status: StatusLayar = "mati";
function setStatus(s: StatusLayar) {
  if (s === status) return;
  status = s;
  pendengar.forEach((l) => l());
}
export function useStatusLayar(): StatusLayar {
  return useSyncExternalStore(langganan, () => status);
}

/**
 * Dipasang sekali di Dashboard. Browser melepas kunci setiap kali tab disembunyikan / laptop dikunci,
 * jadi kunci diminta ulang saat tab terlihat lagi.
 */
export function useJagaLayar() {
  const nyala = useLayarMenyala();
  useEffect(() => {
    if (!nyala || !layarDidukung) return;
    let kunci: WakeLockSentinel | null = null;
    let selesai = false;
    const minta = async () => {
      if (selesai || kunci) return;
      if (document.visibilityState !== "visible") return setStatus("menunggu");
      try {
        const k = await navigator.wakeLock.request("screen");
        if (selesai) return void k.release();
        kunci = k;
        setStatus("aktif");
        k.addEventListener("release", () => {
          kunci = null;
          if (!selesai) setStatus("menunggu"); // tab disembunyikan; diminta ulang saat terlihat
        });
      } catch (e) {
        setStatus("ditolak");
        console.warn("Layar tetap menyala ditolak browser:", e);
      }
    };
    void minta();
    document.addEventListener("visibilitychange", minta);
    return () => {
      selesai = true;
      document.removeEventListener("visibilitychange", minta);
      void kunci?.release();
      setStatus("mati");
    };
  }, [nyala]);
}
