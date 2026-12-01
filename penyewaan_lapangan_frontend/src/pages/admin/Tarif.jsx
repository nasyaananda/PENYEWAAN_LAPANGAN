
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Empty, Field, PageHead, useToast } from '../../components/ui';
import { apiGet } from '../../lib/api';
import { rupiah } from '../../lib/format';

export default function Tarif() {
  const nav = useNavigate();
  const toast = useToast();

  const [lapangan, setLapangan] = useState([]);
  const [tarif, setTarif] = useState([]);
  const [lapId, setLapId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;

    const muatData = async () => {
      try {
        const [resLapangan, resTarif] = await Promise.all([
          apiGet('/lapangan'),
          apiGet('/admin/tarif'),
        ]);

        if (!aktif) return;

        setLapangan(resLapangan.data || []);
        setTarif(resTarif.data || []);
      } catch (error) {
        if (aktif) {
          toast(error.message || 'Gagal memuat data tarif.', 'error');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    };

    muatData();

    return () => {
      aktif = false;
    };
  }, []);

  const daftar = useMemo(
    () => lapangan.filter(
      (l) => !lapId || Number(l.id) === Number(lapId)
    ),
    [lapangan, lapId]
  );

  // Backend mengirim satu baris tarif untuk setiap lapangan.
  const ambilTarif = (id) =>
    tarif.find((t) => Number(t.lapangan_id) === Number(id));

  const fmt = (nilai) =>
    Number(nilai) > 0
      ? rupiah(Number(nilai))
      : <span className="muted">Belum diatur</span>;

  return (
    <>
      <PageHead
        crumb="Admin / Tarif"
        title="Tarif"
        sub="Kelola data dan operasional dalam satu tempat."
        actions={
          <button
            className="btn btn-primary"
            disabled={lapangan.length === 0}
            onClick={() => {
              if (lapangan.length > 0) {
                nav(`/admin/tarif/${lapangan[0].id}`);
              }
            }}
          >
            + Atur tarif
          </button>
        }
      />

      <div className="card" style={{ marginBottom: 20, maxWidth: 520 }}>
        <Field label="Lapangan">
          <select
            className="select"
            value={lapId}
            onChange={(e) => setLapId(e.target.value)}
          >
            <option value="">Semua lapangan</option>
            {lapangan.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nama}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="card">
        {loading ? (
          <p className="muted">Memuat data tarif...</p>
        ) : daftar.length === 0 ? (
          <Empty title="Belum ada lapangan" />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th rowSpan={2}>Lapangan</th>
                  <th colSpan={2}>Weekday · Senin–Jumat</th>
                  <th colSpan={2}>Weekend · Sabtu–Minggu</th>
                  <th rowSpan={2}>Aksi</th>
                </tr>
                <tr>
                  <th>Siang</th>
                  <th>Malam</th>
                  <th>Siang</th>
                  <th>Malam</th>
                </tr>
              </thead>

              <tbody>
                {daftar.map((l) => {
                  const t = ambilTarif(l.id);

                  return (
                    <tr key={l.id}>
                      <td className="cell-main">{l.nama}</td>
                      <td>{fmt(t?.weekday_siang)}</td>
                      <td>{fmt(t?.weekday_malam)}</td>
                      <td>{fmt(t?.weekend_siang)}</td>
                      <td>{fmt(t?.weekend_malam)}</td>
                      <td>
                        <Link
                          className="link"
                          to={`/admin/tarif/${l.id}`}
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="hint" style={{ marginTop: 16 }}>
          Tarif per jam. Siang tanpa lampu, malam memakai lampu mulai jam
          lampu masing-masing lapangan.
        </p>
      </div>
    </>
  );
}
