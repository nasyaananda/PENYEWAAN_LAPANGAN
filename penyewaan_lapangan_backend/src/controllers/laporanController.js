import ExcelJS from 'exceljs';
import { dalamTransaksi, pool } from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/error.js';
import { catatAudit } from '../services/audit.js';
import { meta, paging, pilihan, wajibId, wajibTanggal } from '../utils/validate.js';
import { sekarangWIB, tambahHari } from '../utils/waktu.js';

const BERBAYAR = "('dikonfirmasi','selesai')"; // hanya pembayaran yang sudah dikonfirmasi dihitung sebagai pendapatan

// ================================ DASHBOARD ===================================
function bulanDefault(q) {
  const b = typeof q === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(q) ? q : sekarangWIB().tanggal.slice(0, 7);
  const [y, m] = b.split('-').map(Number);
  const awal = `${b}-01`;
  const akhir = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return { bulan: b, awal, akhir };
}

export const dashboard = asyncHandler(async (req, res) => {
  const { bulan, awal, akhir } = bulanDefault(req.query.bulan);
  const [[lap]] = await pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'aktif'), 0) AS aktif FROM lapangan");
  const [roles] = await pool.query('SELECT role, COUNT(*) AS n FROM users GROUP BY role');
  const [[bln]] = await pool.query(
    `SELECT COUNT(*) AS jumlah, COALESCE(SUM(total_biaya), 0) AS pendapatan FROM booking
      WHERE status IN ${BERBAYAR} AND tanggal >= ? AND tanggal < ?`, [awal, akhir]);
  const [minggu] = await pool.query(
    `SELECT LEAST(4, FLOOR((DAY(tanggal) - 1) / 7) + 1) AS minggu, SUM(total_biaya) AS total FROM booking
      WHERE status IN ${BERBAYAR} AND tanggal >= ? AND tanggal < ? GROUP BY minggu`, [awal, akhir]);
  const [aktivitas] = await pool.query(
    `SELECT a.id, a.aksi, a.keterangan, a.waktu, u.nama AS user_nama, b.kode AS booking_kode
       FROM audit_log a JOIN users u ON u.id = a.user_id LEFT JOIN booking b ON b.id = a.booking_id
      WHERE a.aksi <> 'login' ORDER BY a.waktu DESC, a.id DESC LIMIT 3`);

  const perMinggu = [1, 2, 3, 4].map((n) => Number(minggu.find((m) => Number(m.minggu) === n)?.total ?? 0));
  const peran = (r) => roles.find((x) => x.role === r)?.n ?? 0;
  res.json({
    data: {
      bulan,
      lapangan: { total: lap.total, aktif: Number(lap.aktif), perawatan: lap.total - Number(lap.aktif) },
      pengguna: { total: roles.reduce((a, r) => a + r.n, 0), penyewa: peran('penyewa'), petugas: peran('petugas'), admin: peran('admin') },
      booking_berbayar: bln.jumlah,
      pendapatan: Number(bln.pendapatan),
      pendapatan_per_minggu: perMinggu,
      aktivitas_terbaru: aktivitas,
    },
  });
});

// ================================== REKAP =====================================
async function hitungRekap({ dari, sampai, lapangan_id }) {
  wajibTanggal(dari, 'Tanggal mulai');
  wajibTanggal(sampai, 'Tanggal selesai');
  if (dari > sampai) throw new HttpError(400, 'Tanggal mulai tidak boleh setelah tanggal selesai.');
  const params = [dari, sampai];
  let filter = '';
  if (lapangan_id) { filter = 'WHERE l.id = ?'; params.push(wajibId(lapangan_id, 'ID lapangan')); }
  // LEFT JOIN: lapangan tanpa pendapatan tetap tampil dengan angka 0.
  const [rows] = await pool.query(
    `SELECT l.id, l.nama, COUNT(b.id) AS jumlah, COALESCE(SUM(b.total_biaya), 0) AS pendapatan
       FROM lapangan l
       LEFT JOIN booking b ON b.lapangan_id = l.id AND b.status IN ${BERBAYAR} AND b.tanggal BETWEEN ? AND ?
       ${filter} GROUP BY l.id, l.nama ORDER BY l.id`, params);
  const total = rows.reduce((s, r) => s + Number(r.pendapatan), 0);
  return {
    dari, sampai,
    baris: rows.map((r) => ({ id: r.id, nama: r.nama, jumlah: r.jumlah, pendapatan: Number(r.pendapatan), persen: total ? (Number(r.pendapatan) / total) * 100 : 0 })),
    total,
    jumlah: rows.reduce((s, r) => s + r.jumlah, 0),
  };
}

