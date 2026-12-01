// Data dummy (bukan data pribadi sungguhan). Nanti diganti oleh database MySQL + skrip seed.
import { addDays, parseISO, toISO, todayISO } from '../lib/format';
import { hitungBiaya, hourStr, kodeBooking, cariBentrok } from '../lib/booking';

export const PASSWORD_DEMO = { admin: 'admin123', petugas: 'petugas123', penyewa: 'penyewa123' };

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stamp = (iso, h, m = 0) => `${iso}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;

export function buildSeed() {
  const T = todayISO();
  // Sabtu terdekat (hari ini jika Sabtu) -> sama dengan contoh di wireframe
  const gT = parseISO(T).getDay();
  const SAT = addDays(T, (6 - gT + 7) % 7);

  const users = [
    { id: 1, nama: 'Arif Rahman', username: 'arifrahman', password: PASSWORD_DEMO.admin, role: 'admin', no_hp: '081200000001', status: 'aktif', created_at: stamp(addDays(T, -120), 9) },
    { id: 2, nama: 'Dina Putri', username: 'dinaputri', password: PASSWORD_DEMO.petugas, role: 'petugas', no_hp: '081200000002', status: 'aktif', created_at: stamp(addDays(T, -110), 9) },
    { id: 3, nama: 'Raka Pratama', username: 'rakapratama', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081234567890', status: 'aktif', created_at: stamp(addDays(T, -26), 9) },
    { id: 4, nama: 'Andi Saputra', username: 'andisaputra', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081200000004', status: 'aktif', created_at: stamp(addDays(T, -60), 9) },
    { id: 5, nama: 'Nadia Putri', username: 'nadiaputri', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081200000005', status: 'aktif', created_at: stamp(addDays(T, -58), 9) },
    { id: 6, nama: 'Budi Santoso', username: 'budisantoso', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081200000006', status: 'aktif', created_at: stamp(addDays(T, -55), 9) },
    { id: 7, nama: 'Sari Wijaya', username: 'sariwijaya', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081200000007', status: 'aktif', created_at: stamp(addDays(T, -50), 9) },
    { id: 8, nama: 'Dimas Akbar', username: 'dimasakbar', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081200000008', status: 'aktif', created_at: stamp(addDays(T, -45), 9) },
    { id: 9, nama: 'Fajar Hidayat', username: 'fajarhidayat', password: PASSWORD_DEMO.penyewa, role: 'penyewa', no_hp: '081200000009', status: 'aktif', created_at: stamp(addDays(T, -40), 9) },
  ];

  const jenis = ['Sepak bola', 'Mini soccer', 'Futsal', 'Voli', 'Tennis', 'Padel', 'Badminton'].map((nama, i) => ({
    id: i + 1, nama, status: 'aktif',
  }));

  const mk = (id, nama, jenis_id, gambar, fasilitas, deskripsi, status = 'aktif') => ({
    id, nama, jenis_id, gambar: `/images/${gambar}.jpg`, jam_buka: hourStr(7), jam_tutup: hourStr(23),
    jam_mulai_lampu: hourStr(18), status, fasilitas, deskripsi,
  });
  const lapangan = [
    mk(1, 'Stadion Utama', 1, 'stadion-utama', 'Outdoor, Rumput sintetis, Lampu', 'Lapangan sepak bola outdoor dengan rumput sintetis, lampu malam, tribun kecil, dan area parkir.'),
    mk(2, 'Mini Soccer A', 2, 'mini-soccer-a', 'Outdoor, Rumput sintetis, Lampu', 'Lapangan outdoor dengan rumput sintetis premium, lampu malam, ruang ganti, dan area parkir.'),
    mk(3, 'Futsal Indoor A', 3, 'futsal-indoor-a', 'Indoor, Lantai sintetis, Lampu', 'Lapangan futsal indoor dengan lantai sintetis, ruang ganti, dan kantin.'),
    mk(4, 'Voli Arena', 4, 'voli-arena', 'Indoor, Lantai kayu, Lampu', 'Arena voli indoor berlantai kayu. Sedang dalam perawatan lantai.', 'perawatan'),
    mk(5, 'Tennis Court A', 5, 'tennis-court-a', 'Outdoor, Hard court, Lampu', 'Lapangan tenis outdoor hard court dengan lampu malam dan tempat duduk.'),
    mk(6, 'Padel Court A', 6, 'padel-court-a', 'Outdoor, Dinding kaca, Lampu', 'Lapangan padel dengan dinding kaca, lampu malam, dan area tunggu.'),
    mk(7, 'Badminton Hall A', 7, 'badminton-hall-a', 'Indoor, Karpet vinyl, Lampu', 'Gedung bulu tangkis dengan karpet vinyl standar turnamen.'),
  ];

  // [weekday siang, weekday malam, weekend siang, weekend malam] dalam ribuan rupiah
  const harga = {
    1: [300, 375, 350, 425], 2: [200, 250, 250, 300], 3: [120, 150, 150, 180], 4: [80, 100, 100, 120],
    5: [100, 125, 125, 150], 6: [180, 225, 225, 270], 7: [50, 65, 65, 80],
  };
  const tarif = [];
  let tid = 1;
  lapangan.forEach((l) => {
    const [a, b, c, d] = harga[l.id];
    [['weekday', 0, a], ['weekday', 1, b], ['weekend', 0, c], ['weekend', 1, d]].forEach(([tipe, lampu, k]) =>
      tarif.push({ id: tid++, lapangan_id: l.id, tipe_hari: tipe, pakai_lampu: lampu, harga_per_jam: k * 1000 })
    );
  });

  const bookings = [];
  const audit = [];
  let seq = 0;
  const lapById = (id) => lapangan.find((l) => l.id === id);
  const userById = (id) => users.find((u) => u.id === id);

  const addAudit = (user_id, aksi, booking_id, keterangan, waktu) =>
    audit.push({ id: audit.length + 1, user_id, aksi, booking_id, keterangan, waktu });

  // Membuat booking + jejak audit (status akhir menentukan aksi yang tercatat)
  function tambah({ user, lap, tanggal, mulai, selesai, status, createdAt, petugas = 2, metode = 'Tunai di loket' }) {
    const l = lapById(lap);
    if (cariBentrok(bookings, { lapangan_id: lap, tanggal, mulaiH: mulai, selesaiH: selesai })) return null;
    const hasil = hitungBiaya(tarif, l, tanggal, mulai, selesai);
    seq += 1;
    const b = {
      id: bookings.length + 1, kode: kodeBooking(tanggal, seq), user_id: user, lapangan_id: lap, tanggal,
      jam_mulai: hourStr(mulai), jam_selesai: hourStr(selesai), durasi_jam: hasil.durasi, total_biaya: hasil.total,
      status, created_at: createdAt, dibuat_oleh: user, metode_bayar: status === 'menunggu_pembayaran' || status === 'dibatalkan' ? null : metode,
    };
    bookings.push(b);
    addAudit(user, 'booking', b.id, `Membuat booking ${l.nama}`, createdAt);
    const jamBuat = parseInt(createdAt.slice(11, 13), 10);
    if (status === 'dikonfirmasi' || status === 'selesai')
      addAudit(petugas, 'bayar', b.id, `Konfirmasi pembayaran Rp${String(b.total_biaya).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`, stamp(createdAt.slice(0, 10), Math.min(jamBuat + 1, 22), 15));
    if (status === 'selesai') addAudit(petugas, 'selesai', b.id, 'Menandai booking selesai', stamp(tanggal, Math.min(selesai, 23), 5));
    if (status === 'dibatalkan') addAudit(user, 'batal', b.id, 'Membatalkan booking', stamp(createdAt.slice(0, 10), Math.min(jamBuat + 2, 23), 0));
    return b;
  }

  // ---- Data yang mengikuti contoh di wireframe -----------------------------
  // Slot terisi di Mini Soccer A pada hari Sabtu terdekat
  tambah({ user: 4, lap: 2, tanggal: SAT, mulai: 9, selesai: 11, status: 'dikonfirmasi', createdAt: stamp(addDays(T, -2), 14) });
  tambah({ user: 5, lap: 2, tanggal: SAT, mulai: 12, selesai: 13, status: 'menunggu_pembayaran', createdAt: stamp(addDays(T, -1), 9) });
  tambah({ user: 6, lap: 2, tanggal: SAT, mulai: 16, selesai: 18, status: 'dikonfirmasi', createdAt: stamp(addDays(T, -1), 11) });
  tambah({ user: 7, lap: 2, tanggal: SAT, mulai: 21, selesai: 22, status: 'dikonfirmasi', createdAt: stamp(addDays(T, -1), 12) });
  // Riwayat Raka Pratama
  tambah({ user: 3, lap: 2, tanggal: SAT, mulai: 18, selesai: 20, status: 'menunggu_pembayaran', createdAt: stamp(addDays(T, -1), 10, 30) });
  tambah({ user: 3, lap: 7, tanggal: T, mulai: 8, selesai: 10, status: 'dikonfirmasi', createdAt: stamp(addDays(T, -2), 16) });
  tambah({ user: 3, lap: 3, tanggal: addDays(T, -3), mulai: 19, selesai: 21, status: 'selesai', createdAt: stamp(addDays(T, -5), 13) });
  tambah({ user: 3, lap: 5, tanggal: addDays(T, -7), mulai: 9, selesai: 10, status: 'dibatalkan', createdAt: stamp(addDays(T, -9), 10) });
  // Booking kemarin (seperti dashboard petugas)
  const Y = addDays(T, -1);
  tambah({ user: 4, lap: 3, tanggal: Y, mulai: 8, selesai: 10, status: 'dikonfirmasi', createdAt: stamp(addDays(T, -3), 9) });
  tambah({ user: 5, lap: 6, tanggal: Y, mulai: 16, selesai: 18, status: 'dikonfirmasi', createdAt: stamp(addDays(T, -3), 10) });
  tambah({ user: 6, lap: 7, tanggal: Y, mulai: 7, selesai: 9, status: 'selesai', createdAt: stamp(addDays(T, -3), 11) });
  tambah({ user: 7, lap: 5, tanggal: Y, mulai: 9, selesai: 10, status: 'selesai', createdAt: stamp(addDays(T, -3), 12) });
  tambah({ user: 8, lap: 4, tanggal: Y, mulai: 10, selesai: 12, status: 'dibatalkan', createdAt: stamp(addDays(T, -3), 13) });

  // ---- Data historis sintetis (untuk rekap & dashboard admin) ---------------
  const rnd = mulberry32(2026);
  // Raka (id 3) dikecualikan agar riwayatnya sama dengan wireframe
  const penyewaIds = users.filter((u) => u.role === 'penyewa' && u.id !== 3).map((u) => u.id);
  for (let off = -62; off <= -2; off++) {
    const tgl = addDays(T, off);
    const n = 2 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) {
      const lap = 1 + Math.floor(rnd() * 7);
      const dur = 1 + Math.floor(rnd() * 2);
      const mulai = 7 + Math.floor(rnd() * (16 - dur));
      const batal = rnd() < 0.12;
      tambah({
        user: penyewaIds[Math.floor(rnd() * penyewaIds.length)], lap, tanggal: tgl, mulai, selesai: mulai + dur,
        status: batal ? 'dibatalkan' : 'selesai', createdAt: stamp(addDays(tgl, -1 - Math.floor(rnd() * 3)), 8 + Math.floor(rnd() * 10)),
      });
    }
    // jejak login harian
    addAudit(penyewaIds[Math.floor(rnd() * penyewaIds.length)], 'login', null, 'Masuk ke sistem', stamp(tgl, 8, 40));
  }
  // Perubahan data oleh admin
  addAudit(1, 'ubah_data', null, 'Mengubah tarif Mini Soccer A', stamp(Y, 9, 42));
  addAudit(1, 'ubah_data', null, 'Mengubah status Voli Arena: Perawatan', stamp(Y, 9, 0));

  audit.sort((a, b) => (a.waktu < b.waktu ? 1 : a.waktu > b.waktu ? -1 : b.id - a.id));
  audit.forEach((a, i) => (a.id = audit.length - i));

  return { users, jenis, lapangan, tarif, bookings, audit, seq };
}
