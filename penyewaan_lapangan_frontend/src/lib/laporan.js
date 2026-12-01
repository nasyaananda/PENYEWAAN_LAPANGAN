export const BERBAYAR = ['dikonfirmasi', 'selesai'];

// Rekap pendapatan per lapangan. Hanya booking yang sudah dibayar (dikonfirmasi/selesai) yang dihitung.
export function rekapPerLapangan(bookings, lapangan, dari, sampai, lapId = '') {
  const baris = lapangan
    .filter((l) => !lapId || l.id === Number(lapId))
    .map((l) => {
      const bk = bookings.filter((b) => b.lapangan_id === l.id && BERBAYAR.includes(b.status) && b.tanggal >= dari && b.tanggal <= sampai);
      return { id: l.id, nama: l.nama, jumlah: bk.length, pendapatan: bk.reduce((s, b) => s + Number(b.total_biaya), 0) };
    });
  const total = baris.reduce((s, r) => s + r.pendapatan, 0);
  return {
    baris: baris.map((r) => ({ ...r, persen: total ? (r.pendapatan / total) * 100 : 0 })),
    total, jumlah: baris.reduce((s, r) => s + r.jumlah, 0),
  };
}

// CSV dengan BOM agar langsung terbuka rapi di Excel. (Versi .xlsx asli dibuat di backend.)
export function unduhCsv(namaFile, baris) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const isi = '\ufeff' + baris.map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = namaFile; a.click();
  URL.revokeObjectURL(url);
}

export const AKSI = {
  login: 'Login', booking: 'Booking', bayar: 'Konfirmasi bayar', batal: 'Pembatalan',
  selesai: 'Tandai selesai', ekspor: 'Ekspor', ubah_data: 'Ubah data',
};
export const ROLE = { admin: 'Admin', petugas: 'Petugas', penyewa: 'Penyewa' };
