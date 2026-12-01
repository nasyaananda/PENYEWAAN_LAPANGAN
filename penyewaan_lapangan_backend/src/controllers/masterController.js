import fs from 'node:fs';
import { dalamTransaksi, pool } from '../config/db.js';
import { HttpError, asyncHandler } from '../middleware/error.js';
import { gambarSah, hapusFile } from '../middleware/upload.js';
import { catatAudit } from '../services/audit.js';
import { Errors, likeAman, pilihan, teks, wajibId } from '../utils/validate.js';
import { hourStr, parseJam } from '../utils/waktu.js';

const buangFile = (file) => file && fs.promises.unlink(file.path).catch(() => {});

// =============================== JENIS LAPANGAN ===============================
export const daftarJenisAdmin = asyncHandler(async (req, res) => {
  const q = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const [rows] = await pool.query(
    `SELECT j.id, j.nama, j.status, COUNT(l.id) AS jumlah_lapangan
       FROM jenis_lapangan j LEFT JOIN lapangan l ON l.jenis_id = j.id
      ${q ? 'WHERE j.nama LIKE ?' : ''} GROUP BY j.id, j.nama, j.status ORDER BY j.id`, q ? [likeAman(q)] : []);
  res.json({ data: rows });
});

async function bacaJenis(body, idLama = null) {
  const nama = teks(body.nama);
  const status = pilihan(body.status ?? 'aktif', ['aktif', 'nonaktif']);
  const e = new Errors();
  if (!nama || nama.length > 50) e.add('nama', 'Nama jenis wajib diisi (maks. 50 karakter).');
  if (!status) e.add('status', 'Status tidak valid.');
  e.lemparJikaAda();
  const [dup] = await pool.query('SELECT id FROM jenis_lapangan WHERE nama = ? AND id <> ?', [nama, idLama ?? 0]);
  if (dup[0]) throw new HttpError(409, 'Nama jenis sudah ada.', { nama: 'Nama jenis sudah ada.' });
  return { nama, status };
}

export const buatJenis = asyncHandler(async (req, res) => {
  const { nama, status } = await bacaJenis(req.body);
  const id = await dalamTransaksi(async (conn) => {
    const [r] = await conn.query('INSERT INTO jenis_lapangan (nama, status) VALUES (?, ?)', [nama, status]);
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Menambah jenis lapangan ${nama}` });
    return r.insertId;
  });
  res.status(201).json({ data: { id, nama, status } });
});

export const ubahJenis = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id);
  const { nama, status } = await bacaJenis(req.body, id);
  await dalamTransaksi(async (conn) => {
    const [r] = await conn.query('UPDATE jenis_lapangan SET nama = ?, status = ? WHERE id = ?', [nama, status, id]);
    if (!r.affectedRows) throw new HttpError(404, 'Jenis lapangan tidak ditemukan.');
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Mengubah jenis lapangan ${nama}` });
  });
  res.json({ data: { id, nama, status } });
});

