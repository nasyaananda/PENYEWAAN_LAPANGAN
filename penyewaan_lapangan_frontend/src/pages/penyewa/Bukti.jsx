
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Receipt } from '../../components/BookingParts';
import { PageHead } from '../../components/ui';
import { apiGet } from '../../lib/api';

export default function Bukti() {
  const { id } = useParams();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let aktif = true;

    async function muatBukti() {
      setLoading(true);
      setError('');

      try {
        const result = await apiGet(`/booking/${id}`);

        if (aktif) {
          setBooking(result.data);
        }
      } catch (err) {
        if (aktif) {
          setError(err.message || 'Booking tidak ditemukan.');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    }

    muatBukti();

    return () => {
      aktif = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="card empty">
        <p>Memuat bukti booking...</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="card empty">
        <strong>Booking tidak ditemukan</strong>
        <p>{error}</p>
        <Link className="link" to="/riwayat">
          Kembali ke riwayat booking
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHead
        crumb="Penyewa / Bukti booking"
        title="Bukti booking"
        sub="Simpan bukti ini dan tunjukkan kepada petugas saat datang."
        actions={
          <button
            className="btn btn-primary"
            onClick={() => window.print()}
          >
            Cetak bukti
            <Icon name="arrow-up-right" size={14} />
          </button>
        }
      />

      <Receipt booking={booking} />
    </>
  );
}
