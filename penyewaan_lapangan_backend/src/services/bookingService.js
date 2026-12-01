import { dalamTransaksi, pool } from '../config/db.js';
import { HttpError } from '../middleware/error.js';
import { catatAudit } from './audit.js';
import { buatSlot, cariBentrok, hitungBiaya, kodeBooking, sudahBerakhir, validasiBooking } from './pricing.js';
import { hourStr, parseJam, sekarangWIB, tanggalValid } from '../utils/waktu.js';
import { Errors, likeAman, meta, paging, urutan, wajibId } from '../utils/validate.js';

const rupiah = (n) => 'Rp' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const SELECT_BOOKING = `
  SELECT b.id, b.kode, b.user_id, b.lapangan_id, b.tanggal, b.jam_mulai, b.jam_selesai, b.durasi_jam,
         b.total_biaya, b.status, b.created_at, b.dibuat_oleh, b.metode_bayar,
         u.nama AS penyewa_nama, u.username AS penyewa_username, u.no_hp AS penyewa_hp,
         l.nama AS lapangan_nama, l.jam_mulai_lampu,
         p.nama AS dibuat_oleh_nama, p.role AS dibuat_oleh_role
    FROM booking b
    JOIN users u ON u.id = b.user_id
    JOIN lapangan l ON l.id = b.lapangan_id
    JOIN users p ON p.id = b.dibuat_oleh`;

// Penyewa hanya boleh melihat booking miliknya sendiri; petugas boleh semua.
function pastikanAkses(actor, booking) {
  if (actor.role === 'penyewa' && booking.user_id !== actor.id)
    throw new HttpError(404, 'Booking tidak ditemukan.'); // 404 (bukan 403) agar ID booking orang lain tidak bocor
}

export async function ambilBooking(actor, id, db = pool) {
  const [rows] = await db.query(`${SELECT_BOOKING} WHERE b.id = ?`, [id]);
  const b = rows[0];
  if (!b) throw new HttpError(404, 'Booking tidak ditemukan.');
  pastikanAkses(actor, b);
  return b;
}

