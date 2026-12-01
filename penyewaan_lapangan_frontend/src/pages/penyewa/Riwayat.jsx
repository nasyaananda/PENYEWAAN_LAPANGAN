
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { urutkanBooking } from '../../components/BookingParts';
import { Empty, PageHead, Pager, StatusBadge, usePaged } from '../../components/ui';
import { rentangJam, rupiah, tanggalPendek } from '../../lib/format';
import { apiGet, apiPatch } from '../../lib/api';

const TABS = [
  ['semua', 'Semua'],
  ['menunggu_pembayaran', 'Menunggu pembayaran'],
  ['dikonfirmasi', 'Dikonfirmasi'],
  ['selesai', 'Selesai'],
  ['dibatalkan', 'Dibatalkan'],
];

export default function Riwayat() {

  const [bookings, setBookings] = useState([]);
  const [tab, setTab] = useState('semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [batal, setBatal] = useState(null);
  const [processing, setProcessing] = useState(false);

  async function muatRiwayat() {
    setLoading(true);
    setError('');

    try {
      const result = await apiGet('/booking?limit=100&page=1');
      setBookings(result.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat riwayat booking.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    muatRiwayat();
  }, []);

  const milik = useMemo(
    () => urutkanBooking(bookings),
    [bookings]
  );

  const daftar = useMemo(
    () => milik.filter((b) => tab === 'semua' || b.status === tab),
    [milik, tab]
  );

  const p = usePaged(daftar, 5);

  async function konfirmasiBatal() {
    if (!batal || processing) return;

    setProcessing(true);

    try {
      await apiPatch(`/booking/${batal.id}/batal`);
      setBatal(null);
      await muatRiwayat();
    } catch (err) {
      setError(err.message || 'Booking gagal dibatalkan.');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <>
      <PageHead
        crumb="Penyewa / Riwayat booking"
        title="Riwayat booking"
        sub="Pantau status dan kelola semua jadwal olahragamu."
      />

      <div className="card">
        <div className="tabs" role="tablist">
          {TABS.map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              className={`tab${tab === k ? ' active' : ''}`}
              onClick={() => {
                setTab(k);
                p.setPage(1);
              }}
            >
              {l}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="empty">
            <p>Memuat riwayat booking...</p>
          </div>
        ) : error ? (
          <div className="empty">
            <p>{error}</p>
            <button className="btn btn-primary" onClick={muatRiwayat}>
              Coba lagi
            </button>
          </div>
        ) : p.items.length === 0 ? (
          <Empty title="Belum ada booking">
            {tab === 'semua' ? (
              <>
                Mulai dari{' '}
                <Link className="link" to="/jadwal">
                  halaman jadwal
                </Link>{' '}
                untuk memesan lapangan.
              </>
            ) : (
              'Tidak ada booking dengan status ini.'
            )}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Kode booking</th>
                  <th>Lapangan</th>
                  <th>Tanggal &amp; waktu</th>
                  <th>Biaya</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {p.items.map((b) => (
                  <tr key={b.id}>
                    <td className="cell-main">{b.kode}</td>

                    <td>{b.lapangan_nama || '-'}</td>

                    <td>
                      <div>{tanggalPendek(b.tanggal)}</div>
                      <div className="cell-sub">
                        {rentangJam(b.jam_mulai, b.jam_selesai)} WIB
                      </div>
                    </td>

                    <td className="cell-main">
                      {rupiah(b.total_biaya)}
                    </td>

                    <td>
                      <StatusBadge status={b.status} />
                    </td>

                    <td>
                      <div className="actions">
                        <Link className="link" to={`/bukti/${b.id}`}>
                          Lihat bukti
                        </Link>

                        {b.status === 'menunggu_pembayaran' && (
                          <button
                            className="link-red"
                            onClick={() => setBatal(b)}
                          >
                            Batalkan
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && daftar.length > 0 && (
          <Pager p={p} label="booking" />
        )}
      </div>

      <p
        className="muted"
        style={{ marginTop: 18, fontSize: 13 }}
      >
        Pembatalan mandiri hanya tersedia untuk booking berstatus
        Menunggu pembayaran.
      </p>

      {batal && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>Batalkan booking?</h3>
            <p>
              Apakah kamu yakin ingin membatalkan booking{' '}
              <strong>{batal.kode}</strong>?
            </p>

            <div className="actions">
              <button
                className="btn"
                onClick={() => setBatal(null)}
                disabled={processing}
              >
                Kembali
              </button>

              <button
                className="btn btn-danger"
                onClick={konfirmasiBatal}
                disabled={processing}
              >
                {processing ? 'Memproses...' : 'Ya, batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
