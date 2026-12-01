
import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { Empty, Field, PageHead, useToast } from '../../components/ui';
import { apiGet, getToken } from '../../lib/api';
import { desimalKoma, rupiah, tanggalPanjang, toISO, todayISO } from '../../lib/format';

const API_BASE = '/api';

export default function Rekap() {
  const toast = useToast();

  const awalBulan = toISO(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [lapangan, setLapangan] = useState([]);
  const [form, setForm] = useState({
    dari: awalBulan,
    sampai: todayISO(),
    lap: '',
  });
  const [filter, setFilter] = useState({
    dari: awalBulan,
    sampai: todayISO(),
    lap: '',
  });

  const [hasil, setHasil] = useState({
    baris: [],
    jumlah: 0,
    total: 0,
  });

  const [loading, setLoading] = useState(true);
  const [eksporLoading, setEksporLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let aktif = true;

    const muatLapangan = async () => {
      try {
        const res = await apiGet('/lapangan');

        if (aktif) {
          setLapangan(res.data || []);
        }
      } catch (error) {
        if (aktif) {
          toast(error.message || 'Gagal memuat data lapangan.', 'error');
        }
      }
    };

    muatLapangan();

    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    let aktif = true;

    const muatRekap = async () => {
      setLoading(true);

      try {
        const params = new URLSearchParams({
          dari: filter.dari,
          sampai: filter.sampai,
        });

        if (filter.lap) {
          params.set('lapangan_id', filter.lap);
        }

        const res = await apiGet(`/admin/rekap?${params.toString()}`);

        if (aktif) {
          setHasil(
            res.data || {
              baris: [],
              jumlah: 0,
              total: 0,
            }
          );
        }
      } catch (error) {
        if (aktif) {
          toast(error.message || 'Gagal memuat rekap pendapatan.', 'error');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    };

    muatRekap();

    return () => {
      aktif = false;
    };
  }, [filter]);

  const terapkan = () => {
    if (!form.dari || !form.sampai) {
      setErr('Isi tanggal mulai dan tanggal selesai.');
      return;
    }

    if (form.dari > form.sampai) {
      setErr('Tanggal mulai tidak boleh setelah tanggal selesai.');
      return;
    }

    setErr('');
    setFilter({ ...form });
  };

  const ekspor = async () => {
    if (eksporLoading || loading) return;

    setEksporLoading(true);

    try {
      const params = new URLSearchParams({
        dari: filter.dari,
        sampai: filter.sampai,
      });

      if (filter.lap) {
        params.set('lapangan_id', filter.lap);
      }

      const response = await fetch(
        `${API_BASE}/admin/rekap/export?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        }
      );

      if (!response.ok) {
        let message = 'Gagal mengunduh rekap Excel.';

        try {
          const data = await response.json();
          message = data.message || message;
        } catch {
          // Gunakan pesan default.
        }

        throw new Error(message);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `rekap-pendapatan_${filter.dari}_${filter.sampai}.xlsx`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);

      toast('Rekap Excel berhasil diunduh.');
    } catch (error) {
      toast(error.message || 'Gagal mengunduh rekap.', 'error');
    } finally {
      setEksporLoading(false);
    }
  };

  const jumlahLapangan = useMemo(
    () => hasil.baris.length,
    [hasil.baris]
  );

  return (
    <>
      <PageHead
        crumb="Admin / Rekap pendapatan"
        title="Rekap pendapatan"
        sub="Kelola data dan operasional dalam satu tempat."
        actions={
          <button
            className="btn btn-primary"
            onClick={ekspor}
            disabled={loading || eksporLoading}
          >
            {eksporLoading ? 'Mengunduh...' : 'Ekspor Excel'}
            <Icon name="arrow-down" size={14} />
          </button>
        }
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters four">
          <Field label="Tanggal mulai">
            <input
              type="date"
              className="input"
              value={form.dari}
              onChange={(e) =>
                setForm({ ...form, dari: e.target.value })
              }
            />
          </Field>

          <Field label="Tanggal selesai">
            <input
              type="date"
              className="input"
              value={form.sampai}
              onChange={(e) =>
                setForm({ ...form, sampai: e.target.value })
              }
            />
          </Field>

          <Field label="Lapangan">
            <select
              className="select"
              value={form.lap}
              onChange={(e) =>
                setForm({ ...form, lap: e.target.value })
              }
            >
              <option value="">Semua lapangan</option>

              {lapangan.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama}
                </option>
              ))}
            </select>
          </Field>

          <button
            className="btn btn-primary"
            onClick={terapkan}
            disabled={loading}
          >
            Terapkan
          </button>
        </div>

        {err && (
          <p className="field-error" style={{ marginTop: 10 }}>
            {err}
          </p>
        )}
      </div>

      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="stat">
          <div className="stat-label">Total pendapatan</div>
          <div
            className="stat-value green"
            style={{ fontSize: 30 }}
          >
            {loading ? '...' : rupiah(hasil.total)}
          </div>
        </div>

        <div className="stat">
          <div className="stat-label">Booking berbayar</div>
          <div className="stat-value">
            {loading ? '...' : hasil.jumlah}
          </div>
        </div>

        <div className="stat">
          <div className="stat-label">Lapangan</div>
          <div className="stat-value">
            {loading ? '...' : jumlahLapangan}
          </div>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <p className="muted">Memuat data rekap...</p>
        ) : hasil.baris.length === 0 ? (
          <Empty title="Tidak ada data">
            Pilih lapangan atau rentang tanggal lain.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Lapangan</th>
                  <th>Booking berbayar</th>
                  <th>Pendapatan</th>
                  <th>Kontribusi</th>
                </tr>
              </thead>

              <tbody>
                {hasil.baris.map((r) => (
                  <tr key={r.id}>
                    <td className="cell-main">{r.nama}</td>
                    <td>{r.jumlah}</td>
                    <td className="cell-main">
                      {rupiah(r.pendapatan)}
                    </td>
                    <td className="muted">
                      {desimalKoma(r.persen, 2)}%
                    </td>
                  </tr>
                ))}

                <tr className="total">
                  <td>TOTAL</td>
                  <td>{hasil.jumlah}</td>
                  <td>{rupiah(hasil.total)}</td>
                  <td>{hasil.total ? '100%' : '0%'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="hint" style={{ marginTop: 14 }}>
        Hanya pembayaran yang telah dikonfirmasi yang masuk ke
        pendapatan. Periode {tanggalPanjang(filter.dari)} –{' '}
        {tanggalPanjang(filter.sampai)}.
      </p>
    </>
  );
}
