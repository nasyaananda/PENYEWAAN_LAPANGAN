
import { useEffect, useState } from 'react';
import { Empty, Field, PageHead, Pager, usePaged } from '../../components/ui';
import { apiGet } from '../../lib/api';
import { AKSI, ROLE } from '../../lib/laporan';
import { waktuLog } from '../../lib/format';

export default function AuditLog() {
  const [users, setUsers] = useState([]);
  const [uid, setUid] = useState('');
  const [aksi, setAksi] = useState('');
  const [tgl, setTgl] = useState('');
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const p = usePaged(audit, 8);

  useEffect(() => {
    let aktif = true;

    const muatUsers = async () => {
      try {
        const res = await apiGet('/admin/users?page=1&limit=50');
        if (aktif) setUsers(res.data || []);
      } catch (err) {
        if (aktif) setError(err.message || 'Gagal memuat pengguna.');
      }
    };

    muatUsers();

    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    let aktif = true;

    const muatAudit = async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({
          page: '1',
          limit: '50',
          order: 'desc',
        });

        if (uid) params.set('user_id', uid);
        if (aksi) params.set('aksi', aksi);
        if (tgl) params.set('tanggal', tgl);

        const res = await apiGet(`/admin/audit?${params.toString()}`);

        if (aktif) {
          setAudit(res.data || []);
        }
      } catch (err) {
        if (aktif) {
          setError(err.message || 'Gagal memuat audit log.');
          setAudit([]);
        }
      } finally {
        if (aktif) setLoading(false);
      }
    };

    muatAudit();

    return () => {
      aktif = false;
    };
  }, [uid, aksi, tgl]);

  const reset = (setter) => (e) => {
    setter(e.target.value);
    p.setPage(1);
  };

  return (
    <>
      <PageHead
        crumb="Admin / Audit log"
        title="Audit log"
        sub="Kelola data dan operasional dalam satu tempat."
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters">
          <Field label="Pengguna">
            <select
              className="select"
              value={uid}
              onChange={reset(setUid)}
            >
              <option value="">Semua pengguna</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Aktivitas">
            <select
              className="select"
              value={aksi}
              onChange={reset(setAksi)}
            >
              <option value="">Semua aktivitas</option>
              {Object.entries(AKSI).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Tanggal">
            <input
              type="date"
              className="input"
              value={tgl}
              onChange={reset(setTgl)}
            />
          </Field>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Jejak aktivitas sistem</h2>

        <p className="card-sub" style={{ marginBottom: 16 }}>
          Catatan aktivitas bersifat hanya baca dan tidak dapat diubah.
        </p>

        {error && (
          <p className="field-error" style={{ marginBottom: 14 }}>
            {error}
          </p>
        )}

        {loading ? (
          <p className="muted">Memuat aktivitas...</p>
        ) : audit.length === 0 ? (
          <Empty title="Tidak ada aktivitas">
            Ubah filter di atas.
          </Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Pengguna / role</th>
                    <th>Aktivitas</th>
                    <th>Kode booking</th>
                    <th>Waktu (WIB)</th>
                  </tr>
                </thead>

                <tbody>
                  {p.items.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div className="cell-main">
                          {a.user_nama || '—'}
                        </div>
                        <div className="cell-sub">
                          {ROLE[a.user_role] || a.user_role || '—'}
                        </div>
                      </td>

                      <td>{a.keterangan || a.aksi}</td>

                      <td className="cell-main">
                        {a.booking_kode || '—'}
                      </td>

                      <td className="muted">
                        {waktuLog(a.waktu)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pager p={p} label="aktivitas" />
          </>
        )}
      </div>
    </>
  );
}
