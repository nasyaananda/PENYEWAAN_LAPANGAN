
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Field, PageHead, Badge, useToast } from '../../components/ui';
import { useApp } from '../../store/AppStore';
import { bulanTahun } from '../../lib/format';

export default function Profil() {
  const { user, updateProfile, logout } = useApp();
  const nav = useNavigate();
  const toast = useToast();

  const [f, setF] = useState({
    nama: user.nama || '',
    username: user.username || '',
    no_hp: user.no_hp || '',
    password: '',
    konfirmasi: '',
  });

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => {
    setErrors((prev) => ({ ...prev, [k]: undefined }));
    setF((prev) => ({ ...prev, [k]: e.target.value }));
  };

  const simpan = async (e) => {
    e.preventDefault();

    if (saving) return;

    setSaving(true);

    try {
      const r = await updateProfile(f);

      if (!r.ok) {
        setErrors(r.errors || {});
        toast(r.error || 'Gagal menyimpan perubahan.', 'error');
        return;
      }

      setF((prev) => ({
        ...prev,
        password: '',
        konfirmasi: '',
      }));

      setErrors({});
      toast('Perubahan profil berhasil disimpan.');
    } catch (error) {
      toast(error.message || 'Terjadi kesalahan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const keluar = () => {
    logout();
    nav('/login', { replace: true });
  };

  return (
    <>
      <PageHead
        crumb="Penyewa / Profil saya"
        title="Profil saya"
        sub="Kelola informasi pribadi dan keamanan akun kamu."
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '300px 1fr',
          gap: 20,
          alignItems: 'start',
        }}
        className="profil-grid"
      >
        <aside
          className="card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 420,
          }}
        >
          <span className="crumb">Akun penyewa</span>

          <h2 style={{ fontSize: 26, margin: '14px 0 2px' }}>
            {user.nama}
          </h2>

          <p className="muted">@{user.username}</p>

          <div style={{ margin: '14px 0 18px' }}>
            <Badge tone="green">Aktif</Badge>
          </div>

          <hr
            style={{
              border: 0,
              borderTop: '1px solid var(--line)',
              width: '100%',
            }}
          />

          <p
            className="muted"
            style={{ margin: '16px 0 22px', fontSize: 13 }}
          >
            Terdaftar sejak {bulanTahun(user.created_at)}
          </p>

          <span className="muted" style={{ fontSize: 12 }}>
            Role akun
          </span>

          <b style={{ marginTop: 4 }}>Penyewa</b>

          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ marginTop: 'auto' }}
            onClick={keluar}
          >
            Keluar akun
          </button>
        </aside>

        <form className="card" onSubmit={simpan} noValidate>
          <h2 className="card-title" style={{ marginBottom: 20 }}>
            Informasi pribadi
          </h2>

          <div className="form-grid">
            <Field label="Nama lengkap" error={errors.nama}>
              <input
                className="input"
                value={f.nama}
                onChange={set('nama')}
                disabled={saving}
              />
            </Field>

            <Field label="Username" error={errors.username}>
              <input
                className="input"
                value={f.username}
                onChange={set('username')}
                disabled={saving}
              />
            </Field>

            <Field
              label="Nomor HP"
              error={errors.no_hp}
              className="full"
            >
              <input
                className="input"
                value={f.no_hp}
                onChange={set('no_hp')}
                inputMode="tel"
                disabled={saving}
              />
            </Field>
          </div>

          <h2 className="card-title" style={{ margin: '14px 0 16px' }}>
            Keamanan akun
          </h2>

          <div className="form-grid">
            <Field
              label="Password baru"
              error={errors.password}
              hint="Kosongkan jika tidak ingin mengganti password."
            >
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                value={f.password}
                onChange={set('password')}
                disabled={saving}
              />
            </Field>

            <Field
              label="Konfirmasi password"
              error={errors.konfirmasi}
            >
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                placeholder="Ulangi password baru"
                value={f.konfirmasi}
                onChange={set('konfirmasi')}
                disabled={saving}
              />
            </Field>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: 8,
            }}
          >
            <button
              className="btn btn-primary"
              type="submit"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan perubahan'}
            </button>
          </div>
        </form>
      </div>

      <style>{`
        @media (max-width: 860px) {
          .profil-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </>
  );
}
