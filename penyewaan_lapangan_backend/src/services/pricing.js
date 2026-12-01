// ============================================================================
//  KODE KUNCI (poin 7c soal): perhitungan total biaya, validasi, dan jadwal bentrok.
//  Fungsi murni (tanpa akses database) supaya mudah diuji. Backend menghitung
//  ulang semuanya — hasil hitung dari browser TIDAK dipercaya.
// ============================================================================
import { hourOf, isWeekend, jamLabel, tambahHari } from '../utils/waktu.js';

const MAKS_HARI_KE_DEPAN = 180;

// Jam >= jam_mulai_lampu memakai tarif malam (pakai_lampu = 1); selain itu tarif siang.
export function tarifUntukJam(tarifRows, lapangan, tanggal, jam) {
  const lampu = jam >= hourOf(lapangan.jam_mulai_lampu) ? 1 : 0;
  const tipe = isWeekend(tanggal) ? 'weekend' : 'weekday';
  const t = tarifRows.find((x) => x.tipe_hari === tipe && Number(x.pakai_lampu) === lampu);
  return t && Number(t.harga_per_jam) > 0 ? Number(t.harga_per_jam) : null;
}

// Total = jumlah tarif tiap jam yang dipakai. Booking yang melewati jam lampu
// otomatis dihitung dengan dua tarif berbeda (siang lalu malam).
export function hitungBiaya(tarifRows, lapangan, tanggal, mulaiH, selesaiH) {
  const rincian = [];
  for (let h = mulaiH; h < selesaiH; h++) {
    const harga = tarifUntukJam(tarifRows, lapangan, tanggal, h);
    rincian.push({ jam: h, harga: harga ?? 0, adaTarif: harga !== null });
  }
  return {
    durasi: rincian.length,
    total: rincian.reduce((s, r) => s + r.harga, 0),
    rincian,
    semuaAdaTarif: rincian.length > 0 && rincian.every((r) => r.adaTarif),
  };
}

// Dua rentang [a1,a2) dan [b1,b2) bentrok jika a1 < b2 DAN a2 > b1.
// Rentang yang hanya "menempel" (09-11 lalu 11-12) TIDAK bentrok.
export const rentangBentrok = (a1, a2, b1, b2) => a1 < b2 && a2 > b1;

export function cariBentrok(bookingRows, mulaiH, selesaiH) {
  return bookingRows.find((b) =>
    b.status !== 'dibatalkan' && rentangBentrok(mulaiH, selesaiH, hourOf(b.jam_mulai), hourOf(b.jam_selesai))) || null;
}

// Mengembalikan pesan error (string) atau null jika valid. `now` = hasil sekarangWIB().
export function validasiBooking({ lapangan, tanggal, mulaiH, selesaiH, now }) {
  if (!lapangan) return 'Lapangan tidak ditemukan.';
  if (lapangan.status !== 'aktif') return 'Lapangan sedang dalam perawatan dan belum bisa dipesan.';
  if (tanggal < now.tanggal) return 'Tanggal bermain tidak boleh sudah lewat.';
  if (tanggal > tambahHari(now.tanggal, MAKS_HARI_KE_DEPAN)) return `Booking maksimal ${MAKS_HARI_KE_DEPAN} hari ke depan.`;
  if (selesaiH <= mulaiH) return 'Jam selesai harus lebih besar dari jam mulai.';
  const buka = hourOf(lapangan.jam_buka);
  const tutup = hourOf(lapangan.jam_tutup);
  if (mulaiH < buka || selesaiH > tutup)
    return `Jam bermain harus di dalam jam operasional ${jamLabel(buka)}–${jamLabel(tutup)} WIB.`;
  if (tanggal === now.tanggal && mulaiH < now.jam) return 'Jam mulai sudah lewat. Pilih jam berikutnya.';
  return null;
}

// Slot per jam untuk halaman jadwal: free | busy | past
export function buatSlot(lapangan, tanggal, bookingRows, now) {
  const slots = [];
  for (let h = hourOf(lapangan.jam_buka); h < hourOf(lapangan.jam_tutup); h++) {
    let status = 'free';
    if (cariBentrok(bookingRows, h, h + 1)) status = 'busy';
    else if (tanggal < now.tanggal || (tanggal === now.tanggal && h < now.jam)) status = 'past';
    slots.push({ jam: h, status });
  }
  return slots;
}

export function kodeBooking(tanggal, id) {
  const [y, m, d] = tanggal.split('-');
  return `LPG-${y.slice(2)}${m}${d}-${String(id).padStart(3, '0')}`;
}

// Tandai selesai hanya setelah waktu bermain berakhir.
export function sudahBerakhir(booking, now) {
  return booking.tanggal < now.tanggal || (booking.tanggal === now.tanggal && hourOf(booking.jam_selesai) <= now.jam);
}
