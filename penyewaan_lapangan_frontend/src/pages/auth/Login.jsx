
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import AuthShell from './AuthShell';
import Icon from '../../components/Icon';
import { Field } from '../../components/ui';
import { useApp } from '../../store/AppStore';
import { homeOf } from '../../lib/booking';

export default function Login() {
  const { login } = useApp();

  const nav = useNavigate();
  const loc = useLocation();

  const [f, setF] = useState({
    username: '',
    password: '',
  });

  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();

    if (!f.username.trim() || !f.password) {
      setError('Isi username dan password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const r = await login(f.username, f.password);

      if (!r.ok) {
        setError(r.error);
        return;
      }

      const from = loc.state?.from;

      nav(
        from && r.user.role === 'penyewa'
          ? from
          : homeOf(r.user.role),
        { replace: true }
      );
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <h1>Selamat datang kembali.</h1>

      <p className="muted">
        Masuk untuk melanjutkan aktivitas olahraga kamu.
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

        <Field label="Username">
          <input
            className="input"
            autoComplete="username"
            placeholder="Masukkan username"
            value={f.username}
            disabled={loading}
            onChange={(e) => {
              setError('');
              setF({
                ...f,
                username: e.target.value,
              });
            }}
          />
        </Field>

        <Field
          label="Password"
          hint="Gunakan akun yang sudah terdaftar."
        >
          <div className="input-wrap">
            <input
              className="input"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan password"
              value={f.password}
              disabled={loading}
              onChange={(e) => {
                setError('');
                setF({
                  ...f,
                  password: e.target.value,
                });
              }}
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
            >
              <Icon name={show ? 'eye-off' : 'eye'} />
            </button>
          </div>
        </Field>

        <button
          className="btn btn-primary btn-block"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Memproses...' : 'Masuk'}

          {!loading && (
            <Icon name="arrow-right" size={16} />
          )}
        </button>
      </form>

      <p className="auth-alt">
        Belum punya akun?{' '}
        <Link className="link" to="/daftar">
          Daftar sekarang
        </Link>
      </p>
    </AuthShell>
  );
}
