
import { useEffect, useMemo, useState } from 'react';
import { PetugasBookingTable, urutkanBooking } from '../../components/BookingParts';
import Icon from '../../components/Icon';
import { Empty, Field, PageHead, Pager, usePaged } from '../../components/ui';
import { apiGet } from '../../lib/api';
import { STATUS } from '../../lib/booking';

export default function DataBooking() {
  const [bookings, setBookings] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ambilBooking = async () => {
    try {
      setLoading(true);
      setError('');

      const result = await apiGet('/booking?page=1&limit=100');
      setBookings(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || 'Gagal mengambil data booking.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    ambilBooking();
  }, []);

  const daftar = useMemo(() => {
    const kata = q.trim().toLowerCase();

    return urutkanBooking(bookings).filter((b) => {
      const nama = (b.penyewa_nama || '').toLowerCase();
      const kode = (b.kode || '').toLowerCase();

      return (
        (!kata || kode.includes(kata) || nama.includes(kata)) &&
        (!status || b.status === status) &&
        (!dari || b.tanggal >= dari) &&
        (!sampai || b.tanggal <= sampai)
      );
    });
  }, [bookings, q, status, dari, sampai]);

  const p = usePaged(daftar, 8);

  return (
    <>
      <PageHead
        crumb="Petugas / Data booking"
        title="Data booking"
        sub="Kelola jadwal dan pemesanan lapangan dengan mudah."
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters">
          <Field label="Cari booking">
            <div className="search-wrap">
              <Icon name="search" size={16} />
              <input
                className="input"
                placeholder="Kode / nama penyewa…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  p.setPage(1);
                }}
              />
            </div>
          </Field>

          <Field label="Status">
            <select
              className="select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                p.setPage(1);
              }}
            >
              <option value="">Semua status</option>
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Tanggal main (dari – sampai)">
            <div className="row">
              <input
                type="date"
                className="input"
                value={dari}
                onChange={(e) => {
                  setDari(e.target.value);
                  p.setPage(1);
                }}
                aria-label="Dari tanggal"
              />

              <input
                type="date"
                className="input"
                value={sampai}
                onChange={(e) => {
                  setSampai(e.target.value);
                  p.setPage(1);
                }}
                aria-label="Sampai tanggal"
              />
            </div>
          </Field>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="card-title">Booking terbaru</h2>

          <button
            type="button"
            className="btn btn-outline"
            onClick={ambilBooking}
            disabled={loading}
          >
            <Icon name="refresh-cw" size={15} />
            Muat ulang
          </button>
        </div>

        <p className="card-sub" style={{ marginBottom: 16 }}>
          Menampilkan {p.items.length} dari {p.total} booking
        </p>

        {loading ? (
          <p className="muted">Memuat data booking...</p>
        ) : error ? (
          <div>
            <p style={{ color: 'var(--danger)', marginBottom: 12 }}>
              {error}
            </p>
            <button className="btn btn-primary" onClick={ambilBooking}>
              Coba lagi
            </button>
          </div>
        ) : daftar.length ? (
          <>
            <PetugasBookingTable items={p.items} />
            <Pager p={p} label="booking" />
          </>
        ) : (
          <Empty title="Tidak ada booking yang cocok">
            Ubah kata kunci atau filter di atas.
          </Empty>
        )}
      </div>
    </>
  );
}
