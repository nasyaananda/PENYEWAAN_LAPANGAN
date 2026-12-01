import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';

// Pastikan database bisa dihubungi sebelum menerima request.
try {
  await pool.query('SELECT 1');
} catch (err) {
  console.error('Gagal terhubung ke database:', err.message);
  console.error('Periksa .env (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME) dan pastikan skema.sql sudah dijalankan.');
  process.exit(1);
}

const server = app.listen(env.PORT, () => console.log(`API berjalan di http://localhost:${env.PORT}`));

const berhenti = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGINT', berhenti);
process.on('SIGTERM', berhenti);