export const rekap = asyncHandler(async (req, res) => res.json({ data: await hitungRekap(req.query) }));

// Cegah "formula injection" saat file dibuka di Excel: sel teks yang diawali = + - @ diberi tanda kutip.
const amanSel = (s) => (/^[=+\-@]/.test(String(s)) ? `'${s}` : s);

export const ekspor = asyncHandler(async (req, res) => {
  const r = await hitungRekap(req.query);
  await dalamTransaksi((conn) =>
    catatAudit(conn, { user_id: req.user.id, aksi: 'ekspor', keterangan: `Mengekspor rekap pendapatan ${r.dari} s.d. ${r.sampai}` }));

  const wb = new ExcelJS.Workbook();
  wb.creator = 'LAPANGIN';
  const ws = wb.addWorksheet('Rekap pendapatan');
  ws.addRow(['Rekap pendapatan per lapangan']).font = { bold: true, size: 14 };
  ws.addRow([`Periode: ${r.dari} s.d. ${r.sampai}`]);
  ws.addRow([]);
  const head = ws.addRow(['Lapangan', 'Booking berbayar', 'Pendapatan (Rp)', 'Kontribusi (%)']);
  head.font = { bold: true };
  head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF6EF' } }; });
  r.baris.forEach((b) => ws.addRow([amanSel(b.nama), b.jumlah, b.pendapatan, Number(b.persen.toFixed(2))]));
  const tot = ws.addRow(['TOTAL', r.jumlah, r.total, r.total ? 100 : 0]);
  tot.font = { bold: true };
  ws.columns = [{ width: 28 }, { width: 18 }, { width: 20 }, { width: 16 }];
  ws.getColumn(3).numFmt = '#,##0';
  ws.getColumn(4).numFmt = '0.00';

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="rekap-pendapatan_${r.dari}_${r.sampai}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

// ================================ AUDIT LOG ===================================
const AKSI = ['login', 'booking', 'bayar', 'batal', 'selesai', 'ekspor', 'ubah_data'];

export const auditLog = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.user_id) { where.push('a.user_id = ?'); params.push(wajibId(req.query.user_id, 'ID pengguna')); }
  if (req.query.aksi) {
    if (!pilihan(req.query.aksi, AKSI)) throw new HttpError(400, 'Aktivitas tidak valid.');
    where.push('a.aksi = ?'); params.push(req.query.aksi);
  }
  if (req.query.tanggal) {
    wajibTanggal(req.query.tanggal);
    // Rentang waktu (bukan DATE(waktu)=?) agar indeks pada kolom waktu bisa dipakai.
    where.push('a.waktu >= ? AND a.waktu < ?');
    params.push(`${req.query.tanggal} 00:00:00`, `${tambahHari(req.query.tanggal, 1)} 00:00:00`);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = paging(req.query, { defaultLimit: 10, maxLimit: 50 });
  const arah = String(req.query.order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM audit_log a ${w}`, params);
  const [data] = await pool.query(
    `SELECT a.id, a.user_id, u.nama AS user_nama, u.role AS user_role, a.aksi, a.keterangan,
            a.booking_id, b.kode AS booking_kode, a.waktu
       FROM audit_log a JOIN users u ON u.id = a.user_id LEFT JOIN booking b ON b.id = a.booking_id
       ${w} ORDER BY a.waktu ${arah}, a.id ${arah} LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  res.json({ data, meta: meta(total, pg) });
});
