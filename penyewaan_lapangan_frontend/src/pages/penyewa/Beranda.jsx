
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useApp } from '../../store/AppStore';
import { rupiah } from '../../lib/format';
import { apiGet } from '../../lib/api';

export default function Beranda() {
  const { user } = useApp();
  const nav = useNavigate();

  const [lapangan, setLapangan] = useState([]);
  const [jenis, setJenis] = useState([]);
  const [jenisId, setJenisId] = useState(0);
  const [q, setQ] = useState('');
  const [urut, setUrut] = useState('nama');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let aktif = true;

    async function muatData() {
      try {
        setLoading(true);
        setError('');

        const [hasilLapangan, hasilJenis] = await Promise.all([
          apiGet('/lapangan'),
          apiGet('/jenis'),
        ]);

        if (!aktif) return;

        setLapangan(hasilLapangan.data || []);
        setJenis(hasilJenis.data || []);
      } catch (err) {
        if (aktif) {
          setError(err.message || 'Gagal memuat data lapangan.');
        }
      } finally {
        if (aktif) setLoading(false);
      }
    }

    muatData();

    return () => {
      aktif = false;
    };
  }, []);

  const kartu = useMemo(() => {
    return lapangan
      .map((l) => ({
        ...l,
        mulai: Number(l.harga_mulai) || 0,
        sisa: Number(l.slot_kosong_hari_ini) || 0,
        jenisNama: l.jenis_nama || jenis.find(
          (j) => Number(j.id) === Number(l.jenis_id)
        )?.nama || '-',
      }))
      .filter((l) => {
        const cocokJenis = !jenisId || Number(l.jenis_id) === Number(jenisId);
        const cocokNama = (l.nama || '').toLowerCase().includes(
          q.trim().toLowerCase()
        );

        return cocokJenis && cocokNama;
      })
      .sort((a, b) => (
        urut === 'murah'
          ? a.mulai - b.mulai
          : urut === 'mahal'
            ? b.mulai - a.mulai
            : a.nama.localeCompare(b.nama)
      ));
  }, [lapangan, jenis, jenisId, q, urut]);

  const lihat = (id) => {
    const tujuan = `/jadwal?lapangan=${id}`;

    nav(user ? tujuan : '/login', {
      state: { from: tujuan },
    });
  };

  return (
    <>
      <section className="hero">
        <div className="hero-body">
          <span className="hero-chip">SATU PLATFORM, SEMUA MAIN</span>
          <h1>Waktunya main,<br />tanpa ribet cari lapangan.</h1>
          <p>Pilih olahraga. Tentukan jadwal. Ajak tim terbaikmu.</p>
        </div>

        <div
          className="hero-img"
          style={{ backgroundImage: 'url(/images/hero.jpg)' }}
          role="img"
          aria-label="Lapangan sepak bola saat malam"
        />
      </section>

      <div className="section-head">
        <div>
          <h2>Temukan lapanganmu</h2>
          <p className="muted" style={{ marginTop: 4 }}>
            {jenis.length} pilihan olahraga. Satu langkah lebih dekat untuk bergerak.
          </p>
        </div>

        <div className="toolbar">
          <div className="search-wrap">
            <Icon name="search" size={16} />
            <input
              className="input"
              placeholder="Cari nama lapangan…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Cari nama lapangan"
            />
          </div>

          <select
            className="select"
            style={{ width: 190 }}
            value={urut}
            onChange={(e) => setUrut(e.target.value)}
            aria-label="Urutkan"
          >
            <option value="nama">Urut nama A–Z</option>
            <option value="murah">Harga termurah</option>
            <option value="mahal">Harga tertinggi</option>
          </select>
        </div>
      </div>

      <div className="chips" role="group" aria-label="Filter jenis">
        <button
          className={`chip-filter${!jenisId ? ' active' : ''}`}
          onClick={() => setJenisId(0)}
        >
          Semua
        </button>

        {jenis.map((j) => (
          <button
            key={j.id}
            className={`chip-filter${Number(jenisId) === Number(j.id) ? ' active' : ''}`}
            onClick={() => setJenisId(Number(j.id))}
          >
            {j.nama}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card empty">
          <p>Memuat daftar lapangan...</p>
        </div>
      ) : error ? (
        <div className="card empty">
          <strong>Gagal memuat lapangan</strong>
          <p>{error}</p>
          <button
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Coba lagi
          </button>
        </div>
      ) : kartu.length === 0 ? (
        <div className="card empty">
          <strong>Lapangan tidak ditemukan</strong>
          Coba ubah kata kunci atau pilih jenis lain.
        </div>
      ) : (
        <div className="court-grid">
          {kartu.map((l) => {
            const perawatan = l.status !== 'aktif';

            const chip = perawatan
              ? ['warn', 'Perawatan']
              : l.sisa > 0
                ? ['ok', 'Tersedia hari ini']
                : ['full', 'Penuh hari ini'];

            return (
              <article className="court-card" key={l.id}>
                <div className="court-img">
                  <img
                    src={l.gambar}
                    alt={`Foto ${l.nama}`}
                    loading="lazy"
                  />
                  <span className={`court-status ${chip[0]}`}>
                    <i />
                    {chip[1]}
                  </span>
                </div>

                <div className="court-body">
                  <span className="court-type">{l.jenisNama}</span>
                  <h3 className="court-name">{l.nama}</h3>
                  <p className="court-price">
                    Mulai {rupiah(l.mulai)} / jam
                  </p>

                  {perawatan ? (
                    <span
                      className="muted"
                      style={{ fontSize: 13, fontWeight: 500 }}
                    >
                      Sementara tidak tersedia
                    </span>
                  ) : (
                    <button
                      className="link"
                      style={{ textAlign: 'left' }}
                      onClick={() => lihat(l.id)}
                    >
                      Lihat jadwal →
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
