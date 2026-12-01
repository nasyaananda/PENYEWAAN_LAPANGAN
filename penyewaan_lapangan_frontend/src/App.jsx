import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestOnly, RequireRole } from './layouts/Guards';
import PenyewaLayout from './layouts/PenyewaLayout';
import PanelLayout from './layouts/PanelLayout';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Beranda from './pages/penyewa/Beranda';
import Jadwal from './pages/penyewa/Jadwal';
import Booking from './pages/penyewa/Booking';
import Riwayat from './pages/penyewa/Riwayat';
import Bukti from './pages/penyewa/Bukti';
import Profil from './pages/penyewa/Profil';
import PetugasDashboard from './pages/petugas/Dashboard';
import PetugasJadwal from './pages/petugas/Jadwal';
import PetugasBuatBooking from './pages/petugas/BuatBooking';
import DataBooking from './pages/petugas/DataBooking';
import DetailBooking from './pages/petugas/DetailBooking';
import PetugasBukti from './pages/petugas/Bukti';
import AdminDashboard from './pages/admin/Dashboard';
import JenisLapangan from './pages/admin/JenisLapangan';
import DataLapangan from './pages/admin/DataLapangan';
import FormLapangan from './pages/admin/FormLapangan';
import Tarif from './pages/admin/Tarif';
import FormTarif from './pages/admin/FormTarif';
import Pengguna from './pages/admin/Pengguna';
import FormPengguna from './pages/admin/FormPengguna';
import Rekap from './pages/admin/Rekap';
import AuditLog from './pages/admin/AuditLog';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/daftar" element={<GuestOnly><Register /></GuestOnly>} />

      <Route element={<PenyewaLayout />}>
        <Route index element={<Beranda />} />
        <Route element={<RequireRole role="penyewa" />}>
          <Route path="jadwal" element={<Jadwal />} />
          <Route path="booking" element={<Booking />} />
          <Route path="riwayat" element={<Riwayat />} />
          <Route path="bukti/:id" element={<Bukti />} />
          <Route path="profil" element={<Profil />} />
        </Route>
      </Route>

      <Route path="petugas" element={<RequireRole role="petugas"><PanelLayout role="petugas" /></RequireRole>}>
        <Route index element={<PetugasDashboard />} />
        <Route path="jadwal" element={<PetugasJadwal />} />
        <Route path="booking" element={<DataBooking />} />
        <Route path="booking/baru" element={<PetugasBuatBooking />} />
        <Route path="booking/:id" element={<DetailBooking />} />
        <Route path="bukti/:id" element={<PetugasBukti />} />
      </Route>

      <Route path="admin" element={<RequireRole role="admin"><PanelLayout role="admin" /></RequireRole>}>
        <Route index element={<AdminDashboard />} />
        <Route path="jenis" element={<JenisLapangan />} />
        <Route path="lapangan" element={<DataLapangan />} />
        <Route path="lapangan/baru" element={<FormLapangan />} />
        <Route path="lapangan/:id" element={<FormLapangan />} />
        <Route path="tarif" element={<Tarif />} />
        <Route path="tarif/:id" element={<FormTarif />} />
        <Route path="pengguna" element={<Pengguna />} />
        <Route path="pengguna/baru" element={<FormPengguna />} />
        <Route path="pengguna/:id" element={<FormPengguna />} />
        <Route path="rekap" element={<Rekap />} />
        <Route path="audit" element={<AuditLog />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
