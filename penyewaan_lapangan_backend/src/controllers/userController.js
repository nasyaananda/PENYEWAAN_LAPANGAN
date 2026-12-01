import bcrypt from 'bcryptjs';
import { dalamTransaksi, pool } from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/error.js';
import { catatAudit } from '../services/audit.js';
import { Errors, hpValid, likeAman, meta, normalisasiHp, paging, passwordValid, pilihan, teks, usernameValid, wajibId } from '../utils/validate.js';

const KOLOM = 'id, nama, username, role, no_hp, status, created_at';
const SORT = { nama: 'nama', created_at: 'created_at', role: 'role', username: 'username' };
const ROLES = ['penyewa', 'petugas', 'admin'];

export const daftar = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  const q = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (q) { where.push('(nama LIKE ? OR username LIKE ?)'); params.push(likeAman(q), likeAman(q)); }
  if (req.query.role) {
    if (!pilihan(req.query.role, ROLES)) throw new HttpError(400, 'Role tidak valid.');
    where.push('role = ?'); params.push(req.query.role);
  }
  if (req.query.status) {
    if (!pilihan(req.query.status, ['aktif', 'nonaktif'])) throw new HttpError(400, 'Status tidak valid.');
    where.push('status = ?'); params.push(req.query.status);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = paging(req.query, { defaultLimit: 10, maxLimit: 50 });
  const kolom = SORT[req.query.sort] || 'nama'; // daftar putih kolom
  const arah = String(req.query.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users ${w}`, params);
  const [data] = await pool.query(`SELECT ${KOLOM} FROM users ${w} ORDER BY ${kolom} ${arah}, id LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  res.json({ data, meta: meta(total, pg) });
});

export const detail = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`SELECT ${KOLOM} FROM users WHERE id = ?`, [wajibId(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  res.json({ data: rows[0] });
});

async function baca(body, { id = null, wajibPassword }) {
  const e = new Errors();
  const nama = teks(body.nama);
  const username = teks(body.username).toLowerCase();
  const role = pilihan(body.role, ROLES);
  const status = pilihan(body.status ?? 'aktif', ['aktif', 'nonaktif']);
  if (!nama || nama.length > 100) e.add('nama', 'Nama lengkap wajib diisi (maks. 100 karakter).');
  if (!usernameValid(username)) e.add('username', 'Username 4–20 karakter: huruf, angka, titik, atau garis bawah.');
  if (!hpValid(body.no_hp)) e.add('no_hp', 'Nomor HP tidak valid.');
  if (!role) e.add('role', 'Role tidak valid.');
  if (!status) e.add('status', 'Status tidak valid.');
  if (wajibPassword || body.password) {
    if (!passwordValid(body.password)) e.add('password', 'Password minimal 8 karakter.');
  }
  e.lemparJikaAda();
  const [dup] = await pool.query('SELECT id FROM users WHERE username = ? AND id <> ?', [username, id ?? 0]);
  if (dup[0]) throw new HttpError(409, 'Periksa kembali isian kamu.', { username: 'Username sudah dipakai.' });
  return { nama, username, role, status, no_hp: normalisasiHp(body.no_hp) };
}

export const buat = asyncHandler(async (req, res) => {
  const v = await baca(req.body, { wajibPassword: true });
  const hash = await bcrypt.hash(req.body.password, 10);
  const id = await dalamTransaksi(async (conn) => {
    const [r] = await conn.query(
      'INSERT INTO users (nama, username, password, role, no_hp, status) VALUES (?, ?, ?, ?, ?, ?)',
      [v.nama, v.username, hash, v.role, v.no_hp, v.status]);
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Menambah pengguna ${v.nama}` });
    return r.insertId;
  });
  res.status(201).json({ data: { id, ...v } });
});

export const ubah = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id);
  const v = await baca(req.body, { id, wajibPassword: false });
  await dalamTransaksi(async (conn) => {
    const [rows] = await conn.query('SELECT id, role, status FROM users WHERE id = ? FOR UPDATE', [id]);
    const lama = rows[0];
    if (!lama) throw new HttpError(404, 'Pengguna tidak ditemukan.');

    const kehilanganAdmin = lama.role === 'admin' && lama.status === 'aktif' && (v.role !== 'admin' || v.status !== 'aktif');
    if (id === req.user.id && (v.role !== 'admin' || v.status !== 'aktif'))
      throw new HttpError(400, 'Kamu tidak bisa menurunkan atau menonaktifkan akunmu sendiri.', { role: 'Tidak bisa mengubah role/status akun sendiri.' });
    if (kehilanganAdmin) {
      const [[{ n }]] = await conn.query("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND status = 'aktif' AND id <> ?", [id]);
      if (n === 0) throw new HttpError(409, 'Harus tersisa minimal satu admin aktif.');
    }

    const set = ['nama = ?', 'username = ?', 'role = ?', 'status = ?', 'no_hp = ?'];
    const params = [v.nama, v.username, v.role, v.status, v.no_hp];
    if (req.body.password) { set.push('password = ?'); params.push(await bcrypt.hash(req.body.password, 10)); }
    await conn.query(`UPDATE users SET ${set.join(', ')} WHERE id = ?`, [...params, id]);
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Mengubah pengguna ${v.nama}` });
  });
  res.json({ data: { id, ...v } });
});

export const hapus = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id);
  if (id === req.user.id) throw new HttpError(400, 'Kamu tidak bisa menghapus akunmu sendiri.');
  await dalamTransaksi(async (conn) => {
    const [rows] = await conn.query('SELECT id, nama FROM users WHERE id = ? FOR UPDATE', [id]);
    if (!rows[0]) throw new HttpError(404, 'Pengguna tidak ditemukan.');
    const [[b]] = await conn.query('SELECT COUNT(*) AS n FROM booking WHERE user_id = ? OR dibuat_oleh = ?', [id, id]);
    const [[a]] = await conn.query("SELECT COUNT(*) AS n FROM audit_log WHERE user_id = ? AND aksi <> 'login'", [id]);
    if (b.n > 0 || a.n > 0) throw new HttpError(409, 'Akun ini punya riwayat booking atau aktivitas. Nonaktifkan akunnya sebagai gantinya.');
    await conn.query("DELETE FROM audit_log WHERE user_id = ? AND aksi = 'login'", [id]);
    await conn.query('DELETE FROM users WHERE id = ?', [id]);
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Menghapus pengguna ${rows[0].nama}` });
  });
  res.json({ message: 'Pengguna dihapus.' });
});
