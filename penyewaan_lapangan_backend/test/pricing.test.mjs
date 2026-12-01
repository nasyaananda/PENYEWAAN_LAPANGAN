import test from 'node:test';
import assert from 'node:assert/strict';
import { buatSlot, cariBentrok, hitungBiaya, kodeBooking, rentangBentrok, sudahBerakhir, validasiBooking } from '../src/services/pricing.js';
import { isWeekend, parseJam, sekarangWIB, tambahHari, tanggalValid } from '../src/utils/waktu.js';
import { hpValid, likeAman, normalisasiHp, passwordValid, usernameValid } from '../src/utils/validate.js';

const lap = { id: 2, jam_buka: '07:00:00', jam_tutup: '23:00:00', jam_mulai_lampu: '18:00:00', status: 'aktif' };
const tarif = [
  { tipe_hari: 'weekday', pakai_lampu: 0, harga_per_jam: 200000 }, { tipe_hari: 'weekday', pakai_lampu: 1, harga_per_jam: 250000 },
  { tipe_hari: 'weekend', pakai_lampu: 0, harga_per_jam: 250000 }, { tipe_hari: 'weekend', pakai_lampu: 1, harga_per_jam: 300000 },
];
const SABTU = '2026-11-28', JUMAT = '2026-11-27', SENIN = '2026-11-30';
const now = { tanggal: '2026-11-27', jam: 10, stamp: '2026-11-27 10:00:00' };

test('hari: Sabtu & Minggu = weekend', () => {
  assert.equal(isWeekend('2026-11-28'), true);
  assert.equal(isWeekend('2026-11-29'), true);
  assert.equal(isWeekend('2026-11-27'), false);
  assert.equal(isWeekend('2026-11-30'), false);
});

test('biaya: Sabtu malam 18-20 = 2 jam x 300.000 = 600.000 (contoh di wireframe)', () => {
  const r = hitungBiaya(tarif, lap, SABTU, 18, 20);
  assert.equal(r.durasi, 2);
  assert.equal(r.total, 600000);
});

test('biaya: booking melewati jam lampu dihitung per jam (16-20 weekend = 250+250+300+300)', () => {
  assert.equal(hitungBiaya(tarif, lap, SABTU, 16, 20).total, 1100000);
});

test('biaya: weekday siang vs malam', () => {
  assert.equal(hitungBiaya(tarif, lap, JUMAT, 7, 9).total, 400000);
  assert.equal(hitungBiaya(tarif, lap, SENIN, 19, 21).total, 500000);
});

test('biaya: tarif belum diatur (harga 0) -> semuaAdaTarif=false', () => {
  const kosong = tarif.map((t) => ({ ...t, harga_per_jam: 0 }));
  assert.equal(hitungBiaya(kosong, lap, SABTU, 18, 20).semuaAdaTarif, false);
});

test('bentrok: rentang yang tumpang tindih', () => {
  assert.equal(rentangBentrok(8, 10, 9, 11), true);   // irisan sebagian
  assert.equal(rentangBentrok(9, 11, 9, 11), true);   // sama persis
  assert.equal(rentangBentrok(9, 12, 10, 11), true);  // membungkus
  assert.equal(rentangBentrok(10, 11, 9, 12), true);  // terbungkus
});

test('bentrok: rentang yang hanya menempel TIDAK bentrok', () => {
  assert.equal(rentangBentrok(7, 9, 9, 11), false);
  assert.equal(rentangBentrok(11, 12, 9, 11), false);
});

test('bentrok: booking dibatalkan tidak memblokir slot', () => {
  const rows = [
    { jam_mulai: '09:00:00', jam_selesai: '11:00:00', status: 'dikonfirmasi' },
    { jam_mulai: '12:00:00', jam_selesai: '13:00:00', status: 'dibatalkan' },
  ];
  assert.ok(cariBentrok(rows, 10, 12));
  assert.equal(cariBentrok(rows, 12, 13), null);
  assert.equal(cariBentrok(rows, 11, 12), null);
});

