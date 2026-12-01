
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../store/AppStore';
import { homeOf } from '../lib/booking';

export function RequireRole({ role, children }) {
  const { user, authLoading } = useApp();
  const loc = useLocation();

  // Tunggu sampai pemeriksaan sesi login selesai
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-slate-500">Memuat akun...</p>
      </div>
    );
  }

  // Belum login
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: loc.pathname + loc.search }}
      />
    );
  }

  // Role tidak sesuai
  if (user.role !== role) {
    return <Navigate to={homeOf(user.role)} replace />;
  }

  return children ?? <Outlet />;
}

export function GuestOnly({ children }) {
  const { user, authLoading } = useApp();

  // Tunggu pemeriksaan token selesai
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-slate-500">Memuat akun...</p>
      </div>
    );
  }

  // Jika sudah login, arahkan ke halaman sesuai role
  if (user) {
    return <Navigate to={homeOf(user.role)} replace />;
  }

  return children;
}
