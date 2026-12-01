
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Field, PageHead, useToast } from '../../components/ui';
import { apiGet, apiPut } from '../../lib/api';
import { hourOf } from '../../lib/booking';

const lbl = (t) => `${String(hourOf(t)).padStart(2, '0')}.00`;

const FORM_AWAL = {
  weekday_siang: '',
  weekday_malam: '',
  weekend_siang: '',
  weekend_malam: '',
};

export default function FormTarif() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();

  const [lapangan, setLapangan] = useState([]);
  const [lap, setLap] = useState(null);
  const [v, setV] = useState(FORM_AWAL);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let aktif = true;

    const muatData = async () => {
      setLoading(true);

      try {
        const [resLapangan, resTarif] = await Promise.all([
          apiGet('/lapangan'),
          apiGet(`/admin/tarif/${id}`),
        ]);

        if (!aktif) return;

        const daftar = resLapangan.data || [];
        const dataTarif = resTarif.data;

        const lapanganTerpilih = daftar.find(
          (l) => Number(l.id) === Number(id)
        );

        if (!lapanganTerpilih) {
          setLap(null);
          return;
        }

        setLapangan(daftar);
        setLap(lapanganTerpilih);

        setV({
          weekday_siang: String(dataTarif.weekday_siang || ''),
          weekday_malam: String(dataTarif.weekday_malam || ''),
          weekend_siang: String(dataTarif.weekend_siang || ''),
          weekend_malam: String(dataTarif.weekend_malam || ''),
        });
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
  }, [id]);

  const set = (k) => (e) => {
    setError('');
    setV((prev) => ({
      ...prev,
      [k]: e.target.value.replace(/\D/g, ''),
    }));
  };

  const simpan = async (e) => {
    e.preventDefault();

    if (saving) return;

    const kosong = Object.values(v).some(
      (nilai) => !nilai || Number(nilai) <= 0
    );

    if (kosong) {
      setError('Semua tarif harus diisi dengan angka lebih dari 0.');
      return;
    }

    if (Object.values(v).some((nilai) => Number(nilai) > 100000000)) {
      setError('Tarif maksimal Rp100.000.000 per jam.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await apiPut(`/admin/tarif/${id}`, {
        weekday_siang: Number(v.weekday_siang),
        weekday_malam: Number(v.weekday_malam),
        weekend_siang: Number(v.weekend_siang),
        weekend_malam: Number(v.weekend_malam),
      });

      toast('Tarif disimpan. Berlaku untuk booking baru.');
      nav('/admin/tarif');
    } catch (error) {
      setError(error.message || 'Gagal menyimpan tarif.');
      toast(error.message || 'Gagal menyimpan tarif.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const rupiahInput = (k) => (
    <div className="input-prefix">
      <span>Rp</span>
      <input
        inputMode="numeric"
        value={v[k] ? Number(v[k]).toLocaleString('id-ID') : ''}
        onChange={(e) =>
          set(k)({
            target: { value: e.target.value },
          })
        }
        placeholder="0"
      />
      <span>/ jam</span>
    </div>
  );

  if (loading) {
    return <div className="card">Memuat data tarif...</div>;
  }

  if (!lap) {
    return (
      <div className="card empty">
        <strong>Lapangan tidak ditemukan</strong>
        <button
          className="btn btn-primary"
          onClick={() => nav('/admin/tarif')}
        >
          Kembali
        </button>
      </div>
    );
  }

  const buka = lbl(lap.jam_buka);
  const lampu = lbl(lap.jam_mulai_lampu);
  const tutup = lbl(lap.jam_tutup);

  return (
    <>
      <PageHead
        crumb="Admin / Edit tarif"
        title="Edit tarif"
        sub="Kelola data dan operasional dalam satu tempat."
      />

      <form className="card" onSubmit={simpan} noValidate>
        <h2 className="card-title" style={{ marginBottom: 20 }}>
          Tarif {lap.nama}
        </h2>

        <Field label="Lapangan">
          <select
            className="select"
            value={lap.id}
            onChange={(e) => nav(`/admin/tarif/${e.target.value}`)}
          >
            {lapangan.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nama}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid-2" style={{ margin: '8px 0 20px' }}>
          <div className="price-card">
            <h3>Weekday · Senin–Jumat</h3>

            <Field label={`Siang · ${buka}–${lampu} · tanpa lampu`}>
              {rupiahInput('weekday_siang')}
            </Field>

            <Field label={`Malam · ${lampu}–${tutup} · dengan lampu`}>
              {rupiahInput('weekday_malam')}
            </Field>
          </div>

          <div className="price-card">
            <h3>Weekend · Sabtu–Minggu</h3>

            <Field label={`Siang · ${buka}–${lampu} · tanpa lampu`}>
              {rupiahInput('weekend_siang')}
            </Field>

            <Field label={`Malam · ${lampu}–${tutup} · dengan lampu`}>
              {rupiahInput('weekend_malam')}
            </Field>
          </div>
        </div>

        {error && (
          <div
            className="alert alert-red"
            style={{ marginBottom: 14 }}
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="alert alert-green">
          <strong>Perhitungan otomatis per slot</strong>
          <br />
          Booking yang melewati pukul {lampu} dihitung sesuai tarif
          masing-masing slot.
          <br />
          Perubahan tarif berlaku untuk booking baru dan tidak mengubah
          booking yang sudah dibuat.
        </div>

        <div className="form-actions" style={{ marginTop: 22 }}>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={saving}
            onClick={() => nav('/admin/tarif')}
          >
            Batal
          </button>

          <button
            className="btn btn-primary"
            type="submit"
            disabled={saving}
          >
            {saving ? 'Menyimpan...' : 'Simpan tarif'}
          </button>
        </div>
      </form>
    </>
  );
}
