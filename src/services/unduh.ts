/** Unduh teks sebagai file (CSV dari dashboard). */
export function unduhTeks(nama: string, isi: string, tipe = "text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([isi], { type: tipe }));
  a.download = nama;
  a.click();
  URL.revokeObjectURL(a.href);
}
