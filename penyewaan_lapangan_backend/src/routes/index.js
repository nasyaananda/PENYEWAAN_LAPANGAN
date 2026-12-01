import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, requireRole } from '../middleware/auth.js';
import { unggahGambar } from '../middleware/upload.js';
import * as auth from '../controllers/authController.js';
import * as pub from '../controllers/publicController.js';
import * as booking from '../controllers/bookingController.js';
import * as master from '../controllers/masterController.js';
import * as user from '../controllers/userController.js';
import * as laporan from '../controllers/laporanController.js';

const router = Router();

// Batasi percobaan login/daftar untuk memperlambat tebak-tebakan password.
const batasLogin = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
});

// ---------- Autentikasi ----------
router.post('/auth/register', batasLogin, auth.register);
router.post('/auth/login', batasLogin, auth.login);
router.get('/auth/me', authenticate, auth.me);
router.put('/auth/profile', authenticate, auth.ubahProfil);

// ---------- Publik (katalog di beranda) ----------
router.get('/jenis', pub.daftarJenis);
router.get('/lapangan', pub.daftarLapangan);
router.get('/lapangan/:id', pub.detailLapangan);

// ---------- Penyewa & Petugas ----------
const penyewaPetugas = [authenticate, requireRole('penyewa', 'petugas')];
const petugasSaja = [authenticate, requireRole('petugas')];
router.get('/jadwal', ...penyewaPetugas, pub.jadwal);
router.get('/penyewa', ...petugasSaja, pub.cariPenyewa);

router.post('/booking', ...penyewaPetugas, booking.buat);
router.get('/booking', ...penyewaPetugas, booking.daftar);
router.get('/booking/ringkasan', ...petugasSaja, booking.ringkasan);   // harus sebelum /booking/:id
router.get('/booking/:id', ...penyewaPetugas, booking.detail);
router.get('/booking/:id/riwayat', ...petugasSaja, booking.riwayat);
router.patch('/booking/:id/batal', ...penyewaPetugas, booking.batal);
router.patch('/booking/:id/bayar', ...petugasSaja, booking.bayar);
router.patch('/booking/:id/selesai', ...petugasSaja, booking.selesai);

// ---------- Admin ----------
const admin = Router();
admin.use(authenticate, requireRole('admin'));

admin.get('/dashboard', laporan.dashboard);

admin.get('/jenis', master.daftarJenisAdmin);
admin.post('/jenis', master.buatJenis);
admin.put('/jenis/:id', master.ubahJenis);
admin.delete('/jenis/:id', master.hapusJenis);

admin.post('/lapangan', unggahGambar, master.buatLapangan);       // multipart/form-data (field "gambar")
admin.put('/lapangan/:id', unggahGambar, master.ubahLapangan);
admin.delete('/lapangan/:id', master.hapusLapangan);

admin.get('/tarif', master.daftarTarif);
admin.get('/tarif/:lapanganId', master.detailTarif);
admin.put('/tarif/:lapanganId', master.simpanTarif);

admin.get('/users', user.daftar);
admin.post('/users', user.buat);
admin.get('/users/:id', user.detail);
admin.put('/users/:id', user.ubah);
admin.delete('/users/:id', user.hapus);

admin.get('/rekap', laporan.rekap);
admin.get('/rekap/export', laporan.ekspor);
admin.get('/audit', laporan.auditLog);

router.use('/admin', admin);
export default router;
