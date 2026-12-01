
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Field, PageHead, useToast } from '../../components/ui';
import { apiGet, apiPost, apiPut } from '../../lib/api';
import { useApp } from '../../store/AppStore';

const AKSES = {
  penyewa: {
    ya: [
      'Beranda & jadwal',
      'Membuat booking sendiri',
      'Riwayat & pembatalan booking',
      'Bukti booking',
    ],
    tidak: 'Kelola data, konfirmasi pembayaran, dan laporan.',
  },
  petugas: {
    ya: [
      'Dashboard',
      'Jadwal',
      'Buat booking atas nama penyewa',
      'Data booking: konfirmasi, batal, tandai selesai',
    ],
    tidak: 'Kelola lapangan, tarif, pengguna, rekap, dan audit log.',
  },
  admin: {
    ya: [
      'Dashboard',
      'Jenis lapangan, lapangan, dan tarif',
      'Pengguna',
      'Rekap pendapatan & audit log',
    ],
    tidak: 'Membuat booking dan mengonfirmasi pembayaran.',
  },
};

const FORM_AWAL = {
  nama: '',
  username: '',
  no_hp: '',
  password: '',
  role: 'petugas',
  status: 'aktif',
};

export default function FormPengguna() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user: me } = useApp();

  const [f, setF] = useState(FORM_AWAL);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [ditemukan, setDitemukan] = useState(true);

  const lama = Boolean(id);
  const diriSendiri = lama && Number(id) === Number(me?.id);
  const akses = AKSES[f.role] || AKSES.penyewa;

  useEffect(() => {
    let aktif = true;

    const muatPengguna = async () => {
      if (!id) {
        setF(FORM_AWAL);
        setLoading(false);
        return;
      }

      try {
        const res = await apiGet(`/admin/users/${id}`);
        if (!aktif) return;

        const u = res.data;

        if (!u) {
          setDitemukan(false);
          return;
        }

        setF({
          nama: u.nama || '',
          username: u.username || '',
          no_hp: u.no_hp || '',
          password: '',
          role: u.role || 'penyewa',
          status: String(u.status || 'aktif').toLowerCase(),
        });
      } catch (error) {
        if (aktif) {
          setDitemukan(false);
          toast(error.message || 'Gagal memuat pengguna.', 'error');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    };

    muatPengguna();

    return () => {
      aktif = false;
    };
  }, [id]);

  const set = (k) => (e) => {
    const value = e.target.value;

    setErrors((prev) => ({
      ...prev,
      [k]: undefined,
    }));

    setF((prev) => ({
      ...prev,
      [k]: value,
    }));
  };

  const simpan = async (e) => {
    e.preventDefault();

    if (saving) return;

    setErrors({});

    const body = {
      nama: f.nama.trim(),
      username: f.username.trim(),
      no_hp: f.no_hp.trim(),
      role: f.role,
      status: f.status,
    };

    if (f.password.trim()) {
      body.password = f.password;
    }

    if (!lama || f.password.trim()) {
      if (!f.password.trim()) {
        setErrors({ password: 'Password wajib diisi.' });
        return;
      }

      if (f.password.length < 8) {
        setErrors({ password: 'Password minimal 8 karakter.' });
        return;
      }
    }

    setSaving(true);

    try {
      if (lama) {
        await apiPut(`/admin/users/${id}`, body);
        toast('Pengguna berhasil diperbarui.');
      } else {
        await apiPost('/admin/users', {
          ...body,
          password: f.password,
        });
        toast('Pengguna berhasil ditambahkan.');
      }

      nav('/admin/pengguna');
    } catch (error) {
      setErrors(error.errors || {});
      toast(error.message || 'Gagal menyimpan pengguna.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <p className="muted">Memuat data pengguna...</p>
      </div>
    );
  }

  if (lama && !ditemukan) {
    return (
      <div className="card empty">
        <strong>Pengguna tidak ditemukan</strong>
      </div>
    );
  }

  return (
    <>
      <PageHead
        crumb={`Admin / ${lama ? 'Edit' : 'Tambah'} pengguna`}
        title={lama ? 'Edit pengguna' : 'Tambah pengguna'}
        sub="Kelola data dan operasional dalam satu tempat."
      />

      <form
        className="grid-main"
        style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}
        onSubmit={simpan}
        noValidate
      >
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 20 }}>
            Informasi pengguna
          </h2>

          <Field label="Nama lengkap" error={errors.nama}>
            <input
              className={`input${errors.nama ? ' invalid' : ''}`}
              value={f.nama}
              onChange={set('nama')}
            />
          </Field>

          <div className="form-grid">
            <Field label="Username" error={errors.username}>
              <input
                className={`input${errors.username ? ' invalid' : ''}`}
                value={f.username}
                onChange={set('username')}
                autoComplete="off"
              />
            </Field>

            <Field label="Nomor HP" error={errors.no_hp}>
              <input
                className={`input${errors.no_hp ? ' invalid' : ''}`}
                value={f.no_hp}
                onChange={set('no_hp')}
                inputMode="tel"
              />
            </Field>
          </div>

          <Field
            label={lama ? 'Password baru' : 'Password'}
            error={errors.password}
            hint={
              lama
                ? 'Kosongkan jika tidak ingin mengganti password.'
                : 'Minimal 8 karakter.'
            }
          >
            <input
              className={`input${errors.password ? ' invalid' : ''}`}
              type="password"
              autoComplete="new-password"
              value={f.password}
              onChange={set('password')}
            />
          </Field>

          <div className="form-grid">
            <Field label="Role" error={errors.role}>
              <select
                className="select"
                value={f.role}
                onChange={set('role')}
                disabled={diriSendiri}
              >
                <option value="penyewa">Penyewa</option>
                <option value="petugas">Petugas</option>
                <option value="admin">Admin</option>
              </select>
            </Field>

            <Field label="Status akun" error={errors.status}>
              <select
                className="select"
                value={f.status}
                onChange={set('status')}
                disabled={diriSendiri}
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </Field>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => nav('/admin/pengguna')}
              disabled={saving}
            >
              Batal
            </button>

            <button
              className="btn btn-primary"
              type="submit"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan pengguna'}
            </button>
          </div>
        </div>

        <aside className="card">
          <h2 className="card-title">
            Akses{' '}
            {f.role === 'admin'
              ? 'Admin'
              : f.role === 'petugas'
                ? 'Petugas'
                : 'Penyewa'}
          </h2>

          <p className="card-sub">
            Akses mengikuti role yang dipilih.
          </p>

          <ul className="access-list">
            {akses.ya.map((a) => (
              <li key={a}>
                <Icon name="check" size={16} stroke={2.4} />
                {a}
              </li>
            ))}
          </ul>

          <b style={{ fontSize: 13 }}>Tidak memiliki akses ke:</b>

          <p
            className="muted"
            style={{ fontSize: 13, marginTop: 6 }}
          >
            {akses.tidak}
          </p>
        </aside>
      </form>
    </>
  );
}
