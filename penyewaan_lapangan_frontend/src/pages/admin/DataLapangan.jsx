
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import {
  Badge,
  ConfirmModal,
  Empty,
  Field,
  PageHead,
  useToast,
} from '../../components/ui';
import { apiDelete, apiGet } from '../../lib/api';
import { rentangJam } from '../../lib/format';

export default function DataLapangan() {
  const toast = useToast();

  const [lapangan, setLapangan] = useState([]);
  const [jenis, setJenis] = useState([]);
  const [q, setQ] = useState('');
  const [jenisId, setJenisId] = useState('');
  const [status, setStatus] = useState('');
  const [hapus, setHapus] = useState(null);

  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  const muatData = useCallback(async () => {
    try {
      const [hasilLapangan, hasilJenis] = await Promise.all([
        apiGet('/lapangan'),
        apiGet('/jenis'),
      ]);

      setLapangan(hasilLapangan.data || []);
      setJenis(hasilJenis.data || []);
    } catch (error) {
      toast(error.message || 'Gagal mengambil data lapangan.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muatData();
  }, [muatData]);

  const daftar = useMemo(() => {
    return lapangan.filter((l) =>
      l.nama.toLowerCase().includes(q.trim().toLowerCase()) &&
      (!jenisId || Number(l.jenis_id) === Number(jenisId)) &&
      (!status || l.status === status)
    );
  }, [lapangan, q, jenisId, status]);

  const konfirmasi = async () => {
    if (!hapus || deleting) return;

    setDeleting(true);

    try {
      await apiDelete(`/admin/lapangan/${hapus.id}`);

      toast('Lapangan berhasil dihapus.');
      setHapus(null);
      await muatData();
    } catch (error) {
      toast(error.message || 'Gagal menghapus lapangan.', 'error');
      setHapus(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHead
        crumb="Admin / Data lapangan"
        title="Data lapangan"
        sub="Kelola data dan operasional dalam satu tempat."
        actions={
          <Link className="btn btn-primary" to="/admin/lapangan/baru">
            + Tambah lapangan
          </Link>
        }
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters">
          <Field label="Cari lapangan">
            <div className="search-wrap">
              <Icon name="search" size={16} />
              <input
                className="input"
                placeholder="Nama lapangan…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </Field>

          <Field label="Jenis">
            <select
              className="select"
              value={jenisId}
              onChange={(e) => setJenisId(e.target.value)}
            >
              <option value="">Semua jenis</option>
              {jenis.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nama}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Status">
            <select
              className="select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Semua status</option>
              <option value="aktif">Aktif</option>
              <option value="perawatan">Perawatan</option>
            </select>
          </Field>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <p className="hint">Memuat data lapangan...</p>
        ) : daftar.length === 0 ? (
          <Empty title="Lapangan tidak ditemukan">
            Ubah filter di atas.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Lapangan / Jenis</th>
                  <th>Jam operasional</th>
                  <th>Mulai lampu</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {daftar.map((l) => {
                  const jenisNama =
                    l.jenis_nama ||
                    jenis.find((j) => Number(j.id) === Number(l.jenis_id))?.nama ||
                    '-';

                  return (
                    <tr key={l.id}>
                      <td>
                        <div className="row">
                          <img
                            className="thumb"
                            src={l.gambar || ''}
                            alt=""
                          />
                          <div>
                            <div className="cell-main">{l.nama}</div>
                            <div className="cell-sub">{jenisNama}</div>
                          </div>
                        </div>
                      </td>

                      <td>
                        {rentangJam(l.jam_buka, l.jam_tutup)}
                      </td>

                      <td>
                        {String(l.jam_mulai_lampu || '')
                          .slice(0, 5)
                          .replace(':', '.') || '-'}
                      </td>

                      <td>
                        <Badge
                          tone={l.status === 'aktif' ? 'green' : 'amber'}
                        >
                          {l.status === 'aktif' ? 'Aktif' : 'Perawatan'}
                        </Badge>
                      </td>

                      <td>
                        <div className="actions inline">
                          <Link
                            className="link"
                            to={`/admin/lapangan/${l.id}`}
                          >
                            Edit
                          </Link>

                          <button
                            className="link-red"
                            onClick={() => setHapus(l)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="hint" style={{ marginTop: 16 }}>
          Menampilkan {daftar.length} dari {lapangan.length} lapangan
        </p>
      </div>

      {hapus && (
        <ConfirmModal
          title="Hapus lapangan?"
          sub="Tindakan ini tidak dapat dibatalkan."
          onClose={() => !deleting && setHapus(null)}
          onConfirm={konfirmasi}
          confirmLabel={deleting ? 'Menghapus...' : 'Ya, hapus lapangan'}
          tone="danger"
        >
          <div className="modal-box">
            <b>{hapus.nama}</b>
            <span className="muted" style={{ fontSize: 13 }}>
              Lapangan dengan riwayat booking tidak bisa dihapus.
              Ubah statusnya menjadi Perawatan.
            </span>
          </div>
        </ConfirmModal>
      )}
    </>
  );
}
