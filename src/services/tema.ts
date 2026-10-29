/**
 * tema.ts — mode terang / gelap (SPEC 7.15). Kelas `gelap` di <html>; warna netral dipetakan ulang di index.css.
 * Pilihan disimpan per browser; tanpa pilihan tersimpan, mengikuti pengaturan sistem (prefers-color-scheme).
 * index.html memasang kelas (dan favicon) lebih awal supaya halaman tidak sempat berkedip terang.
 */
import { useSyncExternalStore } from "react";

export type Tema = "terang" | "gelap";
const KUNCI = "lsh-tema";

function awal(): Tema {
  try {
    const s = localStorage.getItem(KUNCI);
    if (s === "terang" || s === "gelap") return s;
  } catch {
    /* mode privat */
  }
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "gelap" : "terang";
}

let tema: Tema = awal();
const pendengar = new Set<() => void>();
function pasang() {
  document.documentElement.classList.toggle("gelap", tema === "gelap");
  // Favicon ikut tema (public/favicon-terang.svg & favicon-gelap.svg, logo A-02)
  const ikon = document.getElementById("favicon") as HTMLLinkElement | null;
  if (ikon) ikon.href = tema === "gelap" ? "/favicon-gelap.svg" : "/favicon-terang.svg";
}
pasang();

export function setTema(t: Tema) {
  tema = t;
  try {
    localStorage.setItem(KUNCI, t);
  } catch {
    /* mode privat: pilihan tidak diingat */
  }
  pasang();
  pendengar.forEach((l) => l());
}
export const gantiTema = () => setTema(tema === "gelap" ? "terang" : "gelap");
export function useTema() {
  return useSyncExternalStore(
    (l) => {
      pendengar.add(l);
      return () => pendengar.delete(l);
    },
    () => tema,
  );
}
