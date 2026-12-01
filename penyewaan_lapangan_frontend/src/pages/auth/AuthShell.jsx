import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Logo } from '../../components/ui';

export default function AuthShell({ children }) {
  return (
    <div className="auth">
      <section className="auth-art" style={{ backgroundImage: 'url(/images/hero.jpg)' }}>
        <Logo light />
        <div>
          <div className="auth-eyebrow">Ruang untuk bergerak</div>
          <h2>Lapangan siap.<br />Giliran kamu main.</h2>
          <p>Temukan lapangan favorit, pilih jadwal, dan bawa permainanmu ke level berikutnya.</p>
        </div>
        <div className="auth-foot">01 — BOOK. PLAY. REPEAT.</div>
      </section>
      <section className="auth-main">
        <div className="auth-top"><Link to="/" className="link">Kembali ke beranda <Icon name="arrow-up-right" size={12} /></Link></div>
        <div className="auth-form">{children}</div>
        <div className="auth-copy">© 2026 LAPANGIN. Semua hak dilindungi.</div>
      </section>
    </div>
  );
}
