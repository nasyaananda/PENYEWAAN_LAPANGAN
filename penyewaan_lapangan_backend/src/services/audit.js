// Mencatat siapa melakukan apa dan kapan. Dipanggil di dalam transaksi yang sama
// dengan aksinya, sehingga log tidak pernah "ketinggalan" jika aksinya gagal.
export async function catatAudit(db, { user_id, aksi, booking_id = null, keterangan = '' }) {
  await db.query(
    'INSERT INTO audit_log (user_id, aksi, booking_id, keterangan) VALUES (?, ?, ?, ?)',
    [user_id, aksi, booking_id, String(keterangan).slice(0, 255)]);
}
