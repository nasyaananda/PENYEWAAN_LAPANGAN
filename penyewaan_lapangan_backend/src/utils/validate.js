import { HttpError } from '../middleware/error.js';
import { tanggalValid } from './waktu.js';

// Pengumpul pesan error per-field. Dipakai agar frontend bisa menampilkan error di bawah input yang tepat.
export class Errors {
  constructor() { this.map = {}; }
  add(field, msg) { if (!this.map[field]) this.map[field] = msg; return this; }
  get ada() { return Object.keys(this.map).length > 0; }
  lemparJikaAda(msg = 'Periksa kembali isian kamu.') { if (this.ada) throw new HttpError(400, msg, this.map); }
}

export const teks = (v) => (typeof v === 'string' ? v.trim() : '');
export const usernameValid = (u) => /^[a-z0-9_.]{4,20}$/i.test(u);
export const HP_RE = /^(\+62|62|0)8[0-9]{8,12}$/;
export const hpValid = (v) => HP_RE.test(String(v ?? '').replace(/[\s-]/g, ''));
// Simpan dalam format lokal 08xxxxxxxxxx (maks. 14 karakter, muat di VARCHAR(15))
export const normalisasiHp = (v) => String(v).replace(/[\s-]/g, '').replace(/^(\+62|62)/, '0');
export const passwordValid = (p) => typeof p === 'string' && p.length >= 8 && Buffer.byteLength(p) <= 72; // batas bcrypt: 72 byte

export const idPositif = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function wajibId(v, nama = 'ID') {
  const n = idPositif(v);
  if (!n) throw new HttpError(400, `${nama} tidak valid.`);
  return n;
}

export function wajibTanggal(v, nama = 'Tanggal') {
  if (!tanggalValid(v)) throw new HttpError(400, `${nama} tidak valid. Gunakan format YYYY-MM-DD.`);
  return v;
}

export const pilihan = (v, daftar) => (daftar.includes(v) ? v : null);

// Paginasi: selalu dibatasi dengan LIMIT agar halaman tetap cepat.
export function paging(query, { defaultLimit = 10, maxLimit = 50 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}
export const meta = (total, { page, limit }) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

// Urutan hanya boleh memakai kolom dari daftar putih (mencegah SQL injection lewat ORDER BY).
export function urutan(query, kolomSah, bawaan) {
  const kolom = kolomSah[query.sort] || kolomSah[bawaan];
  const arah = String(query.order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return { kolom, arah };
}

// Karakter khusus LIKE (% _ \) di-escape agar pencarian "50%" tidak jadi wildcard.
export const likeAman = (s) => `%${String(s).replace(/[\\%_]/g, '\\$&')}%`;