export const hapusJenis = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id);
  await dalamTransaksi(async (conn) => {
    const [jRows] = await conn.query('SELECT nama FROM jenis_lapangan WHERE id = ? FOR UPDATE', [id]);
    const j = jRows[0];
    if (!j) throw new HttpError(404, 'Jenis lapangan tidak ditemukan.');
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM lapangan WHERE jenis_id = ?', [id]);
    if (n > 0) throw new HttpError(409, 'Jenis ini masih dipakai lapangan. Pindahkan atau hapus lapangannya dulu.');
    await conn.query('DELETE FROM jenis_lapangan WHERE id = ?', [id]);
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Menghapus jenis lapangan ${j.nama}` });
  });
  res.json({ message: 'Jenis lapangan dihapus.' });
});

// ================================= LAPANGAN ==================================
async function bacaLapangan(body) {
  const e = new Errors();
  const nama = teks(body.nama);
  const jenisId = Number(body.jenis_id);
  const buka = parseJam(body.jam_buka);
  const tutup = parseJam(body.jam_tutup);
  const lampu = parseJam(body.jam_mulai_lampu);
  const status = pilihan(body.status ?? 'aktif', ['aktif', 'perawatan']);
  const fasilitas = teks(body.fasilitas ?? '');
  const deskripsi = teks(body.deskripsi ?? '');

  if (!nama || nama.length > 50) e.add('nama', 'Nama lapangan wajib diisi (maks. 50 karakter).');
  if (!Number.isInteger(jenisId) || jenisId <= 0) e.add('jenis_id', 'Pilih jenis lapangan.');
  else {
    const [j] = await pool.query('SELECT id FROM jenis_lapangan WHERE id = ?', [jenisId]);
    if (!j[0]) e.add('jenis_id', 'Jenis lapangan tidak ditemukan.');
  }
  if (buka === null || buka > 23) e.add('jam_buka', 'Jam buka tidak valid.');
  if (tutup === null || tutup < 1) e.add('jam_tutup', 'Jam tutup tidak valid.');
  if (buka !== null && tutup !== null && buka >= tutup) e.add('jam_tutup', 'Jam tutup harus setelah jam buka.');
  if (lampu === null || (buka !== null && tutup !== null && (lampu < buka || lampu > tutup)))
    e.add('jam_mulai_lampu', 'Jam lampu harus di antara jam buka dan jam tutup.');
  if (!status) e.add('status', 'Status tidak valid.');
  if (fasilitas.length > 255) e.add('fasilitas', 'Fasilitas maksimal 255 karakter.');
  if (deskripsi.length > 2000) e.add('deskripsi', 'Deskripsi maksimal 2000 karakter.');
  e.lemparJikaAda();
  return { nama, jenisId, buka: hourStr(buka), tutup: hourStr(tutup), lampu: hourStr(lampu), status, fasilitas, deskripsi };
}

export const buatLapangan = asyncHandler(async (req, res) => {
  try {
    if (req.file && !gambarSah(req.file)) throw new HttpError(400, 'File gambar tidak valid.', { gambar: 'File bukan gambar JPG/PNG yang sah.' });
    const v = await bacaLapangan(req.body);
    const gambar = req.file ? `/uploads/${req.file.filename}` : null;
    const id = await dalamTransaksi(async (conn) => {
      const [r] = await conn.query(
        `INSERT INTO lapangan (nama, jenis_id, gambar, jam_buka, jam_tutup, jam_mulai_lampu, status, fasilitas, deskripsi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [v.nama, v.jenisId, gambar, v.buka, v.tutup, v.lampu, v.status, v.fasilitas, v.deskripsi]);
      // Empat baris tarif disiapkan (harga 0); admin mengisinya di menu Tarif.
      for (const [tipe, lamp] of [['weekday', 0], ['weekday', 1], ['weekend', 0], ['weekend', 1]])
        await conn.query('INSERT INTO tarif (lapangan_id, tipe_hari, pakai_lampu, harga_per_jam) VALUES (?, ?, ?, 0)', [r.insertId, tipe, lamp]);
      await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Menambah lapangan ${v.nama}` });
      return r.insertId;
    });
    res.status(201).json({ data: { id, gambar } });
  } catch (err) { await buangFile(req.file); throw err; }
});

export const ubahLapangan = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id, 'ID lapangan');
  try {
    if (req.file && !gambarSah(req.file)) throw new HttpError(400, 'File gambar tidak valid.', { gambar: 'File bukan gambar JPG/PNG yang sah.' });
    const v = await bacaLapangan(req.body);
    const hapusGambar = ['1', 'true'].includes(String(req.body.hapus_gambar));
    const hasil = await dalamTransaksi(async (conn) => {
      const [rows] = await conn.query('SELECT * FROM lapangan WHERE id = ? FOR UPDATE', [id]);
      const lama = rows[0];
      if (!lama) throw new HttpError(404, 'Lapangan tidak ditemukan.');
      let gambar = lama.gambar;
      if (req.file) gambar = `/uploads/${req.file.filename}`;
      else if (hapusGambar) gambar = null;
      await conn.query(
        `UPDATE lapangan SET nama=?, jenis_id=?, gambar=?, jam_buka=?, jam_tutup=?, jam_mulai_lampu=?, status=?, fasilitas=?, deskripsi=? WHERE id=?`,
        [v.nama, v.jenisId, gambar, v.buka, v.tutup, v.lampu, v.status, v.fasilitas, v.deskripsi, id]);
      const ket = lama.status !== v.status
        ? `Mengubah status ${v.nama}: ${v.status === 'aktif' ? 'Aktif' : 'Perawatan'}`
        : `Mengubah data lapangan ${v.nama}`;
      await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: ket });
      return { gambar, gambarLama: lama.gambar };
    });
    if (hasil.gambarLama && hasil.gambarLama !== hasil.gambar) hapusFile(hasil.gambarLama);
    res.json({ data: { id, gambar: hasil.gambar } });
  } catch (err) { await buangFile(req.file); throw err; }
});

export const hapusLapangan = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id, 'ID lapangan');
  const gambar = await dalamTransaksi(async (conn) => {
    const [rows] = await conn.query('SELECT nama, gambar FROM lapangan WHERE id = ? FOR UPDATE', [id]);
    if (!rows[0]) throw new HttpError(404, 'Lapangan tidak ditemukan.');
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM booking WHERE lapangan_id = ?', [id]);
    if (n > 0) throw new HttpError(409, 'Lapangan ini punya riwayat booking, jadi tidak bisa dihapus. Ubah statusnya menjadi Perawatan agar tidak bisa dipesan.');
    await conn.query('DELETE FROM lapangan WHERE id = ?', [id]); // tarif ikut terhapus (ON DELETE CASCADE)
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Menghapus lapangan ${rows[0].nama}` });
    return rows[0].gambar;
  });
  hapusFile(gambar);
  res.json({ message: 'Lapangan dihapus.' });
});

