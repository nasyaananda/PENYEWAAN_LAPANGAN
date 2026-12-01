import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { HttpError, asyncHandler } from './error.js';

// Memastikan request membawa token yang sah, lalu memuat user terbaru dari database
// (sehingga akun yang dinonaktifkan atau diubah role-nya langsung berlaku).
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [skema, token] = header.split(' ');
  if (skema !== 'Bearer' || !token) throw new HttpError(401, 'Silakan login terlebih dahulu.');
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Sesi tidak valid atau sudah berakhir. Silakan login ulang.');
  }
  const [rows] = await pool.query(
    'SELECT id, nama, username, role, no_hp, status, created_at FROM users WHERE id = ?', [payload.sub]);
  const user = rows[0];
  if (!user || user.status !== 'aktif') throw new HttpError(401, 'Akun tidak aktif atau tidak ditemukan.');
  req.user = user;
  next();
});

// Pembagian privilege tiga tingkat: penyewa, petugas, admin.
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'Kamu tidak memiliki akses untuk aksi ini.'));
  }
  next();
};
