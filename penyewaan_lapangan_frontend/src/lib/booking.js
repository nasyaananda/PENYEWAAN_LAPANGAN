// Logika inti booking. Versi frontend ini mencerminkan aturan yang nanti
// WAJIB diulang di backend Express (jangan percaya hasil hitung dari browser).
import { parseISO, todayISO, tanggalPendek } from './format';

export const STATUS = {
  menunggu_pembayaran: { label: 'Menunggu pembayaran', tone: 'amber' },
  dikonfirmasi: { label: 'Dikonfirmasi', tone: 'green' },
  selesai: { label: 'Selesai', tone: 'green' },
  dibatalkan: { label: 'Dibatalkan', tone: 'red' },
};

export const hourOf = (t) => parseInt(String(t).slice(0, 2), 10);
export const hourStr = (h) => `${String(h).padStart(2, '0')}:00:00`;
export const jamLabel = (h) => `${String(h).padStart(2, '0')}.00`;

export const isWeekend = (iso) => {
  const g = parseISO(iso).getDay();
  return g === 0 || g === 6;
};
export const tipeHari = (iso) => (isWeekend(iso) ? 'weekend' : 'weekday');

// ---- Tarif ---------------------------------------------------------------
// Jam >= jam_mulai_lampu memakai tarif malam (pakai_lampu = 1).
export function tarifUntukJam(tarifList, lapangan, tanggal, h) {
  const lampu = h >= hourOf(lapangan.jam_mulai_lampu) ? 1 : 0;
  const tipe = tipeHari(tanggal);
  const t = tarifList.find(
    (x) => x.lapangan_id === lapangan.id && x.tipe_hari === tipe && Number(x.pakai_lampu) === lampu
  );
  return t && Number(t.harga_per_jam) > 0 ? t : null;
}

// Total biaya = jumlah tarif tiap jam yang dipakai (sehingga booking yang
// melewati jam lampu otomatis dihitung dengan dua tarif berbeda).
export function hitungBiaya(tarifList, lapangan, tanggal, mulaiH, selesaiH) {
  const rincian = [];
  if (lapangan && mulaiH != null && selesaiH != null) {
    for (let h = mulaiH; h < selesaiH; h++) {
      const t = tarifUntukJam(tarifList, lapangan, tanggal, h);
      rincian.push({
        jam: h,
        lampu: h >= hourOf(lapangan.jam_mulai_lampu),
        harga: t ? Number(t.harga_per_jam) : 0,
        adaTarif: !!t,
      });
    }
  }
  const harga = rincian.map((r) => r.harga);
  const lampuCount = rincian.filter((r) => r.lampu).length;
  return {
    durasi: rincian.length,
    total: harga.reduce((s, x) => s + x, 0),
    rincian,
    tipe: tanggal ? tipeHari(tanggal) : 'weekday',
    semuaAdaTarif: rincian.length > 0 && rincian.every((r) => r.adaTarif),
    hargaMin: harga.length ? Math.min(...harga) : 0,
    hargaMax: harga.length ? Math.max(...harga) : 0,
    lampu: lampuCount === 0 ? 'tidak' : lampuCount === rincian.length ? 'semua' : 'sebagian',
  };
}

export function labelTarif(hasil) {
  const hari = hasil.tipe === 'weekend' ? 'weekend' : 'weekday';
  const waktu = hasil.lampu === 'semua' ? 'malam' : hasil.lampu === 'tidak' ? 'siang' : 'siang & malam';
  return `Tarif ${hari} · ${waktu}`;
}

