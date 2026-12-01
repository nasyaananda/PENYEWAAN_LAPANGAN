import BookingForm from '../../components/BookingForm';
import { PageHead } from '../../components/ui';

export default function BuatBooking() {
  return (
    <>
      <PageHead crumb="Petugas / Buat booking" title="Buat booking" sub="Kelola jadwal dan pemesanan lapangan dengan mudah." />
      <BookingForm mode="petugas" />
    </>
  );
}
