import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { Logo } from '../components/ui';
import { useApp } from '../store/AppStore';
import { HARI, BULAN } from '../lib/format';

const MENU = {
  petugas: [
    { to: '/petugas', label: 'Dashboard', icon: 'grid', end: true },
    { to: '/petugas/jadwal', label: 'Jadwal', icon: 'calendar' },
    { to: '/petugas/booking/baru', label: 'Buat Booking', icon: 'plus-square' },
    { to: '/petugas/booking', label: 'Data Booking', icon: 'clipboard', end: true, also: ['/petugas/booking/', '/petugas/bukti'] },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', icon: 'grid', end: true },
    { to: '/admin/jenis', label: 'Jenis Lapangan', icon: 'sliders' },
    { to: '/admin/lapangan', label: 'Data Lapangan', icon: 'court' },
    { to: '/admin/tarif', label: 'Tarif', icon: 'cash' },
    { to: '/admin/pengguna', label: 'Pengguna', icon: 'users' },
    { to: '/admin/rekap', label: 'Rekap Pendapatan', icon: 'chart' },
    { to: '/admin/audit', label: 'Audit Log', icon: 'file' },
  ],
};

export default function PanelLayout({ role }) {
  const { user, logout } = useApp();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const d = new Date();
  const tgl = `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  const nama = role === 'admin' ? 'Admin' : 'Petugas';
  return (
    <div className="panel">
      <aside className="sidebar">
        <Logo light to={role === 'admin' ? '/admin' : '/petugas'} />
        <div className="side-label">Workspace {nama}</div>
        <nav className="side-nav" aria-label="Menu panel">
          {MENU[role].map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end}
              className={({ isActive }) => `side-link${isActive || (m.also || []).some((p) => pathname.startsWith(p) && pathname !== '/petugas/booking/baru') ? ' active' : ''}`}>
              <Icon name={m.icon} /> {m.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <b>{user.nama}</b>
          <span>{nama} · </span>
          <button onClick={() => { logout(); nav('/login'); }}>Keluar</button>
        </div>
      </aside>
      <div className="panel-main">
        <div className="topbar">
          <span>{role === 'admin' ? 'Manajemen LAPANGIN' : 'Operasional lapangan'}</span>
          <span>{tgl} &nbsp;•&nbsp; <b>{nama}</b></span>
        </div>
        <div className="panel-body"><Outlet /></div>
        <div className="panel-footer">LAPANGIN · Panel {role === 'admin' ? 'administrasi' : 'operasional'}</div>
      </div>
    </div>
  );
}
