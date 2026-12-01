export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const pad = (n) => String(n).padStart(2, '0');

export const rupiah = (n) =>
  'Rp' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Tanggal disimpan sebagai string 'YYYY-MM-DD' (sama dengan tipe DATE di MySQL)
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const todayISO = () => toISO(new Date());
export const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const nowStamp = (d = new Date()) =>
  `${toISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export const tanggalPanjang = (iso) => {
  const d = parseISO(iso);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};
export const tanggalPendek = (iso) => {
  const d = parseISO(iso);
  return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
};
export const tanggalSingkat = (iso) => {
  const d = parseISO(iso);
  return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]}`;
};
export const tanggalHari = (iso) => `${HARI[parseISO(iso).getDay()]}, ${tanggalPanjang(iso)}`;
export const bulanTahun = (iso) => {
  const d = parseISO(iso);
  return `${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

// '18:00:00' -> '18.00'
export const jam = (t) => `${String(t).slice(0, 2)}.${String(t).slice(3, 5)}`;
export const rentangJam = (a, b) => `${jam(a)}–${jam(b)}`;

// Timestamp 'YYYY-MM-DDTHH:MM:SS'
export const jamDariStamp = (ts) => `${String(ts).slice(11, 13)}.${String(ts).slice(14, 16)}`;
export const waktuLog = (ts) => `${tanggalSingkat(ts)} · ${jamDariStamp(ts)}`;
export const waktuPanjang = (ts) => `${tanggalPanjang(ts)}, ${jamDariStamp(ts)} WIB`;

export const desimalKoma = (n, digit = 2) =>
  Number(n).toFixed(digit).replace(/\.?0+$/, '').replace('.', ',');
