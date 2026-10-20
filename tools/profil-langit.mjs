// Pembungkus Node untuk ESP32 palsu: membaca CSV profil langit dari data/ lalu memakai inti yang sama dengan
// dashboard (tools/profil-langit-inti.mjs). Lihat SPEC.md 7.7.
import { readFileSync } from "node:fs";
import { buatProfilLangit } from "./profil-langit-inti.mjs";

export { bagianSim, buatKeadaanCstc, dayaPanel, elevasiMatahari, langkahCstcV2, simulasikanDeret, simulasikanHari, tanggalData } from "./profil-langit-inti.mjs";

const DATA = new URL("../data/", import.meta.url);

export function muatProfilLangit() {
  const baca = (nama) => readFileSync(new URL(nama, DATA), "utf8");
  return buatProfilLangit(baca("profil-langit-bulanan.csv"), baca("indeks-langit-15menit.csv"));
}
