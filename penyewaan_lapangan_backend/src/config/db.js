// Koneksi database dipisahkan di sini (bagian "M" pada struktur MVC).
import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,       // DATE/TIME/TIMESTAMP dikembalikan sebagai string, tanpa konversi zona waktu
  decimalNumbers: true,    // DECIMAL dikembalikan sebagai number (bukan string)
  charset: 'utf8mb4',
});

// Semua koneksi memakai WIB agar CURRENT_TIMESTAMP konsisten dengan jam lokal.
pool.on('connection', (conn) => conn.query("SET time_zone = '+07:00'"));

// Menjalankan beberapa query dalam satu transaksi. Otomatis rollback jika ada error.
export async function dalamTransaksi(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const hasil = await fn(conn);
    await conn.commit();
    return hasil;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}
