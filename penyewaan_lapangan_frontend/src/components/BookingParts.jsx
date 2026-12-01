
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal, StatusBadge, useToast } from './ui';
import { useApp } from '../store/AppStore';
import { batasBayar, hourOf } from '../lib/booking';
import {
  rentangJam,
  rupiah,
  tanggalHari,
  tanggalPendek,
  tanggalSingkat,
  waktuPanjang,
} from '../lib/format';
import { apiPatch } from '../lib/api';

export const urutkanBooking = (list) =>
  [...list].sort((a, b) =>
    a.created_at < b.created_at
      ? 1
      : a.created_at > b.created_at
        ? -1
        : b.id - a.id
  );

// Modal pembatalan (dipakai penyewa & petugas)
export function CancelModal({ booking, onClose, onDone }) {
  const { lapangan } = useApp();
  const toast = useToast();

  const [saving, setSaving] = useState(false);

  const lap = lapangan.find(
    (l) => Number(l.id) === Number(booking.lapangan_id)
  );

  const jalankan = async () => {
    if (saving) return;

    setSaving(true);

    try {
      await apiPatch(`/booking/${booking.id}/batal`);

      toast('Booking berhasil dibatalkan.');
      onDone?.();
      onClose();
    } catch (error) {
      toast(
        error.message || 'Gagal membatalkan booking.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfirmModal
      title="Batalkan booking?"
      sub="Jadwal yang dibatalkan akan tersedia kembali untuk penyewa lain."
      onClose={onClose}
      onConfirm={jalankan}
      confirmLabel={saving ? 'Memproses...' : 'Ya, batalkan'}
      tone="danger"
    >
      <div className="modal-box">
        <b>
          {booking.kode} · {lap?.nama || booking.lapangan_nama || '-'}
        </b>

        <div
          className="muted"
          style={{ margin: '4px 0 10px', fontSize: 13 }}
        >
          {tanggalPendek(booking.tanggal).replace(/ (\d{4})$/, ' $1')}
          {' · '}
          {rentangJam(booking.jam_mulai, booking.jam_selesai)} WIB
        </div>

        <StatusBadge status={booking.status} />
      </div>

      <p className="muted" style={{ fontSize: 13 }}>
        Pembatalan ini tidak dikenakan biaya.
      </p>
    </ConfirmModal>
  );
}

// Tabel booking untuk petugas (dashboard & data booking)
export function PetugasBookingTable({ items }) {
  const { users, lapangan } = useApp();

  if (!items.length) return null;

  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Kode / Penyewa</th>
            <th>Lapangan</th>
            <th>Jadwal</th>
            <th>Total</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          {items.map((b) => (
            <tr key={b.id}>
              <td>
                <div className="cell-main">{b.kode}</div>
                <div className="cell-sub">
                  {b.penyewa_nama ||
                    users.find(
                      (u) => Number(u.id) === Number(b.user_id)
                    )?.nama ||
                    '-'}
                </div>
              </td>

              <td>
                {b.lapangan_nama ||
                  lapangan.find(
                    (l) => Number(l.id) === Number(b.lapangan_id)
                  )?.nama ||
                  '-'}
              </td>

              <td>
                {tanggalSingkat(b.tanggal)} · {hourOf(b.jam_mulai)}–
                {hourOf(b.jam_selesai)}
              </td>

              <td>{rupiah(b.total_biaya)}</td>

              <td>
                <StatusBadge status={b.status} />
              </td>

              <td>
                <Link className="link" to={`/petugas/booking/${b.id}`}>
                  Detail →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Label tarif pada bukti booking
function labelTarifBooking(b) {
  const hari = [0, 6].includes(
    new Date(b.tanggal + 'T00:00:00').getDay()
  )
    ? 'weekend'
    : 'weekday';

  const lampu = hourOf(b.jam_mulai_lampu || 18);
  const mulai = hourOf(b.jam_mulai);
  const selesai = hourOf(b.jam_selesai);

  const waktu =
    mulai >= lampu
      ? 'malam'
      : selesai <= lampu
        ? 'siang'
        : 'siang & malam';

  return `Tarif ${hari} · ${waktu}`;
}

// Isi bukti booking (dicetak lewat window.print)
export function Receipt({ booking }) {
  const rows = [
    ['Nama penyewa', booking.penyewa_nama || '-'],
    ['Nomor HP', booking.penyewa_hp || '-'],
    ['Lapangan', booking.lapangan_nama || '-'],
    ['Tanggal bermain', tanggalHari(booking.tanggal)],
    [
      'Jam bermain',
      `${rentangJam(booking.jam_mulai, booking.jam_selesai)} WIB`,
    ],
    ['Durasi', `${booking.durasi_jam} jam`],
    [
      labelTarifBooking(booking),
      booking.durasi_jam
        ? `${rupiah(booking.total_biaya / booking.durasi_jam)} / jam`
        : '-',
    ],
  ];

  return (
    <div className="card receipt">
      <div className="receipt-head">
        <span className="logo">
          <span className="logo-mark">L /</span> LAPANGIN
        </span>

        <span>BUKTI BOOKING</span>
      </div>

      <div className="receipt-code">{booking.kode}</div>

      <StatusBadge status={booking.status} />

      <p
        className="muted"
        style={{ fontSize: 12, margin: '12px 0 20px' }}
      >
        Dibuat pada {waktuPanjang(booking.created_at)}
      </p>

      <dl style={{ margin: 0 }}>
        {rows.map(([k, v]) => (
          <div className="kv big" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="total-line">
        <span
          style={{
            fontSize: 11,
            letterSpacing: '.04em',
            color: 'var(--muted)',
          }}
        >
          TOTAL PEMBAYARAN
        </span>

        <span className="total-amount">
          {rupiah(booking.total_biaya)}
        </span>
      </div>

      <p className="receipt-foot">
        {booking.status === 'menunggu_pembayaran' && (
          <>
            Bayar di loket sebelum {batasBayar(booking)}.
            <br />
          </>
        )}

        {booking.status === 'dikonfirmasi' && (
          <>
            Pembayaran sudah dikonfirmasi petugas
            {booking.metode_bayar
              ? ` (${booking.metode_bayar})`
              : ''}
            .
            <br />
          </>
        )}

        {booking.status === 'selesai' && (
          <>
            Booking ini sudah selesai.
            <br />
          </>
        )}

        {booking.status === 'dibatalkan' && (
          <>
            Booking ini telah dibatalkan.
            <br />
          </>
        )}

        Bukti ini bukan bukti pelunasan. Konfirmasi pembayaran dilakukan
        oleh petugas.
      </p>
    </div>
  );
}