// ---------------------------------------------------------------------------
//  Membuat booking. Seluruh langkah dilakukan dalam SATU transaksi:
//  1) kunci baris lapangan  2) cek bentrok  3) hitung biaya  4) simpan  5) audit
//  Mengunci baris lapangan membuat dua permintaan bersamaan untuk lapangan yang
//  sama dieksekusi bergantian, sehingga tidak mungkin lolos dua-duanya.
// ---------------------------------------------------------------------------
export async function buatBooking(actor, input) {
  const errors = new Errors();
  const lapanganId = Number.isInteger(Number(input.lapangan_id)) ? Number(input.lapangan_id) : 0;
  if (lapanganId <= 0) errors.add('lapangan_id', 'Pilih lapangan.');
  if (!tanggalValid(input.tanggal)) errors.add('tanggal', 'Tanggal tidak valid. Gunakan format YYYY-MM-DD.');
  const mulaiH = parseJam(input.jam_mulai);
  const selesaiH = parseJam(input.jam_selesai);
  if (mulaiH === null) errors.add('jam_mulai', 'Jam mulai tidak valid (harus jam bulat, mis. 18).');
  if (selesaiH === null) errors.add('jam_selesai', 'Jam selesai tidak valid (harus jam bulat, mis. 20).');
  errors.lemparJikaAda();

  return dalamTransaksi(async (conn) => {
    const now = sekarangWIB();

    // Kunci baris lapangan: serialisasi semua booking untuk lapangan ini.
    const [lap] = await conn.query('SELECT * FROM lapangan WHERE id = ? FOR UPDATE', [lapanganId]);
    const lapangan = lap[0];
    const err = validasiBooking({ lapangan, tanggal: input.tanggal, mulaiH, selesaiH, now });
    if (err) throw new HttpError(lapangan ? 422 : 404, err);

    // Pemilik booking: penyewa = dirinya sendiri; petugas = penyewa yang dipilih.
    let pemilikId = actor.id;
    if (actor.role === 'petugas') {
      const pid = Number(input.penyewa_id);
      const [u] = await conn.query("SELECT id FROM users WHERE id = ? AND role = 'penyewa' AND status = 'aktif'", [pid]);
      if (!u[0]) throw new HttpError(400, 'Pilih akun penyewa yang aktif.', { penyewa_id: 'Akun penyewa tidak ditemukan.' });
      pemilikId = pid;
    }

    // Cek jadwal bentrok terhadap booking aktif (non-batal) pada lapangan + tanggal yang sama.
    const [ada] = await conn.query(
      "SELECT id, kode, jam_mulai, jam_selesai, status FROM booking WHERE lapangan_id = ? AND tanggal = ? AND status <> 'dibatalkan' FOR UPDATE",
      [lapangan.id, input.tanggal]);
    const bentrok = cariBentrok(ada, mulaiH, selesaiH);
    if (bentrok) throw new HttpError(409, 'Jadwal bentrok dengan booking lain. Pilih jam yang masih kosong.');

    // Total biaya dihitung di server dari tabel tarif.
    const [tarif] = await conn.query('SELECT tipe_hari, pakai_lampu, harga_per_jam FROM tarif WHERE lapangan_id = ?', [lapangan.id]);
    const biaya = hitungBiaya(tarif, lapangan, input.tanggal, mulaiH, selesaiH);
    if (!biaya.semuaAdaTarif) throw new HttpError(422, 'Tarif untuk jam ini belum diatur. Hubungi admin.');

    const [ins] = await conn.query(
      `INSERT INTO booking (user_id, lapangan_id, tanggal, jam_mulai, jam_selesai, durasi_jam, total_biaya, status, dibuat_oleh)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'menunggu_pembayaran', ?)`,
      [pemilikId, lapangan.id, input.tanggal, hourStr(mulaiH), hourStr(selesaiH), biaya.durasi, biaya.total, actor.id]);
    const kode = kodeBooking(input.tanggal, ins.insertId);
    await conn.query('UPDATE booking SET kode = ? WHERE id = ?', [kode, ins.insertId]);

    const ket = actor.role === 'petugas' ? `Membuat booking ${lapangan.nama} atas nama penyewa` : `Membuat booking ${lapangan.nama}`;
    await catatAudit(conn, { user_id: actor.id, aksi: 'booking', booking_id: ins.insertId, keterangan: ket });
    return ambilBooking(actor, ins.insertId, conn);
  });
}

// Ubah status dengan kunci baris booking (mencegah dua aksi bersamaan).
async function ubahStatus(actor, id, { boleh, ke, aksi, keterangan, extra = {}, cek }) {
  return dalamTransaksi(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM booking WHERE id = ? FOR UPDATE', [id]);
    const b = rows[0];
    if (!b) throw new HttpError(404, 'Booking tidak ditemukan.');
    pastikanAkses(actor, b);
    if (!boleh.includes(b.status)) throw new HttpError(409, 'Status booking saat ini tidak mengizinkan aksi ini.');
    if (cek) cek(b);
    const set = ['status = ?', ...Object.keys(extra).map((k) => `${k} = ?`)];
    await conn.query(`UPDATE booking SET ${set.join(', ')} WHERE id = ?`, [ke, ...Object.values(extra), id]);
    await catatAudit(conn, { user_id: actor.id, aksi, booking_id: id, keterangan: typeof keterangan === 'function' ? keterangan(b) : keterangan });
    return ambilBooking(actor, id, conn);
  });
}

// Penyewa: hanya miliknya & hanya saat menunggu_pembayaran. Petugas: menunggu atau dikonfirmasi.
export const batalkanBooking = (actor, id) =>
  ubahStatus(actor, id, {
    boleh: actor.role === 'penyewa' ? ['menunggu_pembayaran'] : ['menunggu_pembayaran', 'dikonfirmasi'],
    ke: 'dibatalkan', aksi: 'batal', keterangan: 'Membatalkan booking',
  });

export const konfirmasiBayar = (actor, id, metode) =>
  ubahStatus(actor, id, {
    boleh: ['menunggu_pembayaran'], ke: 'dikonfirmasi', aksi: 'bayar', extra: { metode_bayar: metode },
    keterangan: (b) => `Konfirmasi pembayaran ${rupiah(b.total_biaya)} (${metode})`,
  });

