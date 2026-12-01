
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import AuthShell from './AuthShell';
import Icon from '../../components/Icon';
import { Field } from '../../components/ui';
import { useApp } from '../../store/AppStore';

export default function Register() {
  const { register } = useApp();

  const nav = useNavigate();

  const [f, setF] = useState({
    nama: '',
    username: '',
    password: '',
    no_hp: '',
  });

  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => {
    setErrors((prev) => ({
      ...prev,
      [k]: undefined,
    }));

    setError('');

    setF((prev) => ({
      ...prev,
      [k]: e.target.value,
    }));
  };

  const submit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setErrors({});
    setError('');

    try {
      const r = await register(f);

      if (!r.ok) {
        setErrors(r.errors || {});
        setError(r.error || 'Pendaftaran gagal.');
        return;
      }

      nav('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat mendaftar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <h1>Mulai langkah aktifmu.</h1>

      <p className="muted">
        Daftar dan temukan waktu terbaik untuk bermain.
      </p>

      <form onSubmit={submit} noValidate>
        {error && (
          <div
            className="alert alert-red"
            role="alert"
            style={{ marginBottom: 18 }}
          >
            {error}
          </div>
        )}

        <Field label="Nama lengkap" error={errors.nama}>
          <input
            className={`input${errors.nama ? ' invalid' : ''}`}
            placeholder="Masukkan nama lengkap"
            value={f.nama}
            onChange={set('nama')}
            autoComplete="name"
            disabled={loading}
          />
        </Field>

        <Field label="Username" error={errors.username}>
          <input
            className={`input${errors.username ? ' invalid' : ''}`}
            placeholder="Buat username"
            value={f.username}
            onChange={set('username')}
            autoComplete="username"
            disabled={loading}
          />
        </Field>

        <Field label="Password" error={errors.password}>
          <div className="input-wrap">
            <input
              className={`input${errors.password ? ' invalid' : ''}`}
              type={show ? 'text' : 'password'}
              placeholder="Minimal 8 karakter"
              value={f.password}
              onChange={set('password')}
              autoComplete="new-password"
              disabled={loading}
            />

            <button
              type="button"
              className="eye"
              onClick={() => setShow(!show)}
              aria-label={
                show
                  ? 'Sembunyikan password'
                  : 'Tampilkan password'
              }
              disabled={loading}
            >
              <Icon name={show ? 'eye-off' : 'eye'} />
            </button>
          </div>
        </Field>

        <Field label="Nomor HP" error={errors.no_hp}>
          <input
            className={`input${errors.no_hp ? ' invalid' : ''}`}
            inputMode="tel"
            placeholder="08xxxxxxxxxx"
            value={f.no_hp}
            onChange={set('no_hp')}
            autoComplete="tel"
            disabled={loading}
          />
        </Field>

        <p className="hint" style={{ marginBottom: 14 }}>
          Dengan mendaftar, kamu menyetujui Syarat &amp; Ketentuan.
        </p>

        <button
          className="btn btn-primary btn-block"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Memproses...' : 'Daftar sekarang'}

          {!loading && (
            <Icon name="arrow-right" size={16} />
          )}
        </button>
      </form>

      <p className="auth-alt">
        Sudah punya akun?{' '}
        <Link className="link" to="/login">
          Masuk
        </Link>
      </p>
    </AuthShell>
  );
}
