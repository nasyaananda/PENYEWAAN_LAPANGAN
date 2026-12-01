-- =====================================================================
--  skema.sql — Aplikasi Penyewaan Lapangan (MySQL 8.0.16+)
--  Enam tabel sesuai Gambar Kerja. Kolom tambahan (boleh, tabel tidak
--  bertambah) diberi tanda "-- +" agar mudah dijelaskan ke penguji.
--  Jalankan:  mysql -u root -p < database/skema.sql
-- =====================================================================
CREATE DATABASE IF NOT EXISTS sewa CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sewa;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS audit_log, booking, tarif, lapangan, jenis_lapangan, users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama        VARCHAR(100) NOT NULL,
  username    VARCHAR(50)  NOT NULL,
  password    VARCHAR(255) NOT NULL,                       -- hash bcrypt, bukan teks asli
  role        ENUM('penyewa','petugas','admin') NOT NULL DEFAULT 'penyewa',
  no_hp       VARCHAR(15)  NOT NULL,
  status      ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',          -- +
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,               -- +
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB;

CREATE TABLE jenis_lapangan (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama    VARCHAR(50) NOT NULL,
  status  ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',              -- +
  PRIMARY KEY (id),
  UNIQUE KEY uq_jenis_nama (nama)
) ENGINE=InnoDB;

CREATE TABLE lapangan (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama             VARCHAR(50)  NOT NULL,
  jenis_id         INT UNSIGNED NOT NULL,
  gambar           VARCHAR(255) NULL,                      -- path file, mis. /uploads/xxx.jpg
  jam_buka         TIME NOT NULL,
  jam_tutup        TIME NOT NULL,
  jam_mulai_lampu  TIME NOT NULL,
  status           ENUM('aktif','perawatan') NOT NULL DEFAULT 'aktif',
  fasilitas        VARCHAR(255) NOT NULL DEFAULT '',                      -- +
  deskripsi        TEXT NULL,                                             -- +
  PRIMARY KEY (id),
  KEY idx_lapangan_jenis (jenis_id),
  CONSTRAINT fk_lapangan_jenis FOREIGN KEY (jenis_id) REFERENCES jenis_lapangan (id) ON DELETE RESTRICT,
  CONSTRAINT ck_lapangan_jam CHECK (jam_buka < jam_tutup)
) ENGINE=InnoDB;

CREATE TABLE tarif (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lapangan_id    INT UNSIGNED NOT NULL,
  tipe_hari      ENUM('weekday','weekend') NOT NULL,       -- weekday = Senin-Jumat, weekend = Sabtu-Minggu
  pakai_lampu    TINYINT(1) NOT NULL,                      -- 0 = siang tanpa lampu, 1 = malam dengan lampu
  harga_per_jam  DECIMAL(10,0) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tarif (lapangan_id, tipe_hari, pakai_lampu),   -- satu tarif per kombinasi
  CONSTRAINT fk_tarif_lapangan FOREIGN KEY (lapangan_id) REFERENCES lapangan (id) ON DELETE CASCADE,
  CONSTRAINT ck_tarif_harga CHECK (harga_per_jam >= 0)
) ENGINE=InnoDB;

CREATE TABLE booking (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode         VARCHAR(20) NULL,                                          -- + LPG-YYMMDD-NNN, diisi setelah insert
  user_id      INT UNSIGNED NOT NULL,                      -- pemilik booking (penyewa)
  lapangan_id  INT UNSIGNED NOT NULL,
  tanggal      DATE NOT NULL,
  jam_mulai    TIME NOT NULL,
  jam_selesai  TIME NOT NULL,
  durasi_jam   INT NOT NULL,
  total_biaya  DECIMAL(10,0) NOT NULL,
  status       ENUM('menunggu_pembayaran','dikonfirmasi','selesai','dibatalkan') NOT NULL DEFAULT 'menunggu_pembayaran',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dibuat_oleh  INT UNSIGNED NOT NULL,                                     -- + penyewa sendiri atau petugas
  metode_bayar VARCHAR(30) NULL,                                          -- + diisi saat pembayaran dikonfirmasi
  PRIMARY KEY (id),
  UNIQUE KEY uq_booking_kode (kode),
  KEY idx_booking_jadwal (lapangan_id, tanggal, status),   -- mempercepat pengecekan jadwal bentrok
  KEY idx_booking_user (user_id, created_at),
  KEY idx_booking_created (created_at),
  CONSTRAINT fk_booking_user      FOREIGN KEY (user_id)     REFERENCES users (id)     ON DELETE RESTRICT,
  CONSTRAINT fk_booking_pembuat   FOREIGN KEY (dibuat_oleh) REFERENCES users (id)     ON DELETE RESTRICT,
  CONSTRAINT fk_booking_lapangan  FOREIGN KEY (lapangan_id) REFERENCES lapangan (id)  ON DELETE RESTRICT,
  CONSTRAINT ck_booking_jam   CHECK (jam_selesai > jam_mulai),
  CONSTRAINT ck_booking_total CHECK (total_biaya >= 0 AND durasi_jam > 0)
) ENGINE=InnoDB;

CREATE TABLE audit_log (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  aksi        ENUM('login','booking','bayar','batal','selesai','ekspor','ubah_data') NOT NULL,  -- selesai & ubah_data ditambahkan
  booking_id  INT UNSIGNED NULL,
  keterangan  VARCHAR(255) NOT NULL DEFAULT '',                           -- +
  waktu       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_waktu (waktu),
  KEY idx_audit_user (user_id, waktu),
  KEY idx_audit_aksi (aksi, waktu),
  CONSTRAINT fk_audit_user    FOREIGN KEY (user_id)    REFERENCES users (id)   ON DELETE RESTRICT,
  CONSTRAINT fk_audit_booking FOREIGN KEY (booking_id) REFERENCES booking (id) ON DELETE SET NULL
) ENGINE=InnoDB;
