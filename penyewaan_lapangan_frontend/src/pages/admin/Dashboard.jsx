
import { useEffect, useMemo, useState } from 'react';
import { PageHead } from '../../components/ui';
import { apiGet } from '../../lib/api';
import { BULAN, desimalKoma, jamDariStamp, rupiah, toISO } from '../../lib/format';

export default function Dashboard() {
  const opsiBulan = useMemo(() => {
    const d = new Date();

    return [0, 1, 2].map((i) => {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1);

      return {
        v: toISO(x).slice(0, 7),
        label: `${BULAN[x.getMonth()]} ${x.getFullYear()}`,
        nama: BULAN[x.getMonth()],
      };
    });
  }, []);

  const [bulan, setBulan] = useState(opsiBulan[0].v);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ob = opsiBulan.find((o) => o.v === bulan) || opsiBulan[0];

  useEffect(() => {
    let aktif = true;

    const muatDashboard = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await apiGet(
          `/admin/dashboard?bulan=${bulan}`
        );

        if (aktif) {
          setData(res.data);
        }
      } catch (err) {
        if (aktif) {
          setError(err.message || 'Gagal memuat dashboard.');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    };

    muatDashboard();

    return () => {
      aktif = false;
    };
  }, [bulan]);

  const kosong = {
    lapangan: { total: 0, aktif: 0, perawatan: 0 },
    pengguna: { total: 0, penyewa: 0, petugas: 0, admin: 0 },
    booking_berbayar: 0,
    pendapatan: 0,
    pendapatan_per_minggu: [0, 0, 0, 0],
    aktivitas_terbaru: [],
  };

  const d = data || kosong;
  const minggu = d.pendapatan_per_minggu || [0, 0, 0, 0];

  const maks = Math.max(
    5,
    Math.ceil(Math.max(...minggu) / 1e6 / 5) * 5
  );

  const ticks = [0, 1, 2, 3].map((i) => (maks / 3) * i);

  const W = 640;
  const H = 250;
  const L = 34;
  const T = 28;
  const B = 28;
  const ph = H - T - B;
  const bw = 56;
  const gap = (W - L - 20 - bw * 4) / 4;

  const y = (v) => T + ph - (v / maks) * ph;

  const komposisi = [
    ['Penyewa', d.pengguna.penyewa],
    ['Petugas', d.pengguna.petugas],
    ['Admin', d.pengguna.admin],
  ];

  return (
    <>
      <PageHead
        crumb="Admin / Dashboard"
        title="Dashboard"
        sub="Gambaran performa dan aktivitas seluruh lapangan."
        actions={
          <select
            className="select"
            style={{ width: 180 }}
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            aria-label="Pilih bulan"
          >
            {opsiBulan.map((o) => (
              <option key={o.v} value={o.v}>
                {o.label}
              </option>
            ))}
          </select>
        }
      />

      {error && (
        <div className="card" style={{ marginBottom: 20 }}>
          <p className="field-error">{error}</p>
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Total lapangan</div>
          <div className="stat-value">
            {loading ? '...' : d.lapangan.total}
          </div>
          <div className="stat-note">
            {d.lapangan.aktif} aktif · {d.lapangan.perawatan} perawatan
          </div>
        </div>

        <div className="stat">
          <div className="stat-label">Pengguna</div>
          <div className="stat-value">
            {loading ? '...' : d.pengguna.total}
          </div>
          <div className="stat-note">
            {d.pengguna.penyewa} penyewa · {d.pengguna.petugas} petugas ·{' '}
            {d.pengguna.admin} admin
          </div>
        </div>

        <div className="stat">
          <div className="stat-label">Booking bulan ini</div>
          <div className="stat-value">
            {loading ? '...' : d.booking_berbayar}
          </div>
          <div className="stat-note">
            Booking berbayar · {ob.nama}
          </div>
        </div>

        <div className="stat">
          <div className="stat-label">Pendapatan bulan ini</div>
          <div
            className="stat-value green"
            style={{ fontSize: 30 }}
          >
            {loading ? '...' : rupiah(d.pendapatan)}
          </div>
          <div className="stat-note">
            Pembayaran diterima · {ob.nama}
          </div>
        </div>
      </div>

      <div
        className="grid-main"
        style={{
          gridTemplateColumns: 'minmax(0,1fr) 340px',
          marginBottom: 20,
        }}
      >
        <div className="card">
          <h2 className="card-title">Pendapatan {ob.nama}</h2>
          <p className="card-sub">
            Pembayaran diterima per minggu · dalam juta rupiah
          </p>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            width="100%"
            role="img"
            aria-label={`Grafik pendapatan per minggu bulan ${ob.nama}`}
            style={{ marginTop: 10 }}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={L}
                  x2={W - 10}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="#e8edf0"
                />
                <text
                  x={L - 8}
                  y={y(t) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#6b7c8a"
                >
                  {desimalKoma(t, 1)}
                </text>
              </g>
            ))}

            {minggu.map((v, i) => {
              const jt = Number(v) / 1e6;
              const x = L + 16 + i * (bw + gap) + gap / 2;
              const last = i === 3;

              return (
                <g key={i}>
                  <rect
                    x={x}
                    y={y(jt)}
                    width={bw}
                    height={Math.max(2, T + ph - y(jt))}
                    rx="5"
                    fill={last ? '#15855a' : '#9ecdb6'}
                  />

                  <text
                    x={x + bw / 2}
                    y={y(jt) - 8}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="600"
                    fill="#15855a"
                  >
                    {desimalKoma(jt, 2)}
                  </text>

                  <text
                    x={x + bw / 2}
                    y={H - 8}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#6b7c8a"
                  >
                    Minggu {i + 1}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 22 }}>
            Komposisi pengguna
          </h2>

          {komposisi.map(([k, n]) => (
            <div className="comp-row" key={k}>
              <div className="row">
                <span>{k}</span>
                <b>{loading ? '...' : n}</b>
              </div>

              <div className="bars-track">
                <div
                  className="bars-fill"
                  style={{
                    width: `${
                      d.pengguna.total
                        ? (n / d.pengguna.total) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Aktivitas terbaru</h2>

        {loading ? (
          <p className="muted">Memuat aktivitas...</p>
        ) : d.aktivitas_terbaru.length === 0 ? (
          <p className="muted">Belum ada aktivitas terbaru.</p>
        ) : (
          <ul className="activity">
            {d.aktivitas_terbaru.map((a) => (
              <li key={a.id}>
                <time>{jamDariStamp(a.waktu)}</time>

                <span>
                  {a.user_nama || 'Pengguna'} — {a.keterangan}
                  {a.booking_kode ? ` (${a.booking_kode})` : ''}.
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
