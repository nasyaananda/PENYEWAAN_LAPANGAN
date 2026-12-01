
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PetugasBookingTable, urutkanBooking } from '../../components/BookingParts';
import { PageHead, Pager, usePaged } from '../../components/ui';
import { apiGet } from '../../lib/api';

export default function Dashboard() {
  const [bookings, setBookings] = useState([]);
  const [ringkasan, setRingkasan] = useState({
    booking_hari_ini: 0,
    menunggu_pembayaran: 0,
    dikonfirmasi: 0,
    selesai: 0,
    dibatalkan: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ambilData = async () => {
    try {
      setLoading(true);
      setError('');

      const [hasilBooking, hasilRingkasan] = await Promise.all([
        apiGet('/booking?page=1&limit=100'),
        apiGet('/booking/ringkasan'),
      ]);

      setBookings(
        Array.isArray(hasilBooking.data) ? hasilBooking.data : []
      );

      setRingkasan({
        booking_hari_ini: hasilRingkasan.data?.booking_hari_ini || 0,
        menunggu_pembayaran: hasilRingkasan.data?.menunggu_pembayaran || 0,
        dikonfirmasi: hasilRingkasan.data?.dikonfirmasi || 0,
        selesai: hasilRingkasan.data?.selesai || 0,
        dibatalkan: hasilRingkasan.data?.dibatalkan || 0,
      });
    } catch (err) {
      setError(err.message || 'Gagal mengambil data dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    ambilData();
  }, []);

  const terbaru = useMemo(
    () => urutkanBooking(bookings),
    [bookings]
  );

  const p = usePaged(terbaru, 6);

  return (
    <>
      <PageHead
        crumb="Petugas / Dashboard"
        title="Dashboard"
        sub="Ringkasan aktivitas dan booking hari ini."
        actions={
          <Link className="btn btn-primary" to="/petugas/booking/baru">
            + Buat booking
          </Link>
        }
      />

      {error && (
        <div className="card" style={{ marginBottom: 20 }}>
          <p style={{ color: 'var(--danger)', marginBottom: 12 }}>
            {error}
          </p>
          <button className="btn btn-primary" onClick={ambilData}>
            Coba lagi
          </button>
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Booking hari ini</div>
          <div className="stat-value">
            {loading ? '-' : ringkasan.booking_hari_ini}
          </div>
          <div className="stat-note">Semua jadwal hari ini</div>
        </div>

        <div className="stat">
          <div className="stat-label">Menunggu pembayaran</div>
          <div className="stat-value amber">
            {loading ? '-' : ringkasan.menunggu_pembayaran}
          </div>
          <div className="stat-note">Perlu tindak lanjut</div>
        </div>

        <div className="stat">
          <div className="stat-label">Dikonfirmasi</div>
          <div className="stat-value">
            {loading ? '-' : ringkasan.dikonfirmasi}
          </div>
          <div className="stat-note">Pembayaran diterima hari ini</div>
        </div>

        <div className="stat">
          <div className="stat-label">Selesai</div>
          <div className="stat-value">
            {loading ? '-' : ringkasan.selesai}
          </div>
          <div className="stat-note">
            {loading ? '-' : ringkasan.dibatalkan} booking dibatalkan
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Booking terbaru</h2>

        <p className="card-sub" style={{ marginBottom: 16 }}>
          Menampilkan {loading ? 0 : p.items.length} dari {p.total} booking
        </p>

        {loading ? (
          <p className="muted">Memuat data booking...</p>
        ) : bookings.length > 0 ? (
          <>
            <PetugasBookingTable items={p.items} />
            <Pager p={p} label="booking" />
          </>
        ) : (
          <p className="muted">Belum ada data booking.</p>
        )}
      </div>
    </>
  );
}
