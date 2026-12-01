
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import {
  ConfirmModal,
  PageHead,
  StatusBadge,
  useToast
} from '../../components/ui';
import { apiGet, apiPatch } from '../../lib/api';
import { bisaDitandaiSelesai, hourOf } from '../../lib/booking';
import {
  rentangJam,
  rupiah,
  tanggalPanjang,
  tanggalPendek,
  tanggalSingkat,
  waktuLog
} from '../../lib/format';

const METODE = [
  'Tunai di loket',
  'Transfer bank',
  'QRIS',
  'Kartu debit'
];

export default function DetailBooking() {
  const { id } = useParams();
  const toast = useToast();

  const [booking, setBooking] = useState(null);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [metode, setMetode] = useState(METODE[0]);
  const [processing, setProcessing] = useState(false);

  async function muatDetail() {
    setLoading(true);
    setError('');

    try {
      const [detail, riwayat] = await Promise.all([
        apiGet(`/booking/${id}`),
        apiGet(`/booking/${id}/riwayat`)
      ]);

      setBooking(detail.data);
      setAudit(riwayat.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat detail booking.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    muatDetail();
  }, [id]);

  async function jalankanAksi(aksi) {
    if (processing) return;

    setProcessing(true);

    try {
      if (aksi === 'bayar') {
        await apiPatch(`/booking/${id}/bayar`, { metode });
        toast('Pembayaran berhasil dikonfirmasi.');
      }

      if (aksi === 'selesai') {
        await apiPatch(`/booking/${id}/selesai`);
        toast('Booking berhasil ditandai selesai.');
      }

      if (aksi === 'batal') {
        await apiPatch(`/booking/${id}/batal`);
        toast('Booking berhasil dibatalkan.');
      }

      setModal(null);
      await muatDetail();
    } catch (err) {
      toast(err.message || 'Tindakan gagal dilakukan.', 'error');
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <div className="card empty">
        <p>Memuat detail booking...</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="card empty">
        <strong>Booking tidak ditemukan</strong>
        <p>{error}</p>
        <Link className="link" to="/petugas/booking">
          Kembali ke data booking
        </Link>
      </div>
    );
  }

  const b = booking;

  const hari = [0, 6].includes(
    new Date(b.tanggal + 'T00:00:00').getDay()
  )
    ? 'weekend'
    : 'weekday';

  const lampu = hourOf(b.jam_mulai_lampu || 18);

  const waktu =
    hourOf(b.jam_mulai) >= lampu
      ? 'malam'
      : hourOf(b.jam_selesai) <= lampu
        ? 'siang'
        : 'siang & malam';

  const bisaBayar = b.status === 'menunggu_pembayaran';

  const bisaBatal =
    b.status === 'menunggu_pembayaran' ||
    b.status === 'dikonfirmasi';

  const bolehSelesai = bisaDitandaiSelesai(b);

  const info = {
    menunggu_pembayaran: 'Pembayaran belum dikonfirmasi.',
    dikonfirmasi: `Pembayaran dikonfirmasi (${b.metode_bayar || '-' }).`,
    selesai: 'Booking sudah selesai.',
    dibatalkan: 'Booking telah dibatalkan.'
  }[b.status];

  const rows = [
    ['Penyewa', b.penyewa_nama || '-'],
    ['Username', b.penyewa_username || '-'],
    ['Nomor HP', b.penyewa_hp || '-'],
    ['Lapangan', b.lapangan_nama || '-'],
    ['Tanggal', tanggalPanjang(b.tanggal)],
    [
      'Jam bermain',
      `${rentangJam(b.jam_mulai, b.jam_selesai)} WIB`
    ],
    ['Durasi', `${b.durasi_jam} jam`],
    [
      `Tarif ${hari} · ${waktu}`,
      b.durasi_jam
        ? `${rupiah(b.total_biaya / b.durasi_jam)} / jam`
        : '-'
    ],
    [
      'Dibuat oleh',
      `${b.dibuat_oleh_nama || '-'} · ${
        b.dibuat_oleh_role === 'petugas' ? 'Petugas' : 'Penyewa'
      }`
    ]
  ];

  return (
    <>
      <PageHead
        crumb="Petugas / Detail booking"
        title="Detail booking"
        sub="Kelola jadwal dan pemesanan lapangan dengan mudah."
      />

      <div
        className="grid-main"
        style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}
      >
        <div className="card">
          <h2 style={{ fontSize: 28, marginBottom: 12 }}>
            {b.kode}
          </h2>

          <StatusBadge status={b.status} />

          <dl style={{ margin: '22px 0 0' }}>
            {rows.map(([k, v]) => (
              <div className="kv big" key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          <div className="total-line">
            <span>Total biaya</span>
            <span className="total-amount">
              {rupiah(b.total_biaya)}
            </span>
          </div>
        </div>

        <aside className="card">
          <h2 className="card-title">Tindakan booking</h2>

          <p className="muted" style={{ marginBottom: 16 }}>
            {info}
          </p>

          <div className="act-btns">
            {bisaBayar && (
              <button
                className="btn btn-primary btn-block"
                onClick={() => setModal('bayar')}
              >
                Konfirmasi pembayaran
              </button>
            )}

            <Link
              className="btn btn-ghost btn-block"
              to={`/petugas/bukti/${b.id}`}
            >
              Cetak bukti
              <Icon name="arrow-up-right" size={14} />
            </Link>

            {bisaBatal && (
              <button
                className="btn btn-danger btn-block"
                onClick={() => setModal('batal')}
              >
                Batalkan booking
              </button>
            )}
          </div>

          <h3
            className="muted"
            style={{ margin: '28px 0 6px', fontSize: 14 }}
          >
            Tandai selesai
          </h3>

          <p
            className="muted"
            style={{ fontSize: 12, marginBottom: 12 }}
          >
            Tersedia setelah pembayaran dikonfirmasi dan waktu bermain
            berakhir.
          </p>

          <button
            className="btn btn-ghost btn-block"
            disabled={!bolehSelesai}
            onClick={() => setModal('selesai')}
          >
            Tandai selesai
            {!bolehSelesai && ' (nonaktif)'}
          </button>

          <h3 style={{ margin: '28px 0 10px', fontSize: 16 }}>
            Riwayat aktivitas
          </h3>

          {audit.length === 0 ? (
            <p className="muted" style={{ fontSize: 12 }}>
              Belum ada aktivitas.
            </p>
          ) : (
            <ul className="activity" style={{ margin: 0 }}>
              {audit.map((a) => (
                <li
                  key={a.id}
                  style={{
                    display: 'block',
                    padding: '6px 0',
                    fontSize: 12
                  }}
                >
                  <span className="muted">
                    {waktuLog(a.waktu)}
                  </span>
                  <br />
                  {a.keterangan}
                  {a.user_nama ? ` — ${a.user_nama}` : ''}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {modal === 'bayar' && (
        <ConfirmModal
          title="Konfirmasi pembayaran"
          sub="Pastikan pembayaran sudah diterima sebelum melanjutkan."
          onClose={() => !processing && setModal(null)}
          onConfirm={() => jalankanAksi('bayar')}
          confirmLabel={processing ? 'Memproses...' : 'Ya, konfirmasi'}
        >
          <div className="modal-box">
            <b>
              {b.kode} · {b.penyewa_nama || '-'}
            </b>

            <div
              className="muted"
              style={{ fontSize: 13, margin: '4px 0 10px' }}
            >
              {b.lapangan_nama || '-'} · {tanggalSingkat(b.tanggal)}
              {' · '}
              {hourOf(b.jam_mulai)}.00–{hourOf(b.jam_selesai)}.00
            </div>

            <span className="green" style={{ fontWeight: 700 }}>
              Total diterima {rupiah(b.total_biaya)}
            </span>
          </div>

          <div className="field">
            <label htmlFor="metode">Metode pembayaran</label>

            <select
              id="metode"
              className="select"
              value={metode}
              onChange={(e) => setMetode(e.target.value)}
            >
              {METODE.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </ConfirmModal>
      )}

      {modal === 'selesai' && (
        <ConfirmModal
          title="Tandai booking selesai?"
          sub="Pastikan penyewa sudah selesai bermain."
          onClose={() => !processing && setModal(null)}
          onConfirm={() => jalankanAksi('selesai')}
          confirmLabel={processing ? 'Memproses...' : 'Ya, tandai selesai'}
        >
          <div className="modal-box">
            <b>
              {b.kode} · {b.penyewa_nama || '-'}
            </b>

            <div
              className="muted"
              style={{ fontSize: 13, margin: '4px 0 8px' }}
            >
              {b.lapangan_nama || '-'} · {tanggalPendek(b.tanggal)}
            </div>

            <span className="green" style={{ fontWeight: 600 }}>
              Status saat ini: Dikonfirmasi
            </span>
          </div>

          <p className="muted" style={{ fontSize: 13 }}>
            Status akan berubah menjadi Selesai dan dicatat di audit log.
          </p>
        </ConfirmModal>
      )}

      {modal === 'batal' && (
        <ConfirmModal
          title="Batalkan booking?"
          sub="Jadwal yang dibatalkan akan tersedia kembali untuk penyewa lain."
          onClose={() => !processing && setModal(null)}
          onConfirm={() => jalankanAksi('batal')}
          confirmLabel={processing ? 'Memproses...' : 'Ya, batalkan'}
          tone="danger"
        >
          <div className="modal-box">
            <b>
              {b.kode} · {b.penyewa_nama || '-'}
            </b>

            <div
              className="muted"
              style={{ fontSize: 13, margin: '4px 0 10px' }}
            >
              {b.lapangan_nama || '-'} · {tanggalSingkat(b.tanggal)}
            </div>

            <StatusBadge status={b.status} />
          </div>
        </ConfirmModal>
      )}
    </>
  );
}
