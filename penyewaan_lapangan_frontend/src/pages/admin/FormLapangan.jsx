
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { Field, PageHead, useToast } from '../../components/ui';
import { apiGet, apiPost, apiPut } from '../../lib/api';
import { hourOf, hourStr } from '../../lib/booking';

const JAM = Array.from({ length: 25 }, (_, h) => h);
const lbl = (h) => `${String(h).padStart(2, '0')}.00`;

const FORM_AWAL = {
  nama: '',
  jenis_id: '',
  jam_buka: hourStr(7),
  jam_tutup: hourStr(23),
  jam_mulai_lampu: hourStr(18),
  status: 'aktif',
  fasilitas: '',
  deskripsi: '',
};

export default function FormLapangan() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);

  const [jenis, setJenis] = useState([]);
  const [f, setF] = useState(FORM_AWAL);
  const [gambarFile, setGambarFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [hapusGambar, setHapusGambar] = useState(false);

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tidakDitemukan, setTidakDitemukan] = useState(false);

  useEffect(() => {
    let aktif = true;

    const muatData = async () => {
      try {
        const requests = [apiGet('/jenis')];

        if (id) {
          requests.push(apiGet(`/lapangan/${id}`));
        }

        const hasil = await Promise.all(requests);

        if (!aktif) return;

        setJenis(hasil[0].data || []);

        if (id) {
          const lap = hasil[1].data;

          setF({
            nama: lap.nama || '',
            jenis_id: String(lap.jenis_id || ''),
            jam_buka: lap.jam_buka,
            jam_tutup: lap.jam_tutup,
            jam_mulai_lampu: lap.jam_mulai_lampu,
            status: lap.status,
            fasilitas: lap.fasilitas || '',
            deskripsi: lap.deskripsi || '',
          });

          setPreview(lap.gambar || '');
        }
      } catch (error) {
        if (!aktif) return;

        if (error.status === 404) {
          setTidakDitemukan(true);
        } else {
          toast(error.message || 'Gagal memuat data lapangan.', 'error');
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
    setErrors((prev) => ({ ...prev, [k]: undefined }));
    setF((prev) => ({ ...prev, [k]: e.target.value }));
  };

  const pilihFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        gambar: 'Format gambar harus JPG atau PNG.',
      }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        gambar: 'Ukuran gambar maksimal 5 MB.',
      }));
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setPreview(reader.result);
      setGambarFile(file);
      setHapusGambar(false);
      setErrors((prev) => ({ ...prev, gambar: undefined }));
    };

    reader.onerror = () => {
      setErrors((prev) => ({
        ...prev,
        gambar: 'Gambar tidak bisa dibaca.',
      }));
    };

    reader.readAsDataURL(file);
  };

  const hapusFoto = () => {
    setPreview('');
    setGambarFile(null);
    setHapusGambar(true);
  };

  const simpan = async (e) => {
    e.preventDefault();

    if (saving) return;

    const body = new FormData();

    body.append('nama', f.nama.trim());
    body.append('jenis_id', f.jenis_id);
    body.append('jam_buka', f.jam_buka);
    body.append('jam_tutup', f.jam_tutup);
    body.append('jam_mulai_lampu', f.jam_mulai_lampu);
    body.append('status', f.status);
    body.append('fasilitas', f.fasilitas || '');
    body.append('deskripsi', f.deskripsi || '');

    if (gambarFile) {
      body.append('gambar', gambarFile);
    } else if (hapusGambar) {
      body.append('hapus_gambar', '1');
    }

    setSaving(true);
    setErrors({});

    try {
      if (id) {
        await apiPut(`/admin/lapangan/${id}`, body);
        toast('Perubahan lapangan berhasil disimpan.');
      } else {
        await apiPost('/admin/lapangan', body);
        toast('Lapangan berhasil ditambahkan. Atur tarifnya di menu Tarif.');
      }

      nav('/admin/lapangan');
    } catch (error) {
      setErrors(error.errors || {});
      toast(error.message || 'Gagal menyimpan data lapangan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="card">Memuat data lapangan...</div>;
  }

  if (tidakDitemukan) {
    return (
      <div className="card empty">
        <strong>Lapangan tidak ditemukan</strong>
        <button
          className="btn btn-primary"
          onClick={() => nav('/admin/lapangan')}
        >
          Kembali
        </button>
      </div>
    );
  }

  return (
    <>
      <PageHead
        crumb={`Admin / ${id ? 'Edit' : 'Tambah'} lapangan`}
        title={id ? 'Edit lapangan' : 'Tambah lapangan'}
        sub="Kelola data dan operasional dalam satu tempat."
      />

      <form
        className="grid-main"
        style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}
        onSubmit={simpan}
        noValidate
      >
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 20 }}>
            Informasi lapangan
          </h2>

          <Field label="Nama lapangan" error={errors.nama}>
            <input
              className={`input${errors.nama ? ' invalid' : ''}`}
              value={f.nama}
              onChange={set('nama')}
              placeholder="Contoh: Mini Soccer B"
            />
          </Field>

          <Field label="Jenis lapangan" error={errors.jenis_id}>
            <select
              className="select"
              value={f.jenis_id}
              onChange={set('jenis_id')}
            >
              <option value="">Pilih jenis</option>
              {jenis.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nama}
                </option>
              ))}
            </select>
          </Field>

          <div className="form-grid three">
            <Field label="Jam buka" error={errors.jam_buka}>
              <select
                className="select"
                value={hourOf(f.jam_buka)}
                onChange={(e) =>
                  setF((prev) => ({
                    ...prev,
                    jam_buka: hourStr(+e.target.value),
                  }))
                }
              >
                {JAM.slice(0, 24).map((h) => (
                  <option key={h} value={h}>
                    {lbl(h)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Jam tutup" error={errors.jam_tutup}>
              <select
                className="select"
                value={hourOf(f.jam_tutup)}
                onChange={(e) =>
                  setF((prev) => ({
                    ...prev,
                    jam_tutup: hourStr(+e.target.value),
                  }))
                }
              >
                {JAM.slice(1).map((h) => (
                  <option key={h} value={h}>
                    {lbl(h)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Jam mulai lampu" error={errors.jam_mulai_lampu}>
              <select
                className="select"
                value={hourOf(f.jam_mulai_lampu)}
                onChange={(e) =>
                  setF((prev) => ({
                    ...prev,
                    jam_mulai_lampu: hourStr(+e.target.value),
                  }))
                }
              >
                {JAM.map((h) => (
                  <option key={h} value={h}>
                    {lbl(h)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Status lapangan" error={errors.status}>
            <select
              className="select"
              value={f.status}
              onChange={set('status')}
            >
              <option value="aktif">Aktif</option>
              <option value="perawatan">Perawatan</option>
            </select>
          </Field>

          <Field label="Fasilitas (pisahkan dengan koma)" error={errors.fasilitas}>
            <input
              className="input"
              value={f.fasilitas}
              onChange={set('fasilitas')}
              placeholder="Outdoor, Rumput sintetis, Lampu"
            />
          </Field>

          <Field label="Deskripsi" error={errors.deskripsi}>
            <textarea
              className="textarea"
              value={f.deskripsi}
              onChange={set('deskripsi')}
              placeholder="Ceritakan kondisi dan fasilitas lapangan."
            />
          </Field>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={saving}
              onClick={() => nav('/admin/lapangan')}
            >
              Batal
            </button>

            <button
              className="btn btn-primary"
              type="submit"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan perubahan'}
            </button>
          </div>
        </div>

        <aside className="card">
          <h2 className="card-title" style={{ marginBottom: 16 }}>
            Gambar lapangan
          </h2>

          {preview ? (
            <img
              className="side-img"
              style={{ marginBottom: 12 }}
              src={preview}
              alt="Pratinjau gambar lapangan"
            />
          ) : (
            <div
              className="side-img empty"
              style={{
                display: 'grid',
                placeItems: 'center',
                marginBottom: 12,
              }}
            >
              Belum ada gambar
            </div>
          )}

          <p style={{ fontWeight: 600, marginBottom: 12 }}>
            Gambar utama
          </p>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg"
            hidden
            onChange={pilihFile}
          />

          <div className="act-btns">
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => fileRef.current?.click()}
            >
              {preview ? 'Ganti gambar' : 'Unggah gambar'}
              <Icon name="arrow-up" size={14} />
            </button>

            {preview && (
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={hapusFoto}
              >
                Hapus gambar
              </button>
            )}
          </div>

          {errors.gambar && (
            <p className="field-error" style={{ marginTop: 10 }}>
              {errors.gambar}
            </p>
          )}

          <p className="upload-note">
            JPG atau PNG · Maks. 5 MB
            <br />
            Rasio rekomendasi 16:9.
          </p>

          <p className="upload-note" style={{ marginTop: 40 }}>
            Jam operasional berlaku untuk semua hari.
            <br />
            Tarif diatur pada menu Tarif.
          </p>
        </aside>
      </form>
    </>
  );
}
