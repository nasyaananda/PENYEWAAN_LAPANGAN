# penyewaan_lapangan_frontend — LAPANGIN

Tahap 1: **frontend** (React + Vite). Backend Express + MySQL dibuat di tahap berikutnya.

## Menjalankan
```bash
cd penyewaan_lapangan_frontend
npm install
npm run dev        # buka http://localhost:5173
```

## Akun demo (data dummy)
| Role    | Username      | Password     |
|---------|---------------|--------------|
| Penyewa | rakapratama   | penyewa123   |
| Petugas | dinaputri     | petugas123   |
| Admin   | arifrahman    | admin123     |

Data disimpan sementara di `localStorage` browser. Tombol **Reset data demo** ada di halaman login (bagian "Akun demo").

## Struktur
```
penyewaan_lapangan_frontend/
  public/images/        foto lapangan (placeholder dari wireframe, ganti dengan fotomu)
  src/
    App.jsx             daftar route per role
    layouts/            PenyewaLayout (menu atas), PanelLayout (sidebar petugas/admin), Guards (akses per role)
    pages/auth|penyewa|petugas|admin/
    components/         ui, SlotGrid, BookingForm, BookingParts (tabel, bukti, modal batal), Icon
    lib/booking.js      ★ KODE KUNCI: cek jadwal bentrok + hitung total biaya + validasi
    lib/laporan.js      rekap pendapatan, ekspor
    store/AppStore.jsx  pengganti backend sementara (semua aksi: login, booking, bayar, batal, CRUD admin)
    data/seed.js        data dummy (3 role, 7 jenis, 7 lapangan, tarif, booking, audit log)
```

## Hak akses (sesuai tabel di soal)
- **Penyewa**: daftar, login, lihat jadwal, booking, riwayat, batalkan booking sendiri (hanya `menunggu_pembayaran`), bukti booking.
- **Petugas**: jadwal, booking atas nama penyewa, daftar booking, konfirmasi bayar, batalkan, tandai selesai, cetak bukti.
- **Admin**: jenis lapangan, lapangan (+ gambar), tarif, pengguna, rekap pendapatan + ekspor, audit log.

## Aturan bisnis yang sudah ada di frontend (HARUS diulang di backend)
- Bentrok: dua booking aktif pada lapangan + tanggal yang sama bentrok jika `mulai_baru < selesai_lama` **dan** `selesai_baru > mulai_lama`. Booking `dibatalkan` tidak memblokir slot.
- Total biaya = jumlah tarif **per jam**: jam `>= jam_mulai_lampu` memakai tarif malam, selain itu tarif siang; Sabtu/Minggu memakai tarif weekend.
- Status awal `menunggu_pembayaran` → `dikonfirmasi` → `selesai`; `dibatalkan` dari status menunggu/dikonfirmasi.

## Catatan untuk tahap backend
- Ganti isi fungsi di `store/AppStore.jsx` dengan `fetch('/api/...')` (proxy `/api` → `localhost:5000` sudah diset di `vite.config.js`). Nama fungsi sengaja mengikuti nama aksi backend.
- Password di mock masih teks biasa. Di backend wajib di-hash (bcrypt).
- Cek bentrok di backend harus dalam **transaksi** (`SELECT ... FOR UPDATE`) agar dua booking bersamaan tidak lolos keduanya.
- Daftar booking & audit log: saat ini dipaginasi di browser; di backend pakai `LIMIT/OFFSET` + search/sort di sisi server.
- Ekspor rekap saat ini menghasilkan CSV (terbuka di Excel). Versi `.xlsx` asli dibuat di backend (mis. `exceljs`).
- Kolom tambahan yang dipakai UI (boleh, karena tabel tidak ditambah): `users.status`, `lapangan.fasilitas`, `lapangan.deskripsi`, `jenis_lapangan.status`, `booking.dibuat_oleh`, `booking.metode_bayar`, `booking.kode`, `audit_log.keterangan`; enum `audit_log.aksi` ditambah `selesai` dan `ubah_data`.