// ---- Jadwal bentrok ------------------------------------------------------
// Dua rentang [a1, a2) dan [b1, b2) bentrok jika a1 < b2 DAN a2 > b1.
// Booking yang dibatalkan tidak memblokir slot.
export function cariBentrok(bookings, { lapangan_id, tanggal, mulaiH, selesaiH, kecuali = null }) {
  return (
    bookings.find(
      (b) =>
        b.lapangan_id === lapangan_id &&
        b.tanggal === tanggal &&
        b.status !== 'dibatalkan' &&
        b.id !== kecuali &&
        mulaiH < hourOf(b.jam_selesai) &&
        selesaiH > hourOf(b.jam_mulai)
    ) || null
  );
}

// ---- Validasi ------------------------------------------------------------
export function validasiBooking({ lapangan, tanggal, mulaiH, selesaiH, now = new Date() }) {
  if (!lapangan) return 'Pilih lapangan terlebih dahulu.';
  if (lapangan.status !== 'aktif') return 'Lapangan sedang dalam perawatan dan belum bisa dipesan.';
  if (!tanggal) return 'Pilih tanggal bermain.';
  if (tanggal < todayISO()) return 'Tanggal bermain tidak boleh sudah lewat.';
  if (mulaiH == null || selesaiH == null) return 'Pilih jam mulai dan jam selesai.';
  if (selesaiH <= mulaiH) return 'Jam selesai harus lebih besar dari jam mulai.';
  const buka = hourOf(lapangan.jam_buka);
  const tutup = hourOf(lapangan.jam_tutup);
  if (mulaiH < buka || selesaiH > tutup)
    return `Jam bermain harus di dalam jam operasional ${jamLabel(buka)}–${jamLabel(tutup)} WIB.`;
  if (tanggal === todayISO() && mulaiH < now.getHours()) return 'Jam mulai sudah lewat. Pilih jam berikutnya.';
  return null;
}

// ---- Slot per jam --------------------------------------------------------
export function buatSlot(lapangan, tanggal, bookings, now = new Date()) {
  if (!lapangan) return [];
  const slots = [];
  for (let h = hourOf(lapangan.jam_buka); h < hourOf(lapangan.jam_tutup); h++) {
    let status = 'free';
    if (cariBentrok(bookings, { lapangan_id: lapangan.id, tanggal, mulaiH: h, selesaiH: h + 1 })) status = 'busy';
    else if (tanggal < todayISO() || (tanggal === todayISO() && h < now.getHours())) status = 'past';
    slots.push({ jam: h, status });
  }
  return slots;
}

// Memilih slot berurutan: klik slot di ujung untuk memperpanjang / memperpendek.
export function toggleSelection(sel, h) {
  if (!sel) return { mulai: h, selesai: h + 1 };
  if (h === sel.selesai) return { ...sel, selesai: h + 1 };
  if (h === sel.mulai - 1) return { mulai: h, selesai: sel.selesai };
  if (h >= sel.mulai && h < sel.selesai) {
    if (sel.selesai - sel.mulai === 1) return null;
    if (h === sel.mulai) return { mulai: h + 1, selesai: sel.selesai };
    if (h === sel.selesai - 1) return { mulai: sel.mulai, selesai: h };
    return { mulai: h, selesai: h + 1 };
  }
  return { mulai: h, selesai: h + 1 };
}

// ---- Lain-lain -----------------------------------------------------------
export function kodeBooking(tanggal, seq) {
  const [y, m, d] = tanggal.split('-');
  return `LPG-${y.slice(2)}${m}${d}-${String(seq).padStart(3, '0')}`;
}

export function batasBayar(b) {
  const h = Math.max(hourOf(b.jam_mulai) - 1, 0);
  return `${tanggalPendek(b.tanggal)}, ${jamLabel(h)} WIB`;
}

export function bisaDitandaiSelesai(b, now = new Date()) {
  if (b.status !== 'dikonfirmasi') return false;
  const selesai = parseISO(b.tanggal);
  selesai.setHours(hourOf(b.jam_selesai), 0, 0, 0);
  return selesai <= now;
}

export const homeOf = (role) => (role === 'admin' ? '/admin' : role === 'petugas' ? '/petugas' : '/');