// =================================== TARIF ====================================
const SELECT_TARIF = `
  SELECT l.id AS lapangan_id, l.nama,
    MAX(CASE WHEN t.tipe_hari='weekday' AND t.pakai_lampu=0 THEN t.harga_per_jam END) AS weekday_siang,
    MAX(CASE WHEN t.tipe_hari='weekday' AND t.pakai_lampu=1 THEN t.harga_per_jam END) AS weekday_malam,
    MAX(CASE WHEN t.tipe_hari='weekend' AND t.pakai_lampu=0 THEN t.harga_per_jam END) AS weekend_siang,
    MAX(CASE WHEN t.tipe_hari='weekend' AND t.pakai_lampu=1 THEN t.harga_per_jam END) AS weekend_malam
  FROM lapangan l LEFT JOIN tarif t ON t.lapangan_id = l.id`;

export const daftarTarif = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SELECT_TARIF} GROUP BY l.id, l.nama ORDER BY l.nama`);
  res.json({ data: rows });
});

export const detailTarif = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.lapanganId, 'ID lapangan');
  const [rows] = await pool.query(`${SELECT_TARIF} WHERE l.id = ? GROUP BY l.id, l.nama`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Lapangan tidak ditemukan.');
  res.json({ data: rows[0] });
});

const HARGA_MAKS = 100_000_000;
export const simpanTarif = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.lapanganId, 'ID lapangan');
  const kombinasi = [
    ['weekday_siang', 'weekday', 0], ['weekday_malam', 'weekday', 1],
    ['weekend_siang', 'weekend', 0], ['weekend_malam', 'weekend', 1],
  ];
  const e = new Errors();
  const harga = {};
  for (const [kunci] of kombinasi) {
    const n = Number(req.body[kunci]);
    if (!Number.isInteger(n) || n <= 0 || n > HARGA_MAKS) e.add(kunci, 'Isi dengan angka bulat lebih dari 0.');
    harga[kunci] = n;
  }
  e.lemparJikaAda('Semua tarif harus diisi dengan angka lebih dari 0.');

  await dalamTransaksi(async (conn) => {
    const [lap] = await conn.query('SELECT nama FROM lapangan WHERE id = ? FOR UPDATE', [id]);
    if (!lap[0]) throw new HttpError(404, 'Lapangan tidak ditemukan.');
    for (const [kunci, tipe, lamp] of kombinasi) {
      await conn.query(
        `INSERT INTO tarif (lapangan_id, tipe_hari, pakai_lampu, harga_per_jam) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE harga_per_jam = VALUES(harga_per_jam)`, [id, tipe, lamp, harga[kunci]]);
    }
    await catatAudit(conn, { user_id: req.user.id, aksi: 'ubah_data', keterangan: `Mengubah tarif ${lap[0].nama}` });
  });
  res.json({ message: 'Tarif disimpan. Berlaku untuk booking baru.', data: { lapangan_id: id, ...harga } });
});
