
import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import {
  Badge,
  ConfirmModal,
  Empty,
  Field,
  Modal,
  PageHead,
  useToast,
} from '../../components/ui';
import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
} from '../../lib/api';

export default function JenisLapangan() {
  const toast = useToast();

  const [jenis, setJenis] = useState([]);
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [hapus, setHapus] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const muatJenis = useCallback(async () => {
    try {
      const result = await apiGet('/admin/jenis');
      setJenis(result.data || []);
    } catch (error) {
      toast(error.message || 'Gagal mengambil data jenis lapangan.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muatJenis();
  }, [muatJenis]);

  const daftar = useMemo(() => {
    const keyword = q.trim().toLowerCase();

    return jenis.filter((j) =>
      j.nama.toLowerCase().includes(keyword)
    );
  }, [jenis, q]);

  const simpan = async (e) => {
    e.preventDefault();

    if (!form.nama.trim()) {
      setErr('Nama jenis lapangan wajib diisi.');
      return;
    }

    setSaving(true);
    setErr('');

    try {
      const body = {
        nama: form.nama.trim(),
        status: form.status,
      };

      if (form.id) {
        await apiPut(`/admin/jenis/${form.id}`, body);
        toast('Jenis lapangan berhasil diperbarui.');
      } else {
        await apiPost('/admin/jenis', body);
        toast('Jenis lapangan berhasil ditambahkan.');
      }

      setForm(null);
      await muatJenis();
    } catch (error) {
      setErr(error.errors?.nama || error.message || 'Gagal menyimpan jenis lapangan.');
    } finally {
      setSaving(false);
    }
  };

  const konfirmasiHapus = async () => {
    if (!hapus) return;

    try {
      await apiDelete(`/admin/jenis/${hapus.id}`);
      toast('Jenis lapangan berhasil dihapus.');
      setHapus(null);
      await muatJenis();
    } catch (error) {
      toast(error.message || 'Gagal menghapus jenis lapangan.', 'error');
      setHapus(null);
    }
  };

  return (
    <>
      <PageHead
        crumb="Admin / Jenis lapangan"
        title="Jenis lapangan"
        sub="Kelola data dan operasional dalam satu tempat."
        actions={
          <button
            className="btn btn-primary"
            onClick={() => {
              setErr('');
              setForm({ nama: '', status: 'aktif' });
            }}
          >
            + Tambah jenis
          </button>
        }
      />

      <div className="card" style={{ marginBottom: 20, maxWidth: 520 }}>
        <Field label="Cari jenis">
          <div className="search-wrap">
            <Icon name="search" size={16} />
            <input
              className="input"
              placeholder="Nama jenis lapangan…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </Field>
      </div>

      <div className="card">
        {loading ? (
          <p className="hint">Memuat data jenis lapangan...</p>
        ) : daftar.length === 0 ? (
          <Empty title="Jenis tidak ditemukan">
            Coba kata kunci lain.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama</th>
                  <th>Jumlah lapangan</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {daftar.map((j) => (
                  <tr key={j.id}>
                    <td className="muted">
                      #{String(j.id).padStart(3, '0')}
                    </td>

                    <td className="cell-main">{j.nama}</td>

                    <td>
                      {Number(j.jumlah_lapangan || 0)} lapangan
                    </td>

                    <td>
                      <Badge
                        tone={j.status === 'aktif' ? 'green' : 'gray'}
                      >
                        {j.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>

                    <td>
                      <div className="actions inline">
                        <button
                          className="link"
                          onClick={() => {
                            setErr('');
                            setForm({
                              id: j.id,
                              nama: j.nama,
                              status: j.status,
                            });
                          }}
                        >
                          Edit
                        </button>

                        <button
                          className="link-red"
                          onClick={() => setHapus(j)}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="hint" style={{ marginTop: 16 }}>
          {daftar.length} jenis lapangan
        </p>
      </div>

      {form && (
        <Modal
          title={form.id ? 'Edit jenis lapangan' : 'Tambah jenis lapangan'}
          onClose={() => !saving && setForm(null)}
        >
          <p className="modal-sub">
            Jenis dipakai untuk mengelompokkan lapangan di beranda.
          </p>

          <form onSubmit={simpan} noValidate>
            <Field label="Nama jenis lapangan" error={err}>
              <input
                className="input"
                autoFocus
                placeholder="Contoh: Futsal"
                value={form.nama}
                onChange={(e) => {
                  setErr('');
                  setForm({ ...form, nama: e.target.value });
                }}
              />
            </Field>

            <Field label="Status">
              <select
                className="select"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value })
                }
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </Field>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={saving}
                onClick={() => setForm(null)}
              >
                Batal
              </button>

              <button
                className="btn btn-primary"
                type="submit"
                disabled={saving}
              >
                {saving ? 'Menyimpan...' : 'Simpan jenis'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {hapus && (
        <ConfirmModal
          title="Hapus jenis lapangan?"
          sub="Tindakan ini tidak dapat dibatalkan."
          onClose={() => setHapus(null)}
          onConfirm={konfirmasiHapus}
          confirmLabel="Ya, hapus"
          tone="danger"
        >
          <div className="modal-box">
            <b>{hapus.nama}</b>
            <span className="muted" style={{ fontSize: 13 }}>
              Jenis yang masih dipakai lapangan tidak bisa dihapus.
            </span>
          </div>
        </ConfirmModal>
      )}
    </>
  );
}
