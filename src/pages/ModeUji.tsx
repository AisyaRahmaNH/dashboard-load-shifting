/**
 * Mode Alat → Simulasi AUTO firmware (SPEC 7.88). Firmware ASLI memutuskan sendiri memakai MODE UJI: ambang tegangan
 * 12,5 V (tambah) / 12,2 V (lepas) menggantikan syarat aki PENUH, sehingga logika AUTO bisa didemokan hanya dengan aki
 * terisi, tanpa pasokan PLTS. Dashboard hanya menyalakan/mematikan mode uji (MQTT cmd/uji) dan menampilkan hasilnya.
 */
import { useEffect, useState } from "react";
import { Eye, FlaskConical, Info, Play, Square, TriangleAlert } from "lucide-react";
import { aturModeUji, fmt, teganganValid, type SystemState } from "../services/dataService";
import { useAkses } from "../services/sesi";
import { Card, CardTitle, PageHeading, btnPrimary, cx } from "../components/ui";
import { AmbangTegangan, KartuAturan, RelaiRingkas, type Zona } from "../components/ModeAlat";

/** Konstanta mode uji firmware (firmware/lsh_a02/lsh_a02.ino, 18 Nov 2026) */
export const UJI = { tambahV: 12.5, lepasV: 12.2, tungguS: 10, sampelLepasS: 6, jedaMenit: 10, proteksiSoc: 50, pulihSoc: 55, pulihDv: 0.5 };

