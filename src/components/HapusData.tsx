/**
 * Kartu "Hapus data" di Riwayat Data, hanya admin (SPEC 7.45). Alur: pilih tanggal + seluruh hari / rentang jam + jenis
 * data → Periksa (hitung yang akan terhapus) → Hapus… → jendela konfirmasi "Ya, hapus" / "Tidak".
 */
import { useState } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { fmtInt } from "../services/dataService";
import { jalankanHapus, periksaHapus, type HasilPeriksa, type RencanaHapus } from "../services/hapusData";
import { sekarang } from "../services/jam";
import { useRumah } from "../services/sesi";
import { tanggalWIB } from "../services/sumberAsli";
import { Card, CardTitle, Modal, btnGhost, cx } from "./ui";

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglPanjang = (t: string) => `${Number(t.slice(8, 10))} ${NAMA_BULAN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}`;
const btnBahaya = "inline-flex items-center justify-center gap-2 rounded-md bg-danger px-4 py-2.5 font-bold text-white transition hover:opacity-90 disabled:opacity-50";

export function HapusData({ tanggalAwal }: { tanggalAwal: string }) {
  const sesi = useRumah();
  const rumahId = sesi.status === "masuk" ? sesi.rumahId : null;
  const [r, setR] = useState<RencanaHapus>({ tanggal: tanggalAwal, jam: null, telemetri: true, kejadian: true, lokal: true });
  const [periksa, setPeriksa] = useState<HasilPeriksa | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  const ubah = (p: Partial<RencanaHapus>) => {
    setR((x) => ({ ...x, ...p }));
    setPeriksa(null);
    setPesan(null);
  };
  const jamSalah = !!r.jam && r.jam.dari >= r.jam.sampai;
  const tidakAdaJenis = !r.telemetri && !r.kejadian && !r.lokal;
  const teksRentang = `${tglPanjang(r.tanggal)}${r.jam ? `, pukul ${r.jam.dari}–${r.jam.sampai} WIB` : " (seluruh hari)"}`;
  const total = periksa ? periksa.kunciTelemetri.length + periksa.kunciKejadian.length + periksa.nLokal : 0;

  const cek = async () => {
    if (!rumahId) return;
    setSibuk(true);
    setPesan(null);
    try {
      setPeriksa(await periksaHapus(rumahId, r));
    } catch (e) {
      setPesan({ ok: false, teks: `Gagal membaca data: ${(e as Error).message}` });
    } finally {
      setSibuk(false);
    }
  };
  const hapus = async () => {
    if (!rumahId || !periksa) return;
    setSibuk(true);
    try {
      const h = await jalankanHapus(rumahId, r, periksa);
      setPesan({ ok: true, teks: `Terhapus: ${fmtInt(h.telemetri)} menit riwayat Firebase, ${fmtInt(h.kejadian)} kejadian, ${fmtInt(h.lokal)} menit salinan browser (${teksRentang}).` });
      setPeriksa(null);
    } catch (e) {
      const m = (e as Error).message;
      setPesan({
        ok: false,
        teks: /permission/i.test(m)
          ? "Firebase menolak (PERMISSION_DENIED). Pastikan akun ini admin dan Rules terbaru (firebase/database.rules.json) sudah di-Publish di Firebase console."
          : `Gagal menghapus: ${m}`,
      });
    } finally {
      setSibuk(false);
      setKonfirmasi(false);
    }
  };

  const kotakCentang = (k: "telemetri" | "kejadian" | "lokal", label: string, ket: string) => (
    <label className="flex items-start gap-2">
      <input type="checkbox" checked={r[k]} onChange={(e) => ubah({ [k]: e.target.checked })} className="mt-1 h-4 w-4 accent-[#c81e1e]" />
      <span>
        <b>{label}</b>
        <span className="block text-xs text-slate-500">{ket}</span>
      </span>
    </label>
  );

  return (
    <Card>
      <CardTitle right={<span className="text-xs font-semibold text-slate-500">Hanya admin</span>}>Hapus Data</CardTitle>
      <p className="-mt-2 mb-4 text-sm text-slate-500">
        Untuk membersihkan hari uji coba yang tidak terpakai. Data yang dihapus <b>tidak bisa dikembalikan</b>; unduh CSV dulu bila masih perlu.
      </p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-3">
          <label className="block">
            <span className="text-sm font-bold text-slate-600">Tanggal</span>
            <input
              type="date"
              value={r.tanggal}
              max={tanggalWIB(sekarang())}
              onChange={(e) => e.target.value && ubah({ tanggal: e.target.value })}
              className="mt-1 block rounded-md border border-slate-300 bg-white px-2.5 py-2 font-semibold"
            />
          </label>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-bold text-slate-600">Bagian</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="bagian-hapus" checked={!r.jam} onChange={() => ubah({ jam: null })} className="accent-[#c81e1e]" /> Seluruh hari
            </label>
            <label className="flex flex-wrap items-center gap-2">
              <input type="radio" name="bagian-hapus" checked={!!r.jam} onChange={() => ubah({ jam: r.jam ?? { dari: "00:00", sampai: "12:00" } })} className="accent-[#c81e1e]" />
              Rentang jam
              {r.jam && (
                <span className="flex items-center gap-1.5">
                  <input type="time" value={r.jam.dari} onChange={(e) => ubah({ jam: { ...r.jam!, dari: e.target.value } })} className="rounded-md border border-slate-300 bg-white px-2 py-1" aria-label="Dari jam" />
                  –
                  <input type="time" value={r.jam.sampai} onChange={(e) => ubah({ jam: { ...r.jam!, sampai: e.target.value } })} className="rounded-md border border-slate-300 bg-white px-2 py-1" aria-label="Sampai jam" />
                </span>
              )}
            </label>
            {jamSalah && <p className="text-sm font-semibold text-danger">Jam "dari" harus lebih awal dari "sampai".</p>}
          </fieldset>
        </div>
        <div className="space-y-2.5">
          <p className="text-sm font-bold text-slate-600">Data yang dihapus</p>
          {kotakCentang("telemetri", "Riwayat alat (Firebase)", "grafik V & I, timeline relai, energi teralihkan")}
          {kotakCentang("kejadian", "Log kejadian (Firebase)", "AUTO ON/OFF & perintah pengguna")}
          {kotakCentang("lokal", "Salinan di browser ini", "data langsung per menit yang disimpan perangkat ini")}
        </div>
        <div className="flex flex-col gap-3">
          <button className={btnGhost} disabled={sibuk || jamSalah || tidakAdaJenis || !rumahId} onClick={cek}>
            {sibuk && !periksa ? "Memeriksa…" : "Periksa dulu"}
          </button>
          {periksa && (
            <div className="rounded-md border border-slate-300 p-3 text-sm">
              <p className="font-bold">{teksRentang}</p>
              <ul className="mt-1 space-y-0.5 tabular-nums">
                {r.telemetri && <li>{fmtInt(periksa.kunciTelemetri.length)} menit riwayat Firebase</li>}
                {r.kejadian && <li>{fmtInt(periksa.kunciKejadian.length)} kejadian</li>}
                {r.lokal && <li>{fmtInt(periksa.nLokal)} menit salinan browser</li>}
              </ul>
              {!total && <p className="mt-1 text-slate-500">Tidak ada data untuk dihapus.</p>}
            </div>
          )}
          <button className={btnBahaya} disabled={!periksa || !total || sibuk} onClick={() => setKonfirmasi(true)}>
            <Trash2 className="h-4 w-4" /> Hapus…
          </button>
        </div>
      </div>
      {pesan && <p className={cx("mt-4 text-sm font-semibold", pesan.ok ? "text-ok" : "text-danger")}>{pesan.teks}</p>}

      <Modal
        open={konfirmasi}
        title="Hapus data ini?"
        actions={
          <>
            <button className={btnGhost} onClick={() => setKonfirmasi(false)} disabled={sibuk} autoFocus>
              Tidak
            </button>
            <button className={btnBahaya} onClick={hapus} disabled={sibuk}>
              <Trash2 className="h-4 w-4" /> {sibuk ? "Menghapus…" : "Ya, hapus"}
            </button>
          </>
        }
      >
        <p className="flex items-start gap-2">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <span>
            <b className="text-ink">{teksRentang}</b>
            {periksa && (
              <>
                : {r.telemetri && `${fmtInt(periksa.kunciTelemetri.length)} menit riwayat, `}
                {r.kejadian && `${fmtInt(periksa.kunciKejadian.length)} kejadian, `}
                {r.lokal && `${fmtInt(periksa.nLokal)} menit salinan browser`}.
              </>
            )}{" "}
            Data yang dihapus tidak bisa dikembalikan.
          </span>
        </p>
      </Modal>
    </Card>
  );
}
