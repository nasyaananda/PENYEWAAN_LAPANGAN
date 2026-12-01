import 'dotenv/config';
import path from 'node:path';

const need = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Variabel lingkungan ${k} belum diisi. Salin .env.example menjadi .env.`);
  return v;
};

const secret = need('JWT_SECRET');
if (secret.length < 16) throw new Error('JWT_SECRET minimal 16 karakter.');

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: Number(process.env.DB_PORT) || 3306,
  DB_USER: need('DB_USER'),
  DB_PASSWORD: process.env.DB_PASSWORD ?? '',
  DB_NAME: process.env.DB_NAME || 'sewa',
  JWT_SECRET: secret,
  JWT_EXPIRES: process.env.JWT_EXPIRES || '8h',
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  UPLOAD_DIR: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
};
