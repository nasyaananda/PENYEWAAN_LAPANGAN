import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon';
import { Field, StatusBadge, useToast } from './ui';
import { useApp } from '../store/AppStore';
import { apiGet, apiPost } from '../lib/api';
import { jamLabel } from '../lib/booking';
import { rentangJam, rupiah, tanggalPendek, todayISO } from '../lib/format';

const num = (v) =>
  v === null || v === undefined || v === '' ? null : Number(v);

const hourOf = (value) => {
  if (typeof value === 'number') return value;
  if (!value) return 0;
  return Number(String(value).slice(0, 2));
};

const isWeekend = (tanggal) => {
  const day = new Date(`${tanggal}T12:00:00`).getDay();
  return day === 0 || day === 6;
};

const tarifUntukJam = (tarif, lap, tanggal, jam) => {
  if (!lap || !Array.isArray(tarif)) return null;

  const lampu = jam >= hourOf(lap.jam_mulai_lampu) ? 1 : 0;
  const tipe = isWeekend(tanggal) ? 'weekend' : 'weekday';

  const item = tarif.find(
    (t) =>
      t.tipe_hari === tipe &&
      Number(t.pakai_lampu) === lampu
  );

  return item && Number(item.harga_per_jam) > 0
    ? Number(item.harga_per_jam)
    : null;
};

const hitungBiayaLokal = (tarif, lap, tanggal, mulai, selesai) => {
  if (
    !lap ||
    !tanggal ||
    mulai === null ||
    selesai === null ||
    selesai <= mulai
  ) {
    return {
      durasi: 0,
      total: 0,
      hargaMin: 0,
      hargaMax: 0,
      semuaAdaTarif: false,
      rincian: [],
      lampu: 'semua',
      tipe: isWeekend(tanggal) ? 'weekend' : 'weekday',
    };
  }

  const rincian = [];

  for (let jam = mulai; jam < selesai; jam++) {
    const harga = tarifUntukJam(tarif, lap, tanggal, jam);

    rincian.push({
      jam,
      harga: harga ?? 0,
      adaTarif: harga !== null,
    });
  }

  const hargaValid = rincian
    .filter((r) => r.adaTarif)
    .map((r) => r.harga);

  const batasLampu = hourOf(lap.jam_mulai_lampu);
  const jumlahSiang = rincian.filter((r) => r.jam < batasLampu).length;
  const jumlahMalam = rincian.filter((r) => r.jam >= batasLampu).length;

  return {
    durasi: rincian.length,
    total: rincian.reduce((total, r) => total + r.harga, 0),
    hargaMin: hargaValid.length ? Math.min(...hargaValid) : 0,
    hargaMax: hargaValid.length ? Math.max(...hargaValid) : 0,
    semuaAdaTarif: rincian.length > 0 && rincian.every((r) => r.adaTarif),
    rincian,
    lampu:
      jumlahSiang && jumlahMalam
        ? 'sebagian'
        : jumlahMalam
          ? 'semua'
          : 'tidak',
    tipe: isWeekend(tanggal) ? 'weekend' : 'weekday',
  };
};

const formatJam = (jam) => `${String(jam).padStart(2, '0')}:00`;

