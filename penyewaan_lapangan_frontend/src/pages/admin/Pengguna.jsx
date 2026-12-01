
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import {
  Badge,
  ConfirmModal,
  Empty,
  Field,
  PageHead,
  Pager,
  usePaged,
  useToast,
} from '../../components/ui';
import { apiDelete, apiGet } from '../../lib/api';
import { ROLE } from '../../lib/laporan';
import { useApp } from '../../store/AppStore';

export default function Pengguna() {
  const { user: me } = useApp();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [hapus, setHapus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [menghapus, setMenghapus] = useState(false);

  const muatPengguna = async () => {
    setLoading(true);

    try {
      const res = await apiGet(
        '/admin/users?page=1&limit=50&sort=created_at&order=desc'
      );

      setUsers(res.data || []);
    } catch (error) {
      toast(error.message || 'Gagal memuat data pengguna.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    muatPengguna();
  }, []);

  const daftar = useMemo(() => {
    const k = q.trim().toLowerCase();

    return users.filter((u) => {
      const nama = String(u.nama || '').toLowerCase();
      const username = String(u.username || '').toLowerCase();
      const userRole = String(u.role || '').toLowerCase();
      const userStatus = String(u.status || '').toLowerCase();

      return (
        (!k || nama.includes(k) || username.includes(k)) &&
        (!role || userRole === role) &&
        (!status || userStatus === status)
      );
    });
  }, [users, q, role, status]);

  const p = usePaged(daftar, 6);

  const konfirmasi = async () => {
    if (!hapus || menghapus) return;

    setMenghapus(true);

    try {
      await apiDelete(`/admin/users/${hapus.id}`);

      setUsers((prev) =>
        prev.filter((u) => Number(u.id) !== Number(hapus.id))
      );

      toast('Pengguna berhasil dihapus.');
      setHapus(null);
    } catch (error) {
      toast(error.message || 'Gagal menghapus pengguna.', 'error');
    } finally {
      setMenghapus(false);
    }
  };

  return (
    <>
      <PageHead
        crumb="Admin / Pengguna"
        title="Pengguna"
        sub="Kelola data dan operasional dalam satu tempat."
        actions={
          <Link className="btn btn-primary" to="/admin/pengguna/baru">
            + Tambah pengguna
          </Link>
        }
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters">
          <Field label="Cari pengguna">
            <div className="search-wrap">
              <Icon name="search" size={16} />
              <input
                className="input"
                placeholder="Nama / username…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  p.setPage(1);
                }}
              />
            </div>
          </Field>

          <Field label="Role">
            <select
              className="select"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                p.setPage(1);
              }}
            >
              <option value="">Semua role</option>
              {Object.entries(ROLE).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Status">
            <select
              className="select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                p.setPage(1);
              }}
            >
              <option value="">Semua status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </Field>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <p className="muted">Memuat data pengguna...</p>
        ) : daftar.length === 0 ? (
          <Empty title="Pengguna tidak ditemukan">
            Ubah kata kunci atau filter.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Nama / Username</th>
                  <th>Nomor HP</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {p.items.map((u) => {
                  const aktif =
                    String(u.status || '').toLowerCase() === 'aktif';

                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="cell-main">{u.nama}</div>
                        <div className="cell-sub">@{u.username}</div>
                      </td>

                      <td>{u.no_hp || '-'}</td>

                      <td>{ROLE[u.role] || u.role}</td>

                      <td>
                        <Badge tone={aktif ? 'green' : 'gray'}>
                          {aktif ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>

                      <td>
                        <div className="actions inline">
                          <Link
                            className="link"
                            to={`/admin/pengguna/${u.id}`}
                          >
                            Edit
                          </Link>

                          {Number(u.id) !== Number(me?.id) && (
                            <button
                              className="link-red"
                              onClick={() => setHapus(u)}
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && daftar.length > 0 && (
          <Pager p={p} label="pengguna" />
        )}
      </div>

      {hapus && (
        <ConfirmModal
          title="Hapus pengguna?"
          sub="Tindakan ini tidak dapat dibatalkan."
          onClose={() => !menghapus && setHapus(null)}
          onConfirm={konfirmasi}
          confirmLabel={
            menghapus ? 'Menghapus...' : 'Ya, hapus pengguna'
          }
          tone="danger"
        >
          <div className="modal-box">
            <b>{hapus.nama}</b>

            <div
              className="muted"
              style={{ fontSize: 13, marginBottom: 8 }}
            >
              @{hapus.username} · {ROLE[hapus.role] || hapus.role}
            </div>

            <span className="muted" style={{ fontSize: 13 }}>
              Akun dengan riwayat booking atau aktivitas tidak bisa
              dihapus. Nonaktifkan akunnya sebagai gantinya.
            </span>
          </div>
        </ConfirmModal>
      )}
    </>
  );
}