test('validasi booking', () => {
  const v = (o) => validasiBooking({ lapangan: lap, tanggal: SABTU, mulaiH: 18, selesaiH: 20, now, ...o });
  assert.equal(v({}), null);
  assert.match(v({ selesaiH: 18 }), /lebih besar/);
  assert.match(v({ selesaiH: 17 }), /lebih besar/);
  assert.match(v({ mulaiH: 5, selesaiH: 8 }), /operasional/);
  assert.match(v({ mulaiH: 22, selesaiH: 24 }), /operasional/);
  assert.match(v({ tanggal: '2026-11-26' }), /sudah lewat/);
  assert.match(v({ tanggal: '2026-11-27', mulaiH: 9, selesaiH: 11 }), /Jam mulai sudah lewat/);
  assert.equal(v({ tanggal: '2026-11-27', mulaiH: 10, selesaiH: 12 }), null);
  assert.match(v({ lapangan: { ...lap, status: 'perawatan' } }), /perawatan/);
  assert.match(v({ lapangan: undefined }), /tidak ditemukan/);
  assert.match(v({ tanggal: '2027-12-01' }), /maksimal/);
});

test('slot per jam: free / busy / past', () => {
  const rows = [{ jam_mulai: '09:00:00', jam_selesai: '11:00:00', status: 'dikonfirmasi' }];
  const s = buatSlot(lap, '2026-11-27', rows, now); // hari ini jam 10
  assert.equal(s.length, 16);
  assert.equal(s.find((x) => x.jam === 9).status, 'busy');
  assert.equal(s.find((x) => x.jam === 7).status, 'past');
  assert.equal(s.find((x) => x.jam === 12).status, 'free');
  // buatSlot menerima booking yang sudah difilter per tanggal oleh query SQL; hari lain tanpa booking => semua kosong
  assert.ok(buatSlot(lap, SABTU, [], now).every((x) => x.status === 'free'));
  assert.ok(buatSlot(lap, '2026-11-26', [], now).every((x) => x.status === 'past'));
});

test('tandai selesai hanya setelah waktu bermain berakhir', () => {
  const b = { tanggal: '2026-11-27', jam_selesai: '10:00:00' };
  assert.equal(sudahBerakhir(b, { tanggal: '2026-11-27', jam: 9 }), false);
  assert.equal(sudahBerakhir(b, { tanggal: '2026-11-27', jam: 10 }), true);
  assert.equal(sudahBerakhir(b, { tanggal: '2026-11-28', jam: 1 }), true);
});

test('kode booking & parse jam & tanggal', () => {
  assert.equal(kodeBooking('2026-11-28', 14), 'LPG-261128-014');
  assert.equal(parseJam(18), 18); assert.equal(parseJam('18:00'), 18); assert.equal(parseJam('07:00:00'), 7);
  assert.equal(parseJam('18:30'), null); assert.equal(parseJam(18.5), null); assert.equal(parseJam('abc'), null);
  assert.equal(parseJam(25), null); assert.equal(parseJam(null), null);
  assert.equal(tanggalValid('2026-02-29'), false); assert.equal(tanggalValid('2026-11-28'), true);
  assert.equal(tanggalValid('28-11-2026'), false); assert.equal(tanggalValid(20261128), false);
  assert.equal(tambahHari('2026-12-31', 1), '2027-01-01');
});

test('waktu WIB tidak bergantung zona waktu server', () => {
  const w = sekarangWIB(new Date('2026-11-27T20:30:00Z')); // 03:30 WIB hari berikutnya
  assert.equal(w.tanggal, '2026-11-28');
  assert.equal(w.jam, 3);
});

test('validasi input', () => {
  assert.ok(usernameValid('raka.pratama')); assert.ok(!usernameValid('ab')); assert.ok(!usernameValid("a'; DROP TABLE users;--"));
  assert.ok(hpValid('0812 3456 7890')); assert.ok(hpValid('+6281234567890')); assert.ok(!hpValid('12345')); assert.ok(!hpValid(null));
  assert.equal(normalisasiHp('+62 812-3456-7890'), '081234567890'); assert.ok(normalisasiHp('+62812345678901').length <= 15);
  assert.ok(passwordValid('12345678')); assert.ok(!passwordValid('1234567')); assert.ok(!passwordValid('x'.repeat(73))); assert.ok(!passwordValid(12345678));
  assert.equal(likeAman('50%_a\\b'), '%50\\%\\_a\\\\b%');
});
