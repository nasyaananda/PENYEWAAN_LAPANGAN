import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { dalamTransaksi, pool } from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/error.js';
import { catatAudit } from '../services/audit.js';
import { Errors, hpValid, normalisasiHp, passwordValid, teks, usernameValid } from '../utils/validate.js';

const buatToken = (u) => jwt.sign({ sub: u.id, role: u.role }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES });
const publik = (u) => ({ id: u.id, nama: u.nama, username: u.username, role: u.role, no_hp: u.no_hp, status: u.status, created_at: u.created_at });

// Dipakai saat username tidak ada, agar waktu respons login tidak membocorkan keberadaan username.
const HASH_PALSU = bcrypt.hashSync('tidak-dipakai-sama-sekali', 10);

export const register = asyncHandler(async (req, res) => {
  const nama = teks(req.body.nama);
  const username = teks(req.body.username).toLowerCase();
  const { password } = req.body;
  const e = new Errors();
  if (!nama || nama.length > 100) e.add('nama', 'Nama lengkap wajib diisi (maks. 100 karakter).');
  if (!usernameValid(username)) e.add('username', 'Username 4–20 karakter: huruf, angka, titik, atau garis bawah.');
  if (!passwordValid(password)) e.add('password', 'Password minimal 8 karakter.');
  if (!hpValid(req.body.no_hp)) e.add('no_hp', 'Nomor HP tidak valid. Contoh: 081234567890.');
  e.lemparJikaAda();

  const [ada] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
  if (ada[0]) throw new HttpError(409, 'Periksa kembali isian kamu.', { username: 'Username sudah dipakai. Coba username lain.' });

  const hash = await bcrypt.hash(password, 10);
  // Role SELALU 'penyewa' pada pendaftaran publik; role dari body diabaikan.
  const user = await dalamTransaksi(async (conn) => {
    const [r] = await conn.query(
      "INSERT INTO users (nama, username, password, role, no_hp) VALUES (?, ?, ?, 'penyewa', ?)",
      [nama, username, hash, normalisasiHp(req.body.no_hp)]);
    await catatAudit(conn, { user_id: r.insertId, aksi: 'login', keterangan: 'Masuk ke sistem' });
    const [u] = await conn.query('SELECT * FROM users WHERE id = ?', [r.insertId]);
    return u[0];
  });
  res.status(201).json({ token: buatToken(user), user: publik(user) });
});

export const login = asyncHandler(async (req, res) => {
  const username = teks(req.body.username).toLowerCase();
  const { password } = req.body;
  if (!username || typeof password !== 'string' || !password) throw new HttpError(400, 'Isi username dan password.');

  const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
  const user = rows[0];
  const cocok = await bcrypt.compare(password, user ? user.password : HASH_PALSU);
  if (!user || !cocok) throw new HttpError(401, 'Username atau password salah.');
  if (user.status !== 'aktif') throw new HttpError(403, 'Akun kamu dinonaktifkan. Hubungi admin.');

  await catatAudit(pool, { user_id: user.id, aksi: 'login', keterangan: 'Masuk ke sistem' });
  res.json({ token: buatToken(user), user: publik(user) });
});

export const me = (req, res) => res.json({ user: publik(req.user) });

export const ubahProfil = asyncHandler(async (req, res) => {
  const nama = teks(req.body.nama);
  const username = teks(req.body.username).toLowerCase();
  const { password, konfirmasi } = req.body;
  const e = new Errors();
  if (!nama || nama.length > 100) e.add('nama', 'Nama lengkap wajib diisi.');
  if (!usernameValid(username)) e.add('username', 'Username 4–20 karakter: huruf, angka, titik, atau garis bawah.');
  if (!hpValid(req.body.no_hp)) e.add('no_hp', 'Nomor HP tidak valid.');
  if (password) {
    if (!passwordValid(password)) e.add('password', 'Password minimal 8 karakter.');
    else if (password !== konfirmasi) e.add('konfirmasi', 'Konfirmasi password tidak sama.');
  }
  e.lemparJikaAda();

  const [dup] = await pool.query('SELECT id FROM users WHERE username = ? AND id <> ?', [username, req.user.id]);
  if (dup[0]) throw new HttpError(409, 'Periksa kembali isian kamu.', { username: 'Username sudah dipakai.' });

  const set = ['nama = ?', 'username = ?', 'no_hp = ?'];
  const params = [nama, username, normalisasiHp(req.body.no_hp)];
  if (password) { set.push('password = ?'); params.push(await bcrypt.hash(password, 10)); }
  await pool.query(`UPDATE users SET ${set.join(', ')} WHERE id = ?`, [...params, req.user.id]);
  const [u] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: publik(u[0]) });
});
