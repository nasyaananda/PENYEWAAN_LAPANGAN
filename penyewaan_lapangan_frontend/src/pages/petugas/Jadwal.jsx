
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SlotGrid, { Legend } from '../../components/SlotGrid';
import { Field, PageHead } from '../../components/ui';
import { apiGet } from '../../lib/api';
import { rentangJam, todayISO } from '../../lib/format';

export default function PetugasJadwal() {
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();

  const [lapangan, setLapangan] = useState([]);
  const [jadwal, setJadwal] = useState(null);
  const [fLap, setFLap] = useState(sp.get('lapangan') || '');
  const [fTgl, setFTgl] = useState(sp.get('tanggal') || todayISO());
  const [sel, setSel] = useState(null);
  const [loadingLap, setLoadingLap] = useState(true);
  const [loadingJadwal, setLoadingJadwal] = useState(false);
  const [error, setError] = useState('');

  const lap = lapangan.find((l) => String(l.id) === String(fLap));

  useEffect(() => {
    let aktif = true;

    async function ambilLapangan() {
      try {
        setLoadingLap(true);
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

        setFLap(pilihan);
      } catch (err) {
        if (aktif) setError(err.message || 'Gagal mengambil data lapangan.');
      } finally {
        if (aktif) setLoadingLap(false);
      }
    }

    ambilLapangan();

    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    if (!fLap || !fTgl) {
      setJadwal(null);
      return;
    }

    let aktif = true;

    async function ambilJadwal() {
      try {
        setLoadingJadwal(true);
        setError('');
        setSel(null);

        const result = await apiGet(
          `/jadwal?lapangan_id=${encodeURIComponent(fLap)}&tanggal=${encodeURIComponent(fTgl)}`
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

    ambilJadwal();

    return () => {
      aktif = false;
    };
  }, [fLap, fTgl]);

  const tampilkan = () => {
    setSel(null);
    setSp({ lapangan: fLap, tanggal: fTgl || todayISO() });
  };

  const pilihSlot = (jam) => {
    setSel((sebelumnya) => {
      if (!sebelumnya) {
        return { mulai: jam, selesai: jam + 1 };
      }

      const mulai = Math.min(sebelumnya.mulai, jam);
      const selesai = Math.max(sebelumnya.selesai, jam + 1);

      const slotTerpilih = jadwal?.slots?.filter(
        (s) => s.jam >= mulai && s.jam < selesai
      );

      if (slotTerpilih?.some((s) => s.status !== 'free')) {
        return { mulai: jam, selesai: jam + 1 };
      }

      return { mulai, selesai };
    });
  };

  const slots = jadwal?.slots || [];

  return (
    <>
      <PageHead
        crumb="Petugas / Jadwal"
        title="Jadwal"
        sub="Kelola jadwal dan pemesanan lapangan dengan mudah."
      />

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="filters">
          <Field label="Lapangan">
            <select
              className="select"
              value={fLap}
              onChange={(e) => setFLap(e.target.value)}
              disabled={loadingLap}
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
              value={fTgl}
              min={todayISO()}
              onChange={(e) => setFTgl(e.target.value)}
            />
          </Field>

          <button
            className="btn btn-primary"
            onClick={tampilkan}
            disabled={!fLap || !fTgl || loadingJadwal}
          >
            Tampilkan
          </button>
        </div>
      </div>

      {error && (
        <div className="card" style={{ marginBottom: 20 }}>
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {loadingLap ? (
        <div className="card">
          <p className="muted">Memuat data lapangan...</p>
        </div>
      ) : !lap ? (
        <div className="card empty">
          <strong>Tidak ada lapangan aktif.</strong>
        </div>
      ) : (
        <div className="card">
          <h2 className="card-title">
            {lap.nama} · {rentangJam(lap.jam_buka, lap.jam_tutup)}
          </h2>

          <p className="card-sub">
            Hijau = tersedia · Merah = terisi · Pilih slot kosong untuk membuat booking.
          </p>

          {loadingJadwal ? (
            <p className="muted">Memuat jadwal...</p>
          ) : (
            <>
              <Legend />

              <SlotGrid
                slots={slots}
                selected={sel}
                onSelect={pilihSlot}
              />

              <div
                className="form-actions"
                style={{ justifyContent: 'flex-end', marginTop: 20 }}
              >
                <button
                  className="btn btn-primary"
                  disabled={!sel}
                  onClick={() =>
                    nav(
                      `/petugas/booking/baru?lapangan=${lap.id}&tanggal=${fTgl}&mulai=${sel.mulai}&selesai=${sel.selesai}`
                    )
                  }
                >
                  Buat booking dari slot ini
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
