
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import SlotGrid, { Legend } from '../../components/SlotGrid';
import { Field, PageHead } from '../../components/ui';
import { apiGet } from '../../lib/api';
import { toggleSelection, jamLabel, labelTarif } from '../../lib/booking';
import {
  rentangJam,
  rupiah,
  tanggalHari,
  tanggalPanjang,
  todayISO,
} from '../../lib/format';

export default function Jadwal() {
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();

  const [lapangan, setLapangan] = useState([]);
  const [detail, setDetail] = useState(null);
  const [jadwal, setJadwal] = useState(null);

  const [fLap, setFLap] = useState(sp.get('lapangan') || '');
  const [fTgl, setFTgl] = useState(sp.get('tanggal') || todayISO());
  const [sel, setSel] = useState(null);

  const [loadingLapangan, setLoadingLapangan] = useState(true);
  const [loadingJadwal, setLoadingJadwal] = useState(false);
  const [error, setError] = useState('');

  const lapId = Number(sp.get('lapangan')) || Number(fLap);
  const tanggal = sp.get('tanggal') || todayISO();

  const lap = detail;

  // Ambil daftar lapangan dari backend.
  useEffect(() => {
    let aktif = true;

    async function muatLapangan() {
      try {
        setLoadingLapangan(true);
        const result = await apiGet('/lapangan');

        if (!aktif) return;

        const daftar = (result.data || []).filter(
          (l) => l.status === 'aktif'
        );

        setLapangan(daftar);

        const dariUrl = sp.get('lapangan');
        const pilihan = daftar.some((l) => String(l.id) === dariUrl)
          ? dariUrl
          : String(daftar[0]?.id || '');

        setFLap((sebelumnya) => sebelumnya || pilihan);
      } catch (err) {
        if (aktif) {
          setError(err.message || 'Gagal mengambil daftar lapangan.');
        }
      } finally {
        if (aktif) setLoadingLapangan(false);
      }
    }

    muatLapangan();

    return () => {
      aktif = false;
    };
  }, []);

  // Ambil detail lapangan dan tarif dari backend.
  useEffect(() => {
    if (!lapId) {
      setDetail(null);
      return;
    }

    let aktif = true;

    async function muatDetail() {
      try {
        setError('');
        const result = await apiGet(`/lapangan/${lapId}`);

        if (aktif) setDetail(result.data);
      } catch (err) {
        if (aktif) {
          setDetail(null);
          setError(err.message || 'Gagal mengambil detail lapangan.');
        }
      }
    }

    muatDetail();

    return () => {
      aktif = false;
    };
  }, [lapId]);

  // Ambil slot jadwal sesuai lapangan dan tanggal.
  useEffect(() => {
    if (!lapId || !tanggal) {
      setJadwal(null);
      return;
    }

    let aktif = true;

    async function muatJadwal() {
      try {
        setLoadingJadwal(true);
        setError('');
        setSel(null);

        const result = await apiGet(
          `/jadwal?lapangan_id=${encodeURIComponent(lapId)}&tanggal=${encodeURIComponent(tanggal)}`
        );

        if (aktif) setJadwal(result.data);
      } catch (err) {
        if (aktif) {
          setJadwal(null);
          setError(err.message || 'Gagal mengambil jadwal.');
        }
      } finally {
        if (aktif) setLoadingJadwal(false);
      }
    }

    muatJadwal();

    return () => {
      aktif = false;
    };
  }, [lapId, tanggal]);

  const slots = jadwal?.slots || [];
  const tarif = lap?.tarif || [];

  // Hitung estimasi biaya untuk tampilan.
  const hasil = useMemo(() => {
    if (!sel || !lap) return null;

    const hari = new Date(`${tanggal}T00:00:00`).getDay();
    const tipeHari = hari === 0 || hari === 6 ? 'weekend' : 'weekday';
    const mulaiLampu = Number(lap.jam_mulai_lampu);

    const rincian = [];

    for (let jam = sel.mulai; jam < sel.selesai; jam++) {
      const pakaiLampu = jam >= mulaiLampu ? 1 : 0;

      const aturan = tarif.find(
        (t) =>
          t.tipe_hari === tipeHari &&
          Number(t.pakai_lampu) === pakaiLampu
      );

      if (!aturan) {
        return {
          durasi: sel.selesai - sel.mulai,
          total: 0,
          hargaMin: 0,
          hargaMax: 0,
          lengkap: false,
        };
      }

      rincian.push(Number(aturan.harga_per_jam));
    }

    return {
      durasi: sel.selesai - sel.mulai,
      total: rincian.reduce((total, harga) => total + harga, 0),
      hargaMin: Math.min(...rincian),
      hargaMax: Math.max(...rincian),
      lengkap: true,
    };
  }, [sel, lap, tanggal, tarif]);

  const tarifTeks = !hasil
    ? '—'
    : !hasil.lengkap
      ? 'Tarif belum tersedia'
      : hasil.hargaMin === hasil.hargaMax
        ? `${rupiah(hasil.hargaMin)} / jam`
        : `${rupiah(hasil.hargaMin)}–${rupiah(hasil.hargaMax)} / jam`;

  const tampilkan = () => {
    setSel(null);
    setSp({
      lapangan: fLap,
      tanggal: fTgl || todayISO(),
    });
  };

  const lanjut = () => {
    if (!lap || !sel || !hasil?.lengkap) return;

    nav(
      `/booking?lapangan=${lap.id}&tanggal=${tanggal}&mulai=${sel.mulai}&selesai=${sel.selesai}`
    );
  };

  return (
    <>
      <PageHead
        crumb="Penyewa / Jadwal lapangan"
        title="Jadwal lapangan"
        sub="Pilih lapangan dan tanggal, lalu tentukan waktu bermainmu."
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters">
          <Field label="Lapangan">
            <select
              className="select"
              value={fLap}
              onChange={(e) => setFLap(e.target.value)}
              disabled={loadingLapangan}
            >
              {lapangan.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Tanggal">
            <input
              type="date"
              className="input"
              min={todayISO()}
              value={fTgl}
              onChange={(e) => setFTgl(e.target.value)}
            />
          </Field>

          <button
            className="btn btn-primary"
            onClick={tampilkan}
            disabled={!fLap || !fTgl || loadingJadwal}
          >
            Tampilkan jadwal
          </button>
        </div>
      </div>

      {error && (
        <div className="card empty" style={{ marginBottom: 20 }}>
          <p>{error}</p>
        </div>
      )}

      {loadingLapangan ? (
        <div className="card empty">
          <p>Memuat daftar lapangan...</p>
        </div>
      ) : !lapangan.length ? (
        <div className="card empty">
          <strong>Belum ada lapangan aktif</strong>
        </div>
      ) : !lap ? (
        <div className="card empty">
          <p>Memuat detail lapangan...</p>
        </div>
      ) : (
        <div className="grid-main">
          <div className="card">
            <h2 className="card-title">{tanggalHari(tanggal)}</h2>

            <p className="card-sub">
              Jam operasional {rentangJam(lap.jam_buka, lap.jam_tutup)} WIB
              {' '}• Durasi tiap slot 1 jam
            </p>

            {loadingJadwal ? (
              <p className="muted">Memuat slot jadwal...</p>
            ) : (
              <>
                <Legend />

                <SlotGrid
                  slots={slots}
                  selected={sel}
                  onSelect={(jam) => setSel((sebelumnya) =>
                    toggleSelection(sebelumnya, jam)
                  )}
                />

                <p className="hint" style={{ marginTop: 18 }}>
                  Slot terisi tidak dapat dipilih. Pilih jam yang berurutan.
                </p>
              </>
            )}
          </div>

          <aside className="card">
            <img
              className="side-img"
              src={lap.gambar}
              alt={`Foto ${lap.nama}`}
            />

            <h2 className="side-title">{lap.nama}</h2>

            <p className="muted" style={{ margin: '4px 0 18px' }}>
              {(lap.fasilitas || '')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean)
                .join(' • ')}
            </p>

            <dl style={{ margin: 0 }}>
              <div className="kv">
                <dt>Tanggal</dt>
                <dd>{tanggalPanjang(tanggal)}</dd>
              </div>

              <div className="kv">
                <dt>Waktu</dt>
                <dd>
                  {sel
                    ? `${jamLabel(sel.mulai)}–${jamLabel(sel.selesai)} WIB`
                    : '—'}
                </dd>
              </div>

              <div className="kv">
                <dt>Durasi</dt>
                <dd>{sel ? `${hasil.durasi} jam` : '—'}</dd>
              </div>

              <div className="kv">
                <dt>{hasil ? labelTarif(hasil) : 'Tarif'}</dt>
                <dd>{tarifTeks}</dd>
              </div>
            </dl>

            <div className="total-line">
              <span>Total estimasi</span>
              <span className="total-amount sm">
                {rupiah(hasil?.total || 0)}
              </span>
            </div>

            <button
              className="btn btn-primary btn-block"
              style={{ marginTop: 18 }}
              disabled={!sel || !hasil?.lengkap || loadingJadwal}
              onClick={lanjut}
            >
              Lanjut booking
              <Icon name="arrow-right" size={16} />
            </button>
          </aside>
        </div>
      )}
    </>
  );
}
