import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { HttpError } from './error.js';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const EKSTENSI = { 'image/jpeg': '.jpg', 'image/png': '.png' };

export const unggahGambar = multer({
  storage: multer.diskStorage({
    destination: env.UPLOAD_DIR,
    // Nama file diacak: nama asli dari klien tidak pernah dipakai (cegah path traversal / tabrakan nama)
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${EKSTENSI[file.mimetype] || ''}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    EKSTENSI[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Format gambar harus JPG atau PNG.')),
}).single('gambar');

// Mimetype bisa dipalsukan klien, jadi isi file (magic bytes) diperiksa juga.
export function gambarSah(file) {
  const fd = fs.openSync(file.path, 'r');
  const buf = Buffer.alloc(8);
  fs.readSync(fd, buf, 0, 8, 0);
  fs.closeSync(fd);
  const jpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return jpg || png;
}

export function hapusFile(relPath) {
  if (!relPath || !relPath.startsWith('/uploads/')) return;
  const target = path.join(env.UPLOAD_DIR, path.basename(relPath));
  fs.promises.unlink(target).catch(() => {});
}
