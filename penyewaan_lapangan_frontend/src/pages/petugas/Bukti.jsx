
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Receipt } from '../../components/BookingParts';
import { PageHead } from '../../components/ui';
import { apiGet } from '../../lib/api';

export default function PetugasBukti() {
  const { id } = useParams();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let aktif = true;

    async function ambilBukti() {
      try {
        setLoading(true);
        setError('');

        const result = await apiGet(`/booking/${id}`);

        if (aktif) {
          setBooking(result.data);
        }
      } catch (err) {
        if (aktif) {
          setError(err.message || 'Gagal mengambil bukti booking.');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    }

    ambilBukti();

    return () => {
      aktif = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="card">
        <p className="muted">Memuat bukti booking...</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="card empty">
        <strong>{error || 'Booking tidak ditemukan'}</strong>
        <Link className="link" to="/petugas/booking">
          Kembali ke data booking
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHead
        crumb="Petugas / Cetak bukti booking"
        title="Cetak bukti booking"
        sub="Kelola jadwal dan pemesanan lapangan dengan mudah."
        actions={
          <>
            <Link
              className="btn btn-ghost"
              to={`/petugas/booking/${booking.id}`}
            >
              Kembali
            </Link>

            <button
              className="btn btn-primary"
              onClick={() => window.print()}
            >
              Cetak bukti
              <Icon name="arrow-up-right" size={14} />
            </button>
          </>
        }
      />

      <Receipt booking={booking} />
    </>
  );
}
