// Mengisi database dengan DATA DUMMY. Jalankan: npm run seed
// PERINGATAN: semua tabel dikosongkan terlebih dahulu.
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';
import { hitungBiaya, kodeBooking } from '../src/services/pricing.js';
import { hourStr, sekarangWIB, tambahHari } from '../src/utils/waktu.js';

const PASSWORD = { admin: 'admin123', petugas: 'petugas123', penyewa: 'penyewa123' }; // hanya untuk demo
const now = sekarangWIB();
const T = now.tanggal;
const [y, m, d] = T.split('-').map(Number);
const hariIni = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
const SABTU = tambahHari(T, ((6 - hariIni + 7) % 7) || 7);
const ts = (tgl, jam, menit = 0) => `${tgl} ${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}:00`;

const JENIS = ['Sepak bola', 'Mini soccer', 'Futsal', 'Voli', 'Tennis', 'Padel', 'Badminton'];
const LAPANGAN = [
  ['Stadion Utama', 1, 'stadion-utama', 'Outdoor, Rumput sintetis, Lampu', 'aktif', [300, 375, 350, 425]],
  ['Mini Soccer A', 2, 'mini-soccer-a', 'Outdoor, Rumput sintetis, Lampu', 'aktif', [200, 250, 250, 300]],
  ['Futsal Indoor A', 3, 'futsal-indoor-a', 'Indoor, Lantai sintetis, Lampu', 'aktif', [120, 150, 150, 180]],
  ['Voli Arena', 4, 'voli-arena', 'Indoor, Lantai kayu, Lampu', 'perawatan', [80, 100, 100, 120]],
  ['Tennis Court A', 5, 'tennis-court-a', 'Outdoor, Hard court, Lampu', 'aktif', [100, 125, 125, 150]],
  ['Padel Court A', 6, 'padel-court-a', 'Outdoor, Dinding kaca, Lampu', 'aktif', [180, 225, 225, 270]],
  ['Badminton Hall A', 7, 'badminton-hall-a', 'Indoor, Karpet vinyl, Lampu', 'aktif', [50, 65, 65, 80]],
];
// [username, nama, role, no_hp]
const USERS = [
  ['arifrahman', 'Arif Rahman', 'admin', '081200000001'],
  ['dinaputri', 'Dina Putri', 'petugas', '081200000002'],
  ['rakapratama', 'Raka Pratama', 'penyewa', '081234567890'],
  ['andisaputra', 'Andi Saputra', 'penyewa', '081200000004'],
  ['nadiaputri', 'Nadia Putri', 'penyewa', '081200000005'],
  ['budisantoso', 'Budi Santoso', 'penyewa', '081200000006'],
  ['sariwijaya', 'Sari Wijaya', 'penyewa', '081200000007'],
  ['dimasakbar', 'Dimas Akbar', 'penyewa', '081200000008'],
];

