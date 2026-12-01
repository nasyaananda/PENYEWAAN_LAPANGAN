# Dokumentasi API

Base URL: `http://localhost:5000/api` · Format: JSON · Otentikasi: header `Authorization: Bearer <token>`

Respon error selalu `{ "message": "...", "errors": { "field": "pesan" } }` (`errors` hanya ada pada validasi).
Kode status: `400` input tidak valid · `401` belum login/token salah · `403` role tidak berhak · `404` tidak ditemukan · `409` konflik (jadwal bentrok, status tidak cocok, data masih dipakai) · `422` aturan bisnis tidak terpenuhi · `429` terlalu banyak percobaan.

Daftar yang besar memakai query `page`, `limit` (maks. 50), `sort`, `order` (`asc|desc`) dan mengembalikan `{ data, meta: { page, limit, total, totalPages } }`.

## Autentikasi
| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/auth/register` | publik | `{nama, username, password, no_hp}` → selalu role **penyewa** |
| POST | `/auth/login` | publik | `{username, password}` → `{token, user}` |
| GET | `/auth/me` | login | profil user saat ini |
| PUT | `/auth/profile` | login | `{nama, username, no_hp, password?, konfirmasi?}` |

## Katalog & jadwal
| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/jenis` | publik | jenis lapangan aktif |
| GET | `/lapangan` | publik | daftar + `harga_mulai` + `slot_kosong_hari_ini` |
| GET | `/lapangan/:id` | publik | detail + `tarif[]` |
| GET | `/jadwal?lapangan_id=&tanggal=YYYY-MM-DD` | penyewa, petugas | `slots: [{jam, status: free｜busy｜past}]` |
| GET | `/penyewa?search=` | petugas | cari akun penyewa (maks. 20) |

## Booking
| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/booking` | penyewa, petugas | `{lapangan_id, tanggal, jam_mulai, jam_selesai, penyewa_id?}` — `penyewa_id` wajib bila petugas. Jam = bilangan bulat (mis. `18`). Total dihitung server. |
| GET | `/booking` | penyewa (milik sendiri), petugas (semua) | filter: `status`, `dari`, `sampai`, `lapangan_id`, `search` (kode/nama) · sort: `created_at｜tanggal｜total_biaya｜kode｜status` |
| GET | `/booking/ringkasan` | petugas | angka kartu dashboard hari ini |
| GET | `/booking/:id` | penyewa (milik sendiri), petugas | detail |
| GET | `/booking/:id/riwayat` | petugas | jejak aktivitas booking |
| PATCH | `/booking/:id/batal` | penyewa (hanya `menunggu_pembayaran`), petugas | |
| PATCH | `/booking/:id/bayar` | petugas | `{metode}`: Tunai di loket｜Transfer bank｜QRIS｜Kartu debit |
| PATCH | `/booking/:id/selesai` | petugas | hanya setelah waktu bermain berakhir |

Status: `menunggu_pembayaran` → `dikonfirmasi` → `selesai`; `dibatalkan` dari dua status pertama.

## Admin (`/admin/...`, hanya role admin)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/dashboard?bulan=YYYY-MM` | statistik + pendapatan per minggu + 3 aktivitas terbaru |
| GET/POST | `/admin/jenis` | `?search=` · `{nama, status}` |
| PUT/DELETE | `/admin/jenis/:id` | hapus ditolak (409) bila masih dipakai lapangan |
| POST | `/admin/lapangan` | **multipart/form-data**: `nama, jenis_id, jam_buka, jam_tutup, jam_mulai_lampu, status, fasilitas, deskripsi, gambar(file)` |
| PUT | `/admin/lapangan/:id` | sama; `hapus_gambar=1` untuk menghapus gambar |
| DELETE | `/admin/lapangan/:id` | ditolak (409) bila punya riwayat booking |
| GET | `/admin/tarif`, `/admin/tarif/:lapanganId` | `{weekday_siang, weekday_malam, weekend_siang, weekend_malam}` |
| PUT | `/admin/tarif/:lapanganId` | empat harga bulat > 0 |
| GET/POST | `/admin/users` | `?search=&role=&status=` · `{nama, username, password, no_hp, role, status}` |
| GET/PUT/DELETE | `/admin/users/:id` | tidak bisa mengubah/menghapus akun sendiri; harus tersisa ≥ 1 admin aktif |
| GET | `/admin/rekap?dari=&sampai=&lapangan_id=` | pendapatan per lapangan (hanya `dikonfirmasi` + `selesai`) |
| GET | `/admin/rekap/export?dari=&sampai=` | file **.xlsx**; tercatat di audit log |
| GET | `/admin/audit?user_id=&aksi=&tanggal=` | jejak aktivitas, dipaginasi |

Gambar lapangan disajikan di `GET /uploads/<nama-file>`.
