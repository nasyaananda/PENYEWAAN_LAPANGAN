import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Logo } from '../components/ui';
import { useApp } from '../store/AppStore';
import { homeOf } from '../lib/booking';

const LINKS = [
  { to: '/', label: 'Beranda', match: (p) => p === '/' },
  { to: '/jadwal', label: 'Jadwal', match: (p) => p.startsWith('/jadwal') || p.startsWith('/booking') },
  { to: '/riwayat', label: 'Riwayat Booking', match: (p) => p.startsWith('/riwayat') || p.startsWith('/bukti') },
  { to: '/profil', label: 'Profil', match: (p) => p.startsWith('/profil') },
];

export default function PenyewaLayout() {
  const { user } = useApp();
  const { pathname } = useLocation();
  if (user && user.role !== 'penyewa') return <Navigate to={homeOf(user.role)} replace />;
  return (
    <>
      <header className="topnav">
        <div className="container topnav-in">
          <Logo />
          <nav className="nav-links" aria-label="Menu utama">
            {LINKS.map((l) => (
              <Link key={l.to} to={l.to} className={`nav-link${l.match(pathname) ? ' active' : ''}`}>{l.label}</Link>
            ))}
          </nav>
          {user ? <Link to="/profil" className="chip-account">Akun Penyewa</Link> : <Link to="/login" className="chip-account">Masuk</Link>}
        </div>
      </header>
      <main className="container page"><Outlet /></main>
      <footer className="container footer">
        <span>© 2026 LAPANGIN</span>
        <span><span>Pusat bantuan</span><span>·</span><span>Syarat &amp; Ketentuan</span></span>
      </footer>
    </>
  );
}
