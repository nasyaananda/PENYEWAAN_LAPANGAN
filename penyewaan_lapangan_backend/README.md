# penyewaan_lapangan_backend

Backend **Express + Node.js + MySQL** untuk aplikasi LAPANGIN. Pasangan dari `penyewaan_lapangan_frontend`.

## Persyaratan
Node.js 18+ dan MySQL 8.0.16+ (MariaDB 10.5+ juga umumnya bisa).

## Menjalankan
```bash
cd penyewaan_lapangan_backend
npm install
cp .env.example .env        # lalu isi DB_USER, DB_PASSWORD, dan JWT_SECRET
mysql -u root -p < database/skema.sql     # membuat database `sewa` + 6 tabel
npm run seed                # data dummy (akun, 7 jenis, 7 lapangan, tarif, contoh booking)
npm run dev                 # http://localhost:5000
```
Membuat `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

| Perintah | Fungsi |
|---|---|
| `npm test` | 14 unit test logika murni (biaya, bentrok, validasi) — tidak perlu database |
| `npm run smoke` | ±50 pemeriksaan ke API yang sedang jalan (butuh server + seed) |
| `npm run seed` | **mengosongkan semua tabel**, lalu mengisi data dummy |

Akun dummy: `arifrahman / admin123` (admin) · `dinaputri / petugas123` (petugas) · `rakapratama / penyewa123` (penyewa, dan 5 penyewa lain).

## Struktur (pemisahan route · controller · koneksi database)
```
database/   skema.sql  seed.js
src/
  server.js  app.js              titik masuk & konfigurasi Express
  config/    env.js  db.js       variabel lingkungan; koneksi MySQL + helper transaksi
  routes/    index.js            peta URL → controller + pembatasan role
  controllers/                   auth, public, booking, master (jenis/lapangan/tarif), user, laporan
  services/  pricing.js          ★ hitung biaya + cek bentrok + validasi (fungsi murni, diuji)
             bookingService.js   ★ transaksi pembuatan booking & perubahan status
             audit.js
  middleware/ auth.js (JWT + role) · error.js · upload.js (multer + cek isi file)
  utils/     validate.js  waktu.js
test/ scripts/ docs/API.md
```

## Kesesuaian dengan soal
| Poin soal | Di mana |
|---|---|
| MySQL, 6 tabel sesuai Gambar Kerja, tanpa tabel tambahan, `skema.sql` | `database/skema.sql` (kolom tambahan ditandai `-- +`) |
| Tiga privilege (penyewa/petugas/admin) | `middleware/auth.js` + `routes/index.js` |
| Password di-hash, seed (≥2 penyewa, 1 petugas, 1 admin, ≥3 lapangan, 7 jenis) | bcrypt di `authController`; `database/seed.js` |
| Satu lapangan tidak boleh dobel booking | `bookingService.buatBooking` + `pricing.cariBentrok` |
| Tarif weekday/weekend × siang/malam, total otomatis | `pricing.hitungBiaya` |
| Penyewa batal hanya saat `menunggu_pembayaran`; petugas konfirmasi/batal/selesai | `bookingService` (`batalkanBooking`, `konfirmasiBayar`, `tandaiSelesai`) |
| Rekap per lapangan + ekspor Excel | `laporanController.rekap`, `.ekspor` (xlsx) |
| Audit log (login, booking, bayar, batal, ekspor) | `services/audit.js`, dipanggil di dalam transaksi aksi |
| Daftar booking & audit log pakai `LIMIT` | `daftarBooking`, `auditLog` (+ search, sort, pagination di server = nilai tambahan) |
| Upload gambar lapangan oleh admin | `middleware/upload.js` + `masterController` |

## Bagaimana bentrok dicegah (untuk presentasi 7c)
1. Semua langkah ada dalam **satu transaksi** (`dalamTransaksi`).
2. Baris `lapangan` dikunci (`SELECT ... FOR UPDATE`). Dua permintaan bersamaan untuk lapangan yang sama jadi **antre**, sehingga yang kedua pasti melihat booking dari yang pertama.
3. Booking aktif (selain `dibatalkan`) pada lapangan + tanggal itu diambil, lalu dicek: dua rentang bentrok bila `mulai_baru < selesai_lama` **dan** `selesai_baru > mulai_lama`. Rentang yang hanya menempel (09–11 lalu 11–12) tidak bentrok.
4. Total biaya dihitung dari tabel `tarif` **di server**; angka dari browser diabaikan.

## Keamanan yang diterapkan
- Semua query berparameter (tidak ada penggabungan string dari input); kolom `ORDER BY` dari daftar putih.
- Password bcrypt (cost 10), batas 72 byte; pesan login sama untuk username salah / password salah; rate limit login.
- JWT HS256 berumur 8 jam; user dimuat ulang dari DB di tiap request (akun yang dinonaktifkan langsung tertolak).
- Role pendaftaran publik dipaksa `penyewa`. Penyewa tidak bisa melihat booking orang lain (404).
- Upload: hanya JPG/PNG ≤ 5 MB, nama file diacak, isi file diperiksa (magic bytes), file dibuang bila validasi gagal.
- `helmet`, CORS dibatasi ke `CORS_ORIGIN`, body JSON maks. 100 KB, error 500 tidak membocorkan detail.
- Ekspor Excel menetralkan sel yang diawali `= + - @` (formula injection).

## Catatan jujur
Kode ini ditulis dan diuji tanpa MySQL (lingkungan pengembangnya tidak punya akses jaringan/database). Yang **sudah** diuji: seluruh logika murni (`npm test`, 14 lulus), sintaks semua file, dan kelengkapan import. Yang **belum** pernah dijalankan: query SQL terhadap MySQL asli dan alur HTTP. Jalankan `npm run smoke` setelah setup; jika ada yang gagal, kirimkan keluarannya agar bisa diperbaiki.

## Langkah berikutnya
Sambungkan frontend: ganti isi `src/store/AppStore.jsx` agar memanggil API ini (`fetch('/api/...')` dengan header Bearer). Proxy `/api` di `vite.config.js` sudah menunjuk ke `localhost:5000`; tambahkan proxy `/uploads` untuk gambar.
