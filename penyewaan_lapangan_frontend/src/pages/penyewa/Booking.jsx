import BookingForm from '../../components/BookingForm';
import { PageHead } from '../../components/ui';

export default function Booking() {
  return (
    <>
      <PageHead crumb="Penyewa / Booking lapangan" title="Booking lapangan" sub="Periksa waktu bermain dan rincian biaya sebelum membuat booking." />
      <BookingForm mode="penyewa" />
    </>
  );
}