export function ModeUji({ sys }: { sys: SystemState }) {
  const { bisaKontrol } = useAkses();
  const t = sys.telemetry;
  const aktif = sys.online && t.uji === true;
  const protV = sys.settings.protV;
  const [kirim, setKirim] = useState<{ on: boolean; ts: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tanpaJawab, setTanpaJawab] = useState(false);

  // Tunggu konfirmasi dari telemetri ESP32 (bendera uji); 15 s tanpa jawaban = firmware belum mendukung cmd/uji
  useEffect(() => {
    if (!kirim) return;
    if ((t.uji === true) === kirim.on) {
      setKirim(null);
      setTanpaJawab(false);
      return;
    }
    const id = setTimeout(() => setTanpaJawab(true), 15_000);
    return () => clearTimeout(id);
  }, [kirim, t.uji]);

  const ubah = async (on: boolean) => {
    setGalat(null);
    setTanpaJawab(false);
    const g = await aturModeUji(on);
    if (g) return setGalat(g);
    setKirim({ on, ts: Date.now() });
  };

  const ada = sys.online && sys.ready && teganganValid(t);
  const zona: Zona[] = [
    { dari: 10.8, sampai: protV, label: `≤ ${fmt(protV, 1)} V: proteksi, semua kanal OFF`, nada: "danger" },
    { dari: protV, sampai: UJI.lepasV, label: `< ${fmt(UJI.lepasV, 1)} V: lepas beban`, nada: "orange" },
    { dari: UJI.lepasV, sampai: UJI.tambahV, label: `${fmt(UJI.lepasV, 1)}–${fmt(UJI.tambahV, 1)} V: tahan`, nada: "ok" },
    { dari: UJI.tambahV, sampai: 14.5, label: `≥ ${fmt(UJI.tambahV, 1)} V: tambah beban`, nada: "warn" },
  ];
  const offline = !sys.online;
  const menunggu = kirim !== null && !tanpaJawab;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title="Simulasi AUTO Firmware (tanpa PLTS)"
        desc="Firmware ESP32 asli memutuskan sendiri memakai mode uji: ambang tegangan menggantikan syarat aki penuh, jadi cukup aki terisi tanpa panel surya. Sensor dan relai yang bekerja semuanya asli."
        right={
          aktif ? (
            <button className={cx(btnPrimary, "bg-danger hover:bg-[#c81e1e]")} onClick={() => ubah(false)} disabled={!bisaKontrol || offline || menunggu}>
              <Square className="h-4 w-4" /> {menunggu ? "Menunggu ESP32…" : "Matikan mode uji"}
            </button>
          ) : (
            <button className={btnPrimary} onClick={() => ubah(true)} disabled={!bisaKontrol || offline || menunggu}>
              <Play className="h-4 w-4" /> {menunggu ? "Menunggu ESP32…" : "Nyalakan mode uji"}
            </button>
          )
        }
      />
      {!bisaKontrol && (
        <p className="flex items-center gap-2 rounded-xl bg-warn/10 px-4 py-3 font-semibold text-[#92400e]">
          <Eye className="h-5 w-5 shrink-0" /> Mode lihat saja: akun tamu tidak bisa menyalakan mode uji.
        </p>
      )}
      {galat && <p className="rounded-xl bg-danger/10 px-4 py-3 font-semibold text-danger">{galat}</p>}
      {tanpaJawab && (
        <p className="flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 font-semibold text-danger">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
          ESP32 belum menanggapi setelah 15 detik. Kemungkinan firmware yang terpasang belum versi repo 18 Nov 2026 (topik cmd/uji). Pakai Serial Monitor:
          ketik <code>uji {kirim?.on ? "on" : "off"}</code>.
        </p>
      )}
      <p className={cx("flex items-start gap-2 rounded-xl px-4 py-3 font-semibold", aktif ? "bg-warn/15 text-[#92400e]" : "bg-slate-100 text-slate-600")}>
        {aktif ? <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" /> : <Info className="mt-0.5 h-5 w-5 shrink-0" />}
        {offline
          ? "Alat offline: mode uji hanya bisa dinyalakan saat ESP32 tersambung."
          : aktif
            ? "Mode uji AKTIF: kanal AUTO mengikuti ambang tegangan di bawah. Data riwayat selama mode uji ditandai dan bukan bukti surplus PLTS."
            : "Mode uji tidak aktif: firmware memakai logika normal (menu Aktual)."}
      </p>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7" offline={offline} offlineText="Alat terputus: tegangan tidak terbaca">
          <CardTitle right={<span className="text-sm text-slate-500">aturan mode uji</span>}>Tegangan aki sekarang</CardTitle>
          <AmbangTegangan v={t.v} ada={ada} zona={zona} min={11.4} max={13.4} />
          <p className="mt-4 text-sm text-slate-500">
            Arus aki <b className="text-ink">{ada ? `${fmt(t.i, 2)} A` : "—"}</b> · beban AC (PZEM-004T) <b className="text-ink">{t.ac_w !== undefined ? `${fmt(t.ac_w, 1)} W` : "—"}</b>.
            Firmware memakai tegangan terfilter (EMA), jadi keputusan bisa tertinggal ±10 detik dari jarum.
          </p>
        </Card>
        <Card className="xl:col-span-5">
          <CardTitle>Cara mendemokan</CardTitle>
          <ol className="list-decimal space-y-2 pl-5 text-slate-700">
            <li>Pastikan aki terisi (tegangan sekitar {fmt(UJI.tambahV + 0.1, 1)}–12,8 V) dan ketiga kanal di mode AUTO.</li>
            <li>Tekan <b>Nyalakan mode uji</b>. Tiap {UJI.tungguS} detik satu beban menyala: pompa → pemanas → LED.</li>
            <li>Beban menarik arus, tegangan aki turun. Begitu di bawah {fmt(UJI.lepasV, 1)} V selama {UJI.sampelLepasS} detik, beban prioritas terendah dilepas.</li>
            <li>Angka INA226 (arus aki) dan PZEM-004T (daya AC) di Beranda ikut berubah: bukti sensor asli bekerja.</li>
            <li>Tekan <b>Matikan mode uji</b>; semua kanal AUTO dimatikan dan firmware kembali ke logika normal.</li>
          </ol>
        </Card>
      </div>

      <KartuAturan
        judul="Aturan mode uji"
        keterangan="SoC & status PENUH tidak dipakai"
        baris={[
          { kondisi: `V ≥ ${fmt(UJI.tambahV, 1)} V bertahan ${UJI.tungguS} s`, aksi: `Nyalakan 1 kanal AUTO berikutnya sesuai prioritas, lalu tunggu ${UJI.tungguS} s lagi`, nada: "warn" },
          { kondisi: `${fmt(UJI.lepasV, 1)} V ≤ V < ${fmt(UJI.tambahV, 1)} V`, aksi: "Pertahankan kanal yang menyala", nada: "ok" },
          {
            kondisi: `V < ${fmt(UJI.lepasV, 1)} V bertahan ${UJI.sampelLepasS} s`,
            aksi: `Lepas kanal AUTO prioritas terendah; penambahan beban ditunda ${UJI.jedaMenit} menit`,
            nada: "orange",
          },
          {
            kondisi: `V ≤ ${fmt(protV, 1)} V atau SoC < ${UJI.proteksiSoc} % bertahan ${UJI.sampelLepasS} s`,
            aksi: `Proteksi tegangan rendah: semua kanal OFF termasuk MANUAL. Pulih bila V ≥ ${fmt(protV + UJI.pulihDv, 1)} V dan SoC ≥ ${UJI.pulihSoc} % selama 60 s`,
            nada: "danger",
          },
        ]}
        catatan={
          <>
            Mode uji hanya disimpan di RAM ESP32: hilang saat ESP32 restart. Selama mode uji, bendera <code>limit</code>/<code>kuras</code> di telemetri mengikuti
            ambang di atas, bukan kondisi aki sebenarnya. Bisa juga dinyalakan dari Serial Monitor dengan <code>uji on</code> / <code>uji off</code>.
          </>
        }
      />

      <RelaiRingkas sys={sys} />
    </div>
  );
}