export default function BookingForm({ mode }) {
  const { user } = useApp();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();

  const [lapangan, setLapangan] = useState([]);
  const [detailLapangan, setDetailLapangan] = useState(null);
  const [slots, setSlots] = useState([]);
  const [penyewaList, setPenyewaList] = useState([]);

  const [lapId, setLapId] = useState(sp.get('lapangan') || '');
  const [tanggal, setTanggal] = useState(sp.get('tanggal') || todayISO());
  const [mulai, setMulai] = useState(num(sp.get('mulai')));
  const [selesai, setSelesai] = useState(num(sp.get('selesai')));
  const [penyewaId, setPenyewaId] = useState('');

  const [loadingLapangan, setLoadingLapangan] = useState(true);
  const [loadingJadwal, setLoadingJadwal] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [serverError, setServerError] = useState('');

  const aktif = useMemo(
    () => lapangan.filter((l) => l.status === 'aktif'),
    [lapangan]
  );

  const lap = detailLapangan;
  const tarif = lap?.tarif || [];

  const pemilik =
    mode === 'petugas'
      ? penyewaList.find((u) => String(u.id) === String(penyewaId))
      : user;

  // Ambil daftar lapangan dari backend.
  useEffect(() => {
    let aktifkan = true;

    async function muatLapangan() {
      setLoadingLapangan(true);

      try {
        const result = await apiGet('/lapangan');

        if (!aktifkan) return;

        const data = result.data || [];
        setLapangan(data);

        const pilihanAwal =
          sp.get('lapangan') ||
          String(data.find((l) => l.status === 'aktif')?.id || '');

        setLapId(pilihanAwal);
      } catch (error) {
        if (aktifkan) setServerError(error.message);
      } finally {
        if (aktifkan) setLoadingLapangan(false);
      }
    }

    muatLapangan();

    return () => {
      aktifkan = false;
    };
  }, []);

  // Ambil daftar penyewa khusus untuk petugas.
  useEffect(() => {
    if (mode !== 'petugas') return;

    let aktifkan = true;

    async function muatPenyewa() {
      try {
        const result = await apiGet('/penyewa');

        if (aktifkan) {
          setPenyewaList(result.data || []);
        }
      } catch (error) {
        if (aktifkan) setServerError(error.message);
      }
    }

    muatPenyewa();

    return () => {
      aktifkan = false;
    };
  }, [mode]);

  // Ambil detail lapangan beserta tarif.
  useEffect(() => {
    if (!lapId) {
      setDetailLapangan(null);
      return;
    }

    let aktifkan = true;

    async function muatDetail() {
      setDetailLapangan(null);

      try {
        const result = await apiGet(`/lapangan/${lapId}`);

        if (aktifkan) {
          setDetailLapangan(result.data);
        }
      } catch (error) {
        if (aktifkan) setServerError(error.message);
      }
    }

    muatDetail();

    return () => {
      aktifkan = false;
    };
  }, [lapId]);

  // Ambil slot jadwal dari backend setiap lapangan/tanggal berubah.
  useEffect(() => {
    if (!lapId || !tanggal || !lap) {
      setSlots([]);
      return;
    }

    let aktifkan = true;

    async function muatJadwal() {
      setLoadingJadwal(true);
      setServerError('');
      setSlots([]);

      try {
        const query = new URLSearchParams({
          lapangan_id: lapId,
          tanggal,
        });

        const result = await apiGet(`/jadwal?${query.toString()}`);

        if (aktifkan) {
          setSlots(result.data?.slots || []);
        }
      } catch (error) {
        if (aktifkan) setServerError(error.message);
      } finally {
        if (aktifkan) setLoadingJadwal(false);
      }
    }

    muatJadwal();

    return () => {
      aktifkan = false;
    };
  }, [lapId, tanggal, Boolean(lap)]);

  const jamOpsi = useMemo(() => {
    if (!lap) return [];

    const buka = hourOf(lap.jam_buka);
    const tutup = hourOf(lap.jam_tutup);

    return Array.from(
      { length: Math.max(0, tutup - buka + 1) },
      (_, index) => buka + index
    );
  }, [lap]);

  const slotTersedia = useMemo(
    () => slots.filter((slot) => slot.status === 'free').map((slot) => slot.jam),
    [slots]
  );

  const bentrok = useMemo(() => {
    if (mulai === null || selesai === null || selesai <= mulai) return false;

    for (let jam = mulai; jam < selesai; jam++) {
      if (!slotTersedia.includes(jam)) return true;
    }

    return false;
  }, [mulai, selesai, slotTersedia]);

  const hasil = useMemo(
    () => hitungBiayaLokal(tarif, lap, tanggal, mulai, selesai),
    [tarif, lap, tanggal, mulai, selesai]
  );

  const errValid = useMemo(() => {
    if (!lap) return null;
    if (!tanggal) return 'Pilih tanggal bermain.';
    if (tanggal < todayISO()) return 'Tanggal bermain tidak boleh sudah lewat.';
    if (mulai === null || selesai === null) return null;
    if (selesai <= mulai) return 'Jam selesai harus lebih besar dari jam mulai.';
    if (mulai < hourOf(lap.jam_buka) || selesai > hourOf(lap.jam_tutup)) {
      return 'Jam bermain berada di luar jam operasional.';
    }

    return null;
  }, [lap, tanggal, mulai, selesai]);

  const tanpaTarif =
    hasil.durasi > 0 && !hasil.semuaAdaTarif;

  const siap =
    Boolean(lap) &&
    Boolean(tanggal) &&
    mulai !== null &&
    selesai !== null &&
    hasil.durasi > 0 &&
    !errValid &&
    !bentrok &&
    !tanpaTarif &&
    !loadingJadwal &&
    (mode === 'penyewa' ? Boolean(user) : Boolean(pemilik));

  const ubah = (fn) => (e) => {
    setServerError('');
    fn(e.target.value);
  };

  const submit = async () => {
    if (!siap || loadingSubmit) return;

    setLoadingSubmit(true);
    setServerError('');

    try {
      const body = {
        lapangan_id: Number(lapId),
        tanggal,
        jam_mulai: mulai,
        jam_selesai: selesai,
      };

      if (mode === 'petugas') {
        body.penyewa_id = Number(penyewaId);
      }

      const result = await apiPost('/booking', body);
      const booking = result.data;

      toast(`Booking ${booking.kode} berhasil dibuat.`);

      nav(
        mode === 'penyewa'
          ? `/bukti/${booking.id}`
          : `/petugas/booking/${booking.id}`
      );
    } catch (error) {
      setServerError(error.message);

      // Perbarui jadwal jika terjadi bentrok dari server.
      if (error.status === 409) {
        const query = new URLSearchParams({
          lapangan_id: lapId,
          tanggal,
        });

        try {
          const result = await apiGet(`/jadwal?${query.toString()}`);
          setSlots(result.data?.slots || []);
        } catch {
          // Pesan error booking tetap ditampilkan.
        }
      }
    } finally {
      setLoadingSubmit(false);
    }
  };

  const lampuTeks = {
    semua: `Malam dengan lampu (mulai ${jamLabel(hourOf(lap?.jam_mulai_lampu || '18:00'))})`,
    tidak: `Siang tanpa lampu (sampai ${jamLabel(hourOf(lap?.jam_mulai_lampu || '18:00'))})`,
    sebagian: `Siang dan malam (lampu mulai ${jamLabel(hourOf(lap?.jam_mulai_lampu || '18:00'))})`,
  };

  const tarifTeks =
    hasil.durasi === 0
      ? '—'
      : hasil.hargaMin === hasil.hargaMax
        ? rupiah(hasil.hargaMin)
        : `${rupiah(hasil.hargaMin)}–${rupiah(hasil.hargaMax)}`;

  const hariTeks = hasil.tipe === 'weekend' ? 'Weekend' : 'Weekday';

  const pilihMulai = (value) => {
    const jam = num(value);
    setMulai(jam);

    if (selesai !== null && selesai <= jam) {
      setSelesai(null);
    }
  };

  const pilihTanggal = (value) => {
    setTanggal(value);
    setMulai(null);
    setSelesai(null);
  };

  const pilihLapangan = (value) => {
    setLapId(value);
    setMulai(null);
    setSelesai(null);
  };

  const slotPilihan = (jam) =>
    slots.find((slot) => slot.jam === jam)?.status || 'past';

  const adaSlotTidakTersedia =
    mulai !== null &&
    selesai !== null &&
    selesai > mulai &&
    bentrok;

  return (
    <div className="grid-main">
      <div className="card">
        <h2 className="card-title" style={{ marginBottom: 20 }}>
          {mode === 'penyewa' ? 'Detail pemesanan' : 'Informasi penyewa'}
        </h2>

        {mode === 'petugas' && (
          <Field label="Pilih akun penyewa">
            <select
              className="select"
              value={penyewaId}
              onChange={ubah(setPenyewaId)}
            >
              <option value="">Pilih akun penyewa…</option>
              {penyewaList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama} · @{u.username}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div className="form-grid">
          <Field label="Nama penyewa">
            <input
              className="input"
              readOnly
              value={pemilik?.nama || ''}
              placeholder="—"
            />
          </Field>

          <Field label="Nomor HP">
            <input
              className="input"
              readOnly
              value={pemilik?.no_hp || ''}
              placeholder="—"
            />
          </Field>
        </div>

        <Field label="Lapangan">
          <select
            className="select"
            value={lapId}
            onChange={ubah(pilihLapangan)}
            disabled={loadingLapangan}
          >
            <option value="">
              {loadingLapangan ? 'Memuat lapangan...' : 'Pilih lapangan'}
            </option>

            {aktif.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nama}
              </option>
            ))}
          </select>
        </Field>

        <Field label={mode === 'penyewa' ? 'Tanggal bermain' : 'Tanggal'}>
          <input
            type="date"
            className="input"
            min={todayISO()}
            value={tanggal}
            onChange={ubah(pilihTanggal)}
          />
        </Field>

        <div className="form-grid three">
          <Field label="Jam mulai">
            <select
              className="select"
              value={mulai ?? ''}
              onChange={ubah(pilihMulai)}
              disabled={!lap || loadingJadwal}
            >
              <option value="">Pilih</option>
              {jamOpsi.slice(0, -1).map((h) => (
                <option
                  key={h}
                  value={h}
                  disabled={slotPilihan(h) !== 'free'}
                >
                  {jamLabel(h)}
                  {slotPilihan(h) === 'busy' ? ' · Terisi' : ''}
                  {slotPilihan(h) === 'past' ? ' · Lewat' : ''}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Jam selesai">
            <select
              className="select"
              value={selesai ?? ''}
              onChange={ubah((v) => setSelesai(num(v)))}
              disabled={mulai === null || loadingJadwal}
            >
              <option value="">Pilih</option>
              {jamOpsi
                .filter((h) => h > mulai)
                .map((h) => (
                  <option
                    key={h}
                    value={h}
                    disabled={
                      !Array.from(
                        { length: h - mulai },
                        (_, index) => mulai + index
                      ).every((jam) => slotTersedia.includes(jam))
                    }
                  >
                    {jamLabel(h)}
                  </option>
                ))}
            </select>
          </Field>

          <Field label="Durasi otomatis">
            <input
              className="input"
              readOnly
              value={hasil.durasi ? `${hasil.durasi} jam` : ''}
              placeholder="—"
            />
          </Field>
        </div>

        {loadingJadwal && (
          <p className="hint">Memuat jadwal lapangan...</p>
        )}

        {!loadingJadwal && lap && slots.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <p className="hint" style={{ marginBottom: 8 }}>
              Keterangan slot jadwal:
            </p>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12 }}>
              <span>🟢 Tersedia</span>
              <span>🔴 Terisi</span>
              <span>⚪ Sudah lewat</span>
            </div>
          </div>
        )}

        {serverError && (
          <div className="alert alert-red" style={{ marginTop: 16 }}>
            <strong>Booking belum bisa dibuat</strong>
            {serverError}
          </div>
        )}

        {!serverError && (errValid || bentrok || tanpaTarif) && (
          <div className="alert alert-red" style={{ marginTop: 16 }}>
            <strong>Booking belum bisa dibuat</strong>
            {bentrok
              ? 'Ada jam yang sudah terisi atau sudah lewat. Silakan pilih jadwal lain.'
              : tanpaTarif
                ? 'Tarif untuk jam ini belum diatur. Hubungi admin.'
                : errValid}
          </div>
        )}

        {!serverError && !errValid && !bentrok && !tanpaTarif && (
          <div className="alert alert-green" style={{ marginTop: 16 }}>
            <strong>
              <Icon name="check" size={14} stroke={2.5} /> Tarif mengikuti hari dan jam yang dipilih.
            </strong>

            {hasil.durasi > 0 && (
              <>
                {hariTeks} · {lampuTeks[hasil.lampu]}
                <br />
              </>
            )}

            {lap && (
              <>
                Jam operasional {rentangJam(lap.jam_buka, lap.jam_tutup)} WIB.
                {' '}Tidak ada biaya tambahan.
              </>
            )}
          </div>
        )}

        {mode === 'petugas' && !pemilik && (
          <p className="hint" style={{ marginTop: 10 }}>
            Pilih akun penyewa untuk melanjutkan.
          </p>
        )}
      </div>

      <aside className="card">
        <h2 className="card-title" style={{ marginBottom: 14 }}>
          {mode === 'penyewa' ? 'Ringkasan booking' : 'Ringkasan biaya'}
        </h2>

        <dl style={{ margin: 0 }}>
          {mode === 'penyewa' ? (
            <>
              <div className="kv">
                <dt>Lapangan</dt>
                <dd>{lap?.nama || '—'}</dd>
              </div>

              <div className="kv">
                <dt>Jadwal</dt>
                <dd>
                  {tanggal ? tanggalPendek(tanggal) : '—'}
                </dd>
              </div>

              <div className="kv">
                <dt>Waktu</dt>
                <dd>
                  {hasil.durasi
                    ? `${jamLabel(mulai)}–${jamLabel(selesai)} WIB`
                    : '—'}
                </dd>
              </div>

              <div className="kv">
                <dt>Tarif per jam</dt>
                <dd>{tarifTeks}</dd>
              </div>

              <div className="kv">
                <dt>Durasi</dt>
                <dd>{hasil.durasi ? `${hasil.durasi} jam` : '—'}</dd>
              </div>

              <div className="kv">
                <dt>Subtotal</dt>
                <dd>{rupiah(hasil.total)}</dd>
              </div>
            </>
          ) : (
            <>
              <div className="kv">
                <dt>Tarif</dt>
                <dd>{hasil.durasi ? hariTeks : '—'}</dd>
              </div>

              <div className="kv">
                <dt>Lampu</dt>
                <dd>
                  {!hasil.durasi
                    ? '—'
                    : hasil.lampu === 'semua'
                      ? 'Termasuk'
                      : hasil.lampu === 'tidak'
                        ? 'Tidak'
                        : 'Sebagian'}
                </dd>
              </div>

              <div className="kv">
                <dt>Per jam</dt>
                <dd>{tarifTeks}</dd>
              </div>

              <div className="kv">
                <dt>Durasi</dt>
                <dd>{hasil.durasi ? `${hasil.durasi} jam` : '—'}</dd>
              </div>
            </>
          )}
        </dl>

        <div
          className="total-line"
          style={{
            flexDirection: mode === 'penyewa' ? 'row' : 'column',
            alignItems: mode === 'penyewa' ? 'center' : 'flex-start',
            gap: 8,
          }}
        >
          <span>Total biaya</span>
          <span className="total-amount">{rupiah(hasil.total)}</span>
        </div>

        <div style={{ margin: '12px 0 18px' }}>
          <StatusBadge status="menunggu_pembayaran" />
        </div>

        <p className="muted" style={{ fontSize: 12, marginBottom: 20 }}>
          {mode === 'penyewa'
            ? 'Booking akan berstatus Menunggu pembayaran. Lakukan pembayaran di loket sebelum batas waktu.'
            : 'Pembayaran dikonfirmasi terpisah setelah dana diterima di loket.'}
        </p>

        <div className="act-btns">
          <button
            className="btn btn-primary btn-block"
            disabled={!siap || loadingSubmit}
            onClick={submit}
          >
            {loadingSubmit
              ? 'Menyimpan...'
              : 'Buat booking'}

            {!loadingSubmit && mode === 'penyewa' && (
              <Icon name="arrow-right" size={16} />
            )}
          </button>

          {mode === 'petugas' && (
            <button
              className="btn btn-ghost btn-block"
              onClick={() => nav(-1)}
            >
              Batal
            </button>
          )}
        </div>

        {mode === 'penyewa' && (
          <p className="hint" style={{ marginTop: 14 }}>
            Dengan melanjutkan, kamu menyetujui aturan booking.
          </p>
        )}
      </aside>
    </div>
  );
}