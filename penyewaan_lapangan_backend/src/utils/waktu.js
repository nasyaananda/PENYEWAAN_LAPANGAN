const pad = (n) => String(n).padStart(2, '0');

// Waktu sekarang dalam WIB (UTC+7), terlepas dari zona waktu server.
export function sekarangWIB(date = new Date()) {
  const w = new Date(date.getTime() + 7 * 3600 * 1000);
  const tanggal = `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`;
  return {
    tanggal,
    jam: w.getUTCHours(),
    stamp: `${tanggal} ${pad(w.getUTCHours())}:${pad(w.getUTCMinutes())}:${pad(w.getUTCSeconds())}`,
  };
}

export function tanggalValid(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function tambahHari(tanggal, n) {
  const [y, m, d] = tanggal.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

// Sabtu & Minggu = weekend
export function isWeekend(tanggal) {
  const [y, m, d] = tanggal.split('-').map(Number);
  const g = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return g === 0 || g === 6;
}

export const hourOf = (t) => parseInt(String(t).slice(0, 2), 10);
export const hourStr = (h) => `${pad(h)}:00:00`;
export const jamLabel = (h) => `${pad(h)}.00`;

// Menerima 18, "18", "18:00", "18:00:00" -> 18. Selain jam bulat -> null.
export function parseJam(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 && v <= 24 ? v : null;
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{1,2})(?::(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return null;
  const h = Number(m[1]);
  if ((m[2] && Number(m[2]) !== 0) || (m[3] && Number(m[3]) !== 0)) return null;
  return h >= 0 && h <= 24 ? h : null;
}
