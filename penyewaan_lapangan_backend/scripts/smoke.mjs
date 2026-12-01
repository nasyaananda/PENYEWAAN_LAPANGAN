// Uji otomatis terhadap API yang SEDANG BERJALAN. Prasyarat: server hidup + `npm run seed`.
//   npm run smoke            (default http://localhost:5000)
//   API=http://localhost:5000 node scripts/smoke.mjs
const API = process.env.API || 'http://localhost:5000';
let gagal = 0;
const cek = (nama, kondisi, info = '') => { if (!kondisi) gagal++; console.log(`${kondisi ? 'PASS' : 'FAIL'}  ${nama}${info ? '  → ' + info : ''}`); };

async function req(method, path, { token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : null;
  return { status: res.status, data, type };
}
const login = async (username, password) => (await req('POST', '/api/auth/login', { body: { username, password } }));

// Sabtu terdekat + 7 hari (slot di sana masih kosong setelah seed), dalam WIB
const w = new Date(Date.now() + 7 * 3600e3);
const pad = (n) => String(n).padStart(2, '0');
const addDays = (d, n) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n)); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; };
const SABTU = addDays(w, ((6 - w.getUTCDay() + 7) % 7) || 7);
const SABTU2 = addDays(new Date(`${SABTU}T00:00:00Z`), 7);

let r = await req('GET', '/api/health');
cek('server hidup', r.status === 200);

r = await req('GET', '/api/booking');
cek('tanpa token -> 401', r.status === 401);

r = await login('rakapratama', 'salah');
cek('login password salah -> 401', r.status === 401, r.data?.message);
r = await login('tidakada', 'penyewa123');
cek('login username tidak ada -> 401 (pesan sama)', r.status === 401);

r = await login('rakapratama', 'penyewa123');
cek('login penyewa', r.status === 200 && r.data?.token);
const penyewa = r.data.token;
cek('password tidak ikut dikirim', !JSON.stringify(r.data).includes('password'));

r = await req('GET', '/api/lapangan');
cek('katalog lapangan (publik)', r.status === 200 && r.data.data.length >= 7);
const mini = r.data.data.find((l) => l.nama === 'Mini Soccer A');

// --- jadwal bentrok ---
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU, jam_mulai: 9, jam_selesai: 10 } });
cek('booking di slot terisi (09-10) ditolak 409', r.status === 409, r.data?.message);
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU, jam_mulai: 20, jam_selesai: 18 } });
cek('jam selesai < jam mulai ditolak 422', r.status === 422, r.data?.message);
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU, jam_mulai: 5, jam_selesai: 7 } });
cek('di luar jam operasional ditolak 422', r.status === 422);
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: '2020-01-01', jam_mulai: 9, jam_selesai: 10 } });
cek('tanggal lampau ditolak 422', r.status === 422);
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: 4, tanggal: SABTU2, jam_mulai: 9, jam_selesai: 10 } });
cek('lapangan perawatan ditolak 422', r.status === 422, r.data?.message);
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: "1; DROP TABLE users", tanggal: SABTU2, jam_mulai: 9, jam_selesai: 10 } });
cek('input aneh ditolak 400', r.status === 400);

r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU2, jam_mulai: 18, jam_selesai: 20, total_biaya: 1 } });
cek('booking sah dibuat 201', r.status === 201, r.data?.data?.kode);
cek('total dihitung server (600000), field total_biaya dari klien diabaikan', r.data?.data?.total_biaya === 600000, String(r.data?.data?.total_biaya));
cek('status awal menunggu_pembayaran', r.data?.data?.status === 'menunggu_pembayaran');
const bk = r.data.data;

r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU2, jam_mulai: 19, jam_selesai: 21 } });
cek('booking beririsan dengan yang baru dibuat ditolak 409', r.status === 409);

// --- dua permintaan BERSAMAAN untuk slot yang sama: hanya satu boleh lolos ---
const [a, b] = await Promise.all([1, 2].map(() =>
  req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU2, jam_mulai: 10, jam_selesai: 12 } })));
const kode = [a.status, b.status].sort().join(',');
cek('dua booking bersamaan di slot sama: satu 201, satu 409', kode === '201,409', kode);

// --- hak akses ---
r = await req('PATCH', `/api/booking/${bk.id}/bayar`, { token: penyewa, body: {} });
cek('penyewa tidak boleh konfirmasi bayar (403)', r.status === 403);
r = await req('GET', '/api/admin/users', { token: penyewa });
cek('penyewa tidak boleh akses admin (403)', r.status === 403);
r = await req('GET', '/api/booking/1', { token: penyewa });
cek('penyewa tidak bisa lihat booking orang lain (404)', r.status === 404, `status ${r.status}`); // booking #1 milik penyewa lain

r = await req('PATCH', `/api/booking/${bk.id}/batal`, { token: penyewa });
cek('penyewa batalkan booking sendiri', r.status === 200 && r.data?.data?.status === 'dibatalkan');
r = await req('PATCH', `/api/booking/${bk.id}/batal`, { token: penyewa });
cek('batal dua kali ditolak 409', r.status === 409);
r = await req('POST', '/api/booking', { token: penyewa, body: { lapangan_id: mini.id, tanggal: SABTU2, jam_mulai: 18, jam_selesai: 20 } });
cek('slot yang dibatalkan bisa dipesan lagi', r.status === 201);