export const tandaiSelesai = (actor, id) =>
  ubahStatus(actor, id, {
    boleh: ['dikonfirmasi'], ke: 'selesai', aksi: 'selesai', keterangan: 'Menandai booking selesai',
    cek: (b) => {
      if (!sudahBerakhir(b, sekarangWIB()))
        throw new HttpError(409, 'Booking baru bisa ditandai selesai setelah waktu bermain berakhir.');
    },
  });

// ---------------------------------------------------------------------------
//  Daftar booking: pencarian, filter, pengurutan, dan paginasi di SISI SERVER (LIMIT/OFFSET).
// ---------------------------------------------------------------------------
const SORT_BOOKING = {
  created_at: 'b.created_at', tanggal: 'b.tanggal', total_biaya: 'b.total_biaya', kode: 'b.kode', status: 'b.status',
};
const STATUS_SAH = ['menunggu_pembayaran', 'dikonfirmasi', 'selesai', 'dibatalkan'];

export async function daftarBooking(actor, query) {
  const where = [];
  const params = [];
  if (actor.role === 'penyewa') { where.push('b.user_id = ?'); params.push(actor.id); }
  if (query.status) {
    if (!STATUS_SAH.includes(query.status)) throw new HttpError(400, 'Status tidak valid.');
    where.push('b.status = ?'); params.push(query.status);
  }
  if (query.dari) { where.push('b.tanggal >= ?'); params.push(query.dari); }
  if (query.sampai) { where.push('b.tanggal <= ?'); params.push(query.sampai); }
  if ((query.dari && !tanggalValid(query.dari)) || (query.sampai && !tanggalValid(query.sampai)))
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD.');
  if (query.lapangan_id) { where.push('b.lapangan_id = ?'); params.push(wajibId(query.lapangan_id, 'ID lapangan')); }
  const q = typeof query.search === 'string' ? query.search.trim() : '';
  if (q) { where.push('(b.kode LIKE ? OR u.nama LIKE ?)'); params.push(likeAman(q), likeAman(q)); }

  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = paging(query, { defaultLimit: 10, maxLimit: 50 });
  const { kolom, arah } = urutan(query, SORT_BOOKING, 'created_at');

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM booking b JOIN users u ON u.id = b.user_id ${w}`, params);
  const [data] = await pool.query(
    `${SELECT_BOOKING} ${w} ORDER BY ${kolom} ${arah}, b.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  return { data, meta: meta(total, pg) };
}

export async function ringkasanHariIni() {
  const hari = sekarangWIB().tanggal;
  const [perStatus] = await pool.query('SELECT status, COUNT(*) AS n FROM booking WHERE tanggal = ? GROUP BY status', [hari]);
  const [[{ menunggu }]] = await pool.query("SELECT COUNT(*) AS menunggu FROM booking WHERE status = 'menunggu_pembayaran'");
  const n = (s) => perStatus.find((r) => r.status === s)?.n ?? 0;
  return {
    tanggal: hari,
    booking_hari_ini: perStatus.reduce((a, r) => a + r.n, 0),
    menunggu_pembayaran: menunggu,
    dikonfirmasi: n('dikonfirmasi'),
    selesai: n('selesai'),
    dibatalkan: n('dibatalkan'),
  };
}

export async function riwayatBooking(id) {
  const [rows] = await pool.query(
    `SELECT a.id, a.aksi, a.keterangan, a.waktu, u.nama AS user_nama, u.role AS user_role
       FROM audit_log a JOIN users u ON u.id = a.user_id WHERE a.booking_id = ? ORDER BY a.waktu ASC, a.id ASC`, [id]);
  return rows;
}

export async function jadwalHarian(lapanganId, tanggal) {
  const [lap] = await pool.query('SELECT * FROM lapangan WHERE id = ?', [lapanganId]);
  if (!lap[0]) throw new HttpError(404, 'Lapangan tidak ditemukan.');
  if (lap[0].status !== 'aktif') throw new HttpError(409, 'Lapangan sedang dalam perawatan.');
  const [rows] = await pool.query(
    "SELECT id, jam_mulai, jam_selesai, status FROM booking WHERE lapangan_id = ? AND tanggal = ? AND status <> 'dibatalkan'",
    [lapanganId, tanggal]);
  return { lapangan: lap[0], tanggal, slots: buatSlot(lap[0], tanggal, rows, sekarangWIB()) };
}