const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of ['audit_log', 'booking', 'tarif', 'lapangan', 'jenis_lapangan', 'users']) await conn.query(`TRUNCATE TABLE ${t}`);
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  const hash = Object.fromEntries(await Promise.all(Object.entries(PASSWORD).map(async ([k, v]) => [k, await bcrypt.hash(v, 10)])));
  for (const [u, nama, role, hp] of USERS)
    await conn.query('INSERT INTO users (nama, username, password, role, no_hp) VALUES (?, ?, ?, ?, ?)', [nama, u, hash[role], role, hp]);
  const uid = Object.fromEntries(USERS.map(([u], i) => [u, i + 1]));

  for (const nama of JENIS) await conn.query('INSERT INTO jenis_lapangan (nama) VALUES (?)', [nama]);

  const lapRows = [];
  for (const [nama, jenis, file, fasilitas, status, harga] of LAPANGAN) {
    const [r] = await conn.query(
      `INSERT INTO lapangan (nama, jenis_id, gambar, jam_buka, jam_tutup, jam_mulai_lampu, status, fasilitas, deskripsi)
       VALUES (?, ?, ?, '07:00:00', '23:00:00', '18:00:00', ?, ?, ?)`,
      [nama, jenis, `/uploads/${file}.jpg`, status, fasilitas, `${nama}. ${fasilitas}.`]);
    const [a, b, c, e] = harga;
    for (const [tipe, lampu, k] of [['weekday', 0, a], ['weekday', 1, b], ['weekend', 0, c], ['weekend', 1, e]])
      await conn.query('INSERT INTO tarif (lapangan_id, tipe_hari, pakai_lampu, harga_per_jam) VALUES (?, ?, ?, ?)', [r.insertId, tipe, lampu, k * 1000]);
    lapRows.push({ id: r.insertId, nama, jam_mulai_lampu: '18:00:00' });
  }

  // ---- Contoh booking (relatif terhadap hari ini) ----
  async function booking({ user, lap, tanggal, mulai, selesai, status, dibuat, petugas = 'dinaputri' }) {
    const l = lapRows[lap - 1];
    const [tarif] = await conn.query('SELECT tipe_hari, pakai_lampu, harga_per_jam FROM tarif WHERE lapangan_id = ?', [l.id]);
    const biaya = hitungBiaya(tarif, l, tanggal, mulai, selesai);
    const metode = status === 'dikonfirmasi' || status === 'selesai' ? 'Tunai di loket' : null;
    const [r] = await conn.query(
      `INSERT INTO booking (user_id, lapangan_id, tanggal, jam_mulai, jam_selesai, durasi_jam, total_biaya, status, created_at, dibuat_oleh, metode_bayar)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid[user], l.id, tanggal, hourStr(mulai), hourStr(selesai), biaya.durasi, biaya.total, status, dibuat, uid[user], metode]);
    await conn.query('UPDATE booking SET kode = ? WHERE id = ?', [kodeBooking(tanggal, r.insertId), r.insertId]);
    const log = (u, aksi, ket, waktu) =>
      conn.query('INSERT INTO audit_log (user_id, aksi, booking_id, keterangan, waktu) VALUES (?, ?, ?, ?, ?)', [uid[u], aksi, r.insertId, ket, waktu]);
    await log(user, 'booking', `Membuat booking ${l.nama}`, dibuat);
    if (status === 'dikonfirmasi' || status === 'selesai') await log(petugas, 'bayar', `Konfirmasi pembayaran Rp${biaya.total.toLocaleString('id-ID')} (Tunai di loket)`, dibuat.replace(/ \d\d:/, ' 15:'));
    if (status === 'selesai') await log(petugas, 'selesai', 'Menandai booking selesai', ts(tanggal, selesai, 5));
    if (status === 'dibatalkan') await log(user, 'batal', 'Membatalkan booking', dibuat.replace(/ \d\d:/, ' 21:'));
  }

  // Slot terisi di Mini Soccer A pada Sabtu terdekat
  await booking({ user: 'andisaputra', lap: 2, tanggal: SABTU, mulai: 9, selesai: 11, status: 'dikonfirmasi', dibuat: ts(tambahHari(T, -2), 14) });
  await booking({ user: 'nadiaputri', lap: 2, tanggal: SABTU, mulai: 12, selesai: 13, status: 'menunggu_pembayaran', dibuat: ts(tambahHari(T, -1), 9) });
  await booking({ user: 'budisantoso', lap: 2, tanggal: SABTU, mulai: 16, selesai: 18, status: 'dikonfirmasi', dibuat: ts(tambahHari(T, -1), 11) });
  await booking({ user: 'sariwijaya', lap: 2, tanggal: SABTU, mulai: 21, selesai: 22, status: 'dikonfirmasi', dibuat: ts(tambahHari(T, -1), 12) });
  // Riwayat Raka Pratama
  await booking({ user: 'rakapratama', lap: 2, tanggal: SABTU, mulai: 18, selesai: 20, status: 'menunggu_pembayaran', dibuat: ts(tambahHari(T, -1), 10, 30) });
  await booking({ user: 'rakapratama', lap: 7, tanggal: T, mulai: 8, selesai: 10, status: 'dikonfirmasi', dibuat: ts(tambahHari(T, -2), 16) });
  await booking({ user: 'rakapratama', lap: 3, tanggal: tambahHari(T, -3), mulai: 19, selesai: 21, status: 'selesai', dibuat: ts(tambahHari(T, -5), 13) });
  await booking({ user: 'rakapratama', lap: 5, tanggal: tambahHari(T, -7), mulai: 9, selesai: 10, status: 'dibatalkan', dibuat: ts(tambahHari(T, -9), 10) });
  // Kemarin
  const Y = tambahHari(T, -1);
  await booking({ user: 'andisaputra', lap: 3, tanggal: Y, mulai: 8, selesai: 10, status: 'dikonfirmasi', dibuat: ts(tambahHari(T, -3), 9) });
  await booking({ user: 'nadiaputri', lap: 6, tanggal: Y, mulai: 16, selesai: 18, status: 'dikonfirmasi', dibuat: ts(tambahHari(T, -3), 10) });
  await booking({ user: 'budisantoso', lap: 7, tanggal: Y, mulai: 7, selesai: 9, status: 'selesai', dibuat: ts(tambahHari(T, -3), 11) });
  await booking({ user: 'sariwijaya', lap: 5, tanggal: Y, mulai: 9, selesai: 10, status: 'selesai', dibuat: ts(tambahHari(T, -3), 12) });
  await booking({ user: 'dimasakbar', lap: 4, tanggal: Y, mulai: 10, selesai: 12, status: 'dibatalkan', dibuat: ts(tambahHari(T, -3), 13) });

  await conn.commit();
  console.log('Seed selesai.');
  console.log(' - Admin   : arifrahman / admin123');
  console.log(' - Petugas : dinaputri  / petugas123');
  console.log(' - Penyewa : rakapratama / penyewa123 (dan 5 penyewa lain, password sama)');
} catch (err) {
  await conn.rollback();
  console.error('Seed gagal:', err.message);
  process.exitCode = 1;
} finally {
  conn.release();
  await pool.end();
}