// --- petugas ---
r = await login('dinaputri', 'petugas123');
const petugas = r.data.token;
r = await req('GET', '/api/booking?limit=2&page=1&sort=tanggal&order=asc', { token: petugas });
cek('daftar booking dipaginasi (LIMIT)', r.status === 200 && r.data.data.length <= 2 && r.data.meta.total >= 2, JSON.stringify(r.data.meta));
r = await req('GET', '/api/booking?search=Raka', { token: petugas });
cek('pencarian di sisi server', r.status === 200 && r.data.data.every((x) => x.penyewa_nama.includes('Raka')));
r = await req('GET', "/api/booking?sort=id;DROP TABLE users&status=x", { token: petugas });
cek('status tidak valid ditolak 400', r.status === 400);

r = await req('GET', '/api/penyewa?search=raka', { token: petugas });
const raka = r.data.data[0];
r = await req('POST', '/api/booking', { token: petugas, body: { lapangan_id: mini.id, tanggal: SABTU2, jam_mulai: 14, jam_selesai: 15, penyewa_id: raka.id } });
cek('petugas buat booking atas nama penyewa', r.status === 201 && r.data.data.user_id === raka.id && r.data.data.dibuat_oleh_role === 'petugas');
const bp = r.data.data;
r = await req('PATCH', `/api/booking/${bp.id}/bayar`, { token: petugas, body: { metode: 'QRIS' } });
cek('petugas konfirmasi pembayaran', r.status === 200 && r.data.data.status === 'dikonfirmasi');
r = await req('PATCH', `/api/booking/${bp.id}/bayar`, { token: petugas, body: {} });
cek('konfirmasi dua kali ditolak 409', r.status === 409);
r = await req('PATCH', `/api/booking/${bp.id}/selesai`, { token: petugas });
cek('tandai selesai sebelum waktu bermain ditolak 409', r.status === 409, r.data?.message);
r = await req('GET', `/api/booking/${bp.id}/riwayat`, { token: petugas });
cek('riwayat aktivitas booking', r.status === 200 && r.data.data.length >= 2);
r = await req('GET', '/api/admin/rekap?dari=2026-01-01&sampai=2026-12-31', { token: petugas });
cek('petugas tidak boleh akses rekap (403)', r.status === 403);

// --- admin ---
r = await login('arifrahman', 'admin123');
const admin = r.data.token;
r = await req('POST', '/api/booking', { token: admin, body: { lapangan_id: mini.id, tanggal: SABTU2, jam_mulai: 16, jam_selesai: 17 } });
cek('admin tidak boleh membuat booking (403)', r.status === 403);
r = await req('GET', '/api/admin/dashboard', { token: admin });
cek('dashboard admin', r.status === 200 && r.data.data.pendapatan_per_minggu.length === 4);
r = await req('GET', `/api/admin/rekap?dari=2020-01-01&sampai=${SABTU2}`, { token: admin });
cek('rekap pendapatan per lapangan', r.status === 200 && r.data.data.baris.length >= 7);
r = await req('GET', `/api/admin/rekap?dari=${SABTU2}&sampai=2020-01-01`, { token: admin });
cek('rentang tanggal terbalik ditolak 400', r.status === 400);
r = await req('GET', `/api/admin/rekap/export?dari=2020-01-01&sampai=${SABTU2}`, { token: admin });
cek('ekspor Excel (.xlsx)', r.status === 200 && r.type.includes('spreadsheetml'));
r = await req('GET', '/api/admin/audit?aksi=ekspor&limit=5', { token: admin });
cek('ekspor tercatat di audit log', r.status === 200 && r.data.data.length >= 1);
r = await req('GET', '/api/admin/audit?limit=3', { token: admin });
cek('audit log dipaginasi', r.status === 200 && r.data.data.length <= 3 && r.data.meta.total > 3);
r = await req('DELETE', '/api/admin/jenis/2', { token: admin });
cek('hapus jenis yang dipakai lapangan ditolak 409', r.status === 409);
r = await req('DELETE', `/api/admin/lapangan/${mini.id}`, { token: admin });
cek('hapus lapangan yang punya booking ditolak 409', r.status === 409);
r = await req('PUT', `/api/admin/tarif/${mini.id}`, { token: admin, body: { weekday_siang: 0, weekday_malam: 1, weekend_siang: 1, weekend_malam: 1 } });
cek('tarif 0 ditolak 400', r.status === 400);
r = await req('POST', '/api/auth/register', { body: { nama: 'Uji', username: 'ujicoba' + Date.now() % 100000, password: 'rahasia123', no_hp: '081234500000', role: 'admin' } });
cek('registrasi publik selalu jadi penyewa (role dari klien diabaikan)', r.status === 201 && r.data.user.role === 'penyewa');

console.log(gagal ? `\n${gagal} pemeriksaan GAGAL` : '\nSemua pemeriksaan lulus');
process.exit(gagal ? 1 : 0);
