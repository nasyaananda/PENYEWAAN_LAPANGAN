import { pool } from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/error.js';
import { buatSlot } from '../services/pricing.js';
import { jadwalHarian } from '../services/bookingService.js';
import { likeAman, wajibId, wajibTanggal } from '../utils/validate.js';
import { sekarangWIB } from '../utils/waktu.js';

export const daftarJenis = asyncHandler(async (req, res) => {
  const [rows] = await pool.query("SELECT id, nama FROM jenis_lapangan WHERE status = 'aktif' ORDER BY id");
  res.json({ data: rows });
});

// Daftar lapangan untuk beranda: harga mulai dan status "tersedia hari ini".
export const daftarLapangan = asyncHandler(async (req, res) => {
  const now = sekarangWIB();
  const [lap] = await pool.query(
    `SELECT l.id, l.nama, l.jenis_id, j.nama AS jenis_nama, l.gambar, l.jam_buka, l.jam_tutup, l.jam_mulai_lampu,
            l.status, l.fasilitas, l.deskripsi,
            (SELECT MIN(t.harga_per_jam) FROM tarif t WHERE t.lapangan_id = l.id AND t.harga_per_jam > 0) AS harga_mulai
       FROM lapangan l JOIN jenis_lapangan j ON j.id = l.jenis_id ORDER BY l.nama`);
  const [hariIni] = await pool.query(
    "SELECT lapangan_id, jam_mulai, jam_selesai, status FROM booking WHERE tanggal = ? AND status <> 'dibatalkan'", [now.tanggal]);
  const data = lap.map((l) => {
    const sisa = l.status === 'aktif'
      ? buatSlot(l, now.tanggal, hariIni.filter((b) => b.lapangan_id === l.id), now).filter((s) => s.status === 'free').length
      : 0;
    return { ...l, slot_kosong_hari_ini: sisa };
  });
  res.json({ data });
});

// Detail satu lapangan + tarifnya (informasi publik; server tetap menghitung ulang saat booking).
export const detailLapangan = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id, 'ID lapangan');
  const [rows] = await pool.query(
    `SELECT l.*, j.nama AS jenis_nama FROM lapangan l JOIN jenis_lapangan j ON j.id = l.jenis_id WHERE l.id = ?`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Lapangan tidak ditemukan.');
  const [tarif] = await pool.query('SELECT tipe_hari, pakai_lampu, harga_per_jam FROM tarif WHERE lapangan_id = ?', [id]);
  res.json({ data: { ...rows[0], tarif } });
});

export const jadwal = asyncHandler(async (req, res) => {
  const id = wajibId(req.query.lapangan_id, 'ID lapangan');
  const tanggal = wajibTanggal(req.query.tanggal);
  res.json({ data: await jadwalHarian(id, tanggal) });
});

// Untuk petugas memilih akun penyewa saat membuat booking atas nama penyewa.
export const cariPenyewa = asyncHandler(async (req, res) => {
  const q = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const params = [];
  let where = "role = 'penyewa' AND status = 'aktif'";
  if (q) { where += ' AND (nama LIKE ? OR username LIKE ?)'; params.push(likeAman(q), likeAman(q)); }
  const [rows] = await pool.query(
    `SELECT id, nama, username, no_hp FROM users WHERE ${where} ORDER BY nama LIMIT 20`, params);
  res.json({ data: rows });
});
