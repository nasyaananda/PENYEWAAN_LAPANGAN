
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { buildSeed } from '../data/seed';

import {
  bisaDitandaiSelesai,
  cariBentrok,
  hitungBiaya,
  hourStr,
  kodeBooking,
  validasiBooking,
} from '../lib/booking';

import { nowStamp, rupiah } from '../lib/format';

import {
  apiGet,
  apiPost,
  apiPut,
  clearToken,
  getToken,
  setToken,
} from '../lib/api';

const KEY = 'lapangin_demo_v1';

const Ctx = createContext(null);

export const useApp = () => useContext(Ctx);

function load() {
  try {
    const raw = localStorage.getItem(KEY);

    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Abaikan error penyimpanan
  }

  return buildSeed();
}

const nextId = (arr) =>
  arr.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;

const gagal = (error, errors) => ({
  ok: false,
  error,
  errors,
});

export function AppProvider({ children }) {
  const [state, setState] = useState(load);

  const ref = useRef(state);

  const [sessionId, setSessionId] = useState(null);

  const [authLoading, setAuthLoading] = useState(true);

  const sessionRef = useRef(null);

  // ---------- Penyimpanan data lokal sementara ----------

  const commit = useCallback((next) => {
    ref.current = next;
    setState(next);

    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Abaikan jika penyimpanan penuh
    }
  }, []);

  // ---------- Session ----------

  const setSession = useCallback((id) => {
    const nilai = id ? Number(id) : null;

    sessionRef.current = nilai;
    setSessionId(nilai);
  }, []);

  // ---------- Simpan user dari backend ----------

  const simpanUser = useCallback(
    (dataUser) => {
      const u = {
        ...dataUser,
        id: Number(dataUser.id),
        status: String(dataUser.status || '').toLowerCase(),
      };

      const s = ref.current;

      const users = [...(s.users || [])];

      const index = users.findIndex(
        (x) => Number(x.id) === u.id
      );

      if (index >= 0) {
        users[index] = {
          ...users[index],
          ...u,
        };
      } else {
        users.push(u);
      }

      commit({
        ...s,
        users,
      });
    },
    [commit]
  );

  // ---------- Pulihkan sesi login ----------

  useEffect(() => {
    let aktif = true;

    const pulihkanSesi = async () => {
      const token = getToken();

      if (!token) {
        if (aktif) {
          setAuthLoading(false);
        }

        return;
      }

      try {
        const result = await apiGet('/auth/me');

        if (!aktif) return;

        simpanUser(result.user);

        setSession(result.user.id);
      } catch (error) {
        clearToken();

        setSession(null);
      } finally {
        if (aktif) {
          setAuthLoading(false);
        }
      }
    };

    pulihkanSesi();

    return () => {
      aktif = false;
    };
  }, [simpanUser, setSession]);

  // ---------- Audit lokal sementara ----------

  const withAudit = (s, entry) => ({
    ...s,
    audit: [
      {
        id: nextId(s.audit || []),
        booking_id: null,
        waktu: nowStamp(),
        ...entry,
      },
      ...(s.audit || []),
    ],
  });

  // ---------- User aktif ----------

  const actor = () =>
    ref.current.users.find(
      (u) => Number(u.id) === Number(sessionRef.current)
    ) || null;

  const user = useMemo(
    () =>
      state.users.find(
        (u) =>
          Number(u.id) === Number(sessionId) &&
          String(u.status).toLowerCase() === 'aktif'
      ) || null,
    [state.users, sessionId]
  );

  // ---------- Validasi ----------

  const cekUsername = (s, username, kecuali = null) =>
    s.users.some(
      (u) =>
        Number(u.id) !== Number(kecuali) &&
        u.username?.toLowerCase() === username.trim().toLowerCase()
    );

  const cekHp = (hp) =>
    /^(\+62|62|0)8[0-9]{8,12}$/.test(
      String(hp || '').replace(/[\s-]/g, '')
    );

  // =====================================================
  // AUTH - BACKEND EXPRESS
  // =====================================================

  // ---------- Login ----------

  const login = async (username, password) => {
    try {
      const result = await apiPost('/auth/login', {
        username: String(username).trim(),
        password,
      });

      setToken(result.token);

      simpanUser(result.user);

      setSession(result.user.id);

      return {
        ok: true,
        user: result.user,
      };
    } catch (error) {
      return gagal(
        error.message || 'Username atau password salah.',
        error.errors
      );
    }
  };

  // ---------- Logout ----------

  const logout = () => {
    clearToken();

    setSession(null);
  };

  // ---------- Registrasi ----------

  const register = async ({
    nama,
    username,
    password,
    no_hp,
  }) => {
    const errors = {};

    if (!nama?.trim()) {
      errors.nama = 'Nama lengkap wajib diisi.';
    }

    if (!/^[a-z0-9_.]{4,20}$/i.test((username || '').trim())) {
      errors.username =
        'Username 4–20 karakter: huruf, angka, titik, atau garis bawah.';
    }

    if ((password || '').length < 8) {
      errors.password = 'Password minimal 8 karakter.';
    }

    if (!cekHp(no_hp)) {
      errors.no_hp =
        'Nomor HP tidak valid. Contoh: 081234567890.';
    }

    if (Object.keys(errors).length > 0) {
      return gagal('Periksa kembali isian kamu.', errors);
    }

    try {
      const result = await apiPost('/auth/register', {
        nama: nama.trim(),
        username: username.trim().toLowerCase(),
        password,
        no_hp: no_hp.replace(/[\s-]/g, ''),
      });

      setToken(result.token);

      simpanUser(result.user);

      setSession(result.user.id);

      return {
        ok: true,
        user: result.user,
      };
    } catch (error) {
      return gagal(
        error.message || 'Registrasi gagal.',
        error.errors
      );
    }
  };

  // ---------- Update profil ----------

  const updateProfile = async ({
    nama,
    username,
    no_hp,
    password,
    konfirmasi,
  }) => {
    const me = actor();

    const errors = {};

    if (!me) {
      return gagal(
        'Sesi pengguna tidak ditemukan. Silakan login kembali.'
      );
    }

    if (!nama?.trim()) {
      errors.nama = 'Nama lengkap wajib diisi.';
    }

    if (!/^[a-z0-9_.]{4,20}$/i.test((username || '').trim())) {
      errors.username =
        'Username 4–20 karakter: huruf, angka, titik, atau garis bawah.';
    }

    if (!cekHp(no_hp)) {
      errors.no_hp = 'Nomor HP tidak valid.';
    }

    if (password) {
      if (password.length < 8) {
        errors.password = 'Password minimal 8 karakter.';
      } else if (password !== konfirmasi) {
        errors.konfirmasi = 'Konfirmasi password tidak sama.';
      }
    }

    if (Object.keys(errors).length > 0) {
      return gagal('Periksa kembali isian kamu.', errors);
    }

    try {
      const body = {
        nama: nama.trim(),
        username: username.trim().toLowerCase(),
        no_hp: no_hp.replace(/[\s-]/g, ''),
      };

      if (password) {
        body.password = password;
        body.konfirmasi = konfirmasi;
      }

      const result = await apiPut('/auth/profile', body);

      simpanUser(result.user);

      return {
        ok: true,
      };
    } catch (error) {
      return gagal(
        error.message || 'Gagal menyimpan profil.',
        error.errors
      );
    }
  };

  // =====================================================
  // BOOKING - SEMENTARA DATA DEMO
  // =====================================================

  const createBooking = ({
    lapangan_id,
    tanggal,
    mulaiH,
    selesaiH,
    penyewa_id,
  }) => {
    const s = ref.current;

    const me = actor();

    if (
      !me ||
      (me.role !== 'penyewa' && me.role !== 'petugas')
    ) {
      return gagal('Akun ini tidak bisa membuat booking.');
    }

    const pemilik =
      me.role === 'penyewa'
        ? me
        : s.users.find(
            (u) =>
              Number(u.id) === Number(penyewa_id) &&
              u.role === 'penyewa'
          );

    if (!pemilik) {
      return gagal('Pilih akun penyewa terlebih dahulu.');
    }

    const lap = s.lapangan.find(
      (l) => Number(l.id) === Number(lapangan_id)
    );

    const err = validasiBooking({
      lapangan: lap,
      tanggal,
      mulaiH,
      selesaiH,
    });

    if (err) return gagal(err);

    if (
      cariBentrok(s.bookings, {
        lapangan_id: lap.id,
        tanggal,
        mulaiH,
        selesaiH,
      })
    ) {
      return gagal(
        'Jadwal bentrok dengan booking lain. Pilih jam yang masih kosong.'
      );
    }

    const hasil = hitungBiaya(
      s.tarif,
      lap,
      tanggal,
      mulaiH,
      selesaiH
    );

    if (!hasil.semuaAdaTarif) {
      return gagal(
        'Tarif untuk jam ini belum diatur. Hubungi admin.'
      );
    }

    const seq = s.seq + 1;

    const b = {
      id: nextId(s.bookings),
      kode: kodeBooking(tanggal, seq),
      user_id: pemilik.id,
      lapangan_id: lap.id,
      tanggal,
      jam_mulai: hourStr(mulaiH),
      jam_selesai: hourStr(selesaiH),
      durasi_jam: hasil.durasi,
      total_biaya: hasil.total,
      status: 'menunggu_pembayaran',
      created_at: nowStamp(),
      dibuat_oleh: me.id,
      metode_bayar: null,
    };

    const ket =
      me.role === 'petugas'
        ? `Membuat booking ${lap.nama} atas nama ${pemilik.nama}`
        : `Membuat booking ${lap.nama}`;

    commit(
      withAudit(
        {
          ...s,
          seq,
          bookings: [...s.bookings, b],
        },
        {
          user_id: me.id,
          aksi: 'booking',
          booking_id: b.id,
          keterangan: ket,
        }
      )
    );

    return {
      ok: true,
      booking: b,
    };
  };

  // ---------- Ubah status booking ----------

  const ubahStatus = (
    id,
    dari,
    ke,
    aksi,
    ket,
    extra = {}
  ) => {
    const s = ref.current;

    const b = s.bookings.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!b) {
      return gagal('Booking tidak ditemukan.');
    }

    if (!dari.includes(b.status)) {
      return gagal(
        'Status booking saat ini tidak mengizinkan aksi ini.'
      );
    }

    const me = actor();

    commit(
      withAudit(
        {
          ...s,
          bookings: s.bookings.map((x) =>
            Number(x.id) === Number(id)
              ? { ...x, status: ke, ...extra }
              : x
          ),
        },
        {
          user_id: me.id,
          aksi,
          booking_id: id,
          keterangan: ket,
        }
      )
    );

    return { ok: true };
  };

  // ---------- Batalkan booking ----------

  const cancelBooking = (id) => {
    const me = actor();

    const b = ref.current.bookings.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!b) {
      return gagal('Booking tidak ditemukan.');
    }

    if (me?.role === 'penyewa') {
      if (Number(b.user_id) !== Number(me.id)) {
        return gagal(
          'Kamu hanya bisa membatalkan booking milikmu.'
        );
      }

      return ubahStatus(
        id,
        ['menunggu_pembayaran'],
        'dibatalkan',
        'batal',
        'Membatalkan booking'
      );
    }

    if (me?.role === 'petugas') {
      return ubahStatus(
        id,
        ['menunggu_pembayaran', 'dikonfirmasi'],
        'dibatalkan',
        'batal',
        'Membatalkan booking'
      );
    }

    return gagal(
      'Aksi ini hanya untuk penyewa dan petugas.'
    );
  };

  // ---------- Konfirmasi pembayaran ----------

  const confirmPayment = (id, metode) => {
    if (actor()?.role !== 'petugas') {
      return gagal(
        'Hanya petugas yang bisa mengonfirmasi pembayaran.'
      );
    }

    const b = ref.current.bookings.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!b) {
      return gagal('Booking tidak ditemukan.');
    }

    return ubahStatus(
      id,
      ['menunggu_pembayaran'],
      'dikonfirmasi',
      'bayar',
      `Konfirmasi pembayaran ${rupiah(b.total_biaya)}`,
      { metode_bayar: metode }
    );
  };

  // ---------- Tandai selesai ----------

  const markSelesai = (id) => {
    if (actor()?.role !== 'petugas') {
      return gagal(
        'Hanya petugas yang bisa menandai booking selesai.'
      );
    }

    const b = ref.current.bookings.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!b) {
      return gagal('Booking tidak ditemukan.');
    }

    if (!bisaDitandaiSelesai(b)) {
      return gagal(
        'Booking baru bisa ditandai selesai setelah dikonfirmasi dan waktu bermain berakhir.'
      );
    }

    return ubahStatus(
      id,
      ['dikonfirmasi'],
      'selesai',
      'selesai',
      'Menandai booking selesai'
    );
  };

  // =====================================================
  // ADMIN - JENIS LAPANGAN
  // =====================================================

  const adminOnly = () =>
    actor()?.role === 'admin'
      ? null
      : gagal('Aksi ini hanya untuk admin.');

  const catatAdmin = (s, ket) =>
    withAudit(s, {
      user_id: actor().id,
      aksi: 'ubah_data',
      keterangan: ket,
    });

  const saveJenis = ({ id, nama, status }) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    if (!nama.trim()) {
      return gagal('Nama jenis wajib diisi.');
    }

    if (
      s.jenis.some(
        (j) =>
          Number(j.id) !== Number(id) &&
          j.nama.toLowerCase() === nama.trim().toLowerCase()
      )
    ) {
      return gagal('Nama jenis sudah ada.');
    }

    const jenis = id
      ? s.jenis.map((j) =>
          Number(j.id) === Number(id)
            ? { ...j, nama: nama.trim(), status }
            : j
        )
      : [
          ...s.jenis,
          {
            id: nextId(s.jenis),
            nama: nama.trim(),
            status,
          },
        ];

    commit(
      catatAdmin(
        { ...s, jenis },
        `${id ? 'Mengubah' : 'Menambah'} jenis lapangan ${nama.trim()}`
      )
    );

    return { ok: true };
  };

  const deleteJenis = (id) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    if (
      s.lapangan.some(
        (l) => Number(l.jenis_id) === Number(id)
      )
    ) {
      return gagal(
        'Jenis ini masih dipakai lapangan. Pindahkan atau hapus lapangannya dulu.'
      );
    }

    const j = s.jenis.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!j) return gagal('Jenis lapangan tidak ditemukan.');

    commit(
      catatAdmin(
        {
          ...s,
          jenis: s.jenis.filter(
            (x) => Number(x.id) !== Number(id)
          ),
        },
        `Menghapus jenis lapangan ${j.nama}`
      )
    );

    return { ok: true };
  };

  // =====================================================
  // ADMIN - LAPANGAN
  // =====================================================

  const saveLapangan = (data) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    const errors = {};

    if (!data.nama.trim()) {
      errors.nama = 'Nama lapangan wajib diisi.';
    }

    if (!data.jenis_id) {
      errors.jenis_id = 'Pilih jenis lapangan.';
    }

    const buka = parseInt(data.jam_buka, 10);
    const tutup = parseInt(data.jam_tutup, 10);
    const lampu = parseInt(data.jam_mulai_lampu, 10);

    if (!(buka < tutup)) {
      errors.jam_tutup =
        'Jam tutup harus setelah jam buka.';
    }

    if (!(lampu >= buka && lampu <= tutup)) {
      errors.jam_mulai_lampu =
        'Jam lampu harus di antara jam buka dan tutup.';
    }

    if (Object.keys(errors).length > 0) {
      return gagal('Periksa kembali isian kamu.', errors);
    }

    const baru = {
      ...data,
      nama: data.nama.trim(),
      jenis_id: Number(data.jenis_id),
    };

    let lapangan = s.lapangan;
    let tarif = s.tarif;
    let ket;

    if (data.id) {
      const lama = s.lapangan.find(
        (l) => Number(l.id) === Number(data.id)
      );

      lapangan = s.lapangan.map((l) =>
        Number(l.id) === Number(data.id)
          ? { ...l, ...baru }
          : l
      );

      ket =
        lama?.status !== baru.status
          ? `Mengubah status ${baru.nama}: ${
              baru.status === 'aktif' ? 'Aktif' : 'Perawatan'
            }`
          : `Mengubah data lapangan ${baru.nama}`;
    } else {
      const id = nextId(s.lapangan);

      lapangan = [
        ...s.lapangan,
        { ...baru, id },
      ];

      let tid = nextId(s.tarif);

      tarif = [...s.tarif];

      [
        ['weekday', 0],
        ['weekday', 1],
        ['weekend', 0],
        ['weekend', 1],
      ].forEach(([tipe, l]) =>
        tarif.push({
          id: tid++,
          lapangan_id: id,
          tipe_hari: tipe,
          pakai_lampu: l,
          harga_per_jam: 0,
        })
      );

      ket = `Menambah lapangan ${baru.nama}`;
    }

    commit(
      catatAdmin(
        { ...s, lapangan, tarif },
        ket
      )
    );

    return { ok: true };
  };

  const deleteLapangan = (id) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    if (
      s.bookings.some(
        (b) => Number(b.lapangan_id) === Number(id)
      )
    ) {
      return gagal(
        'Lapangan ini punya riwayat booking, jadi tidak bisa dihapus. Ubah statusnya menjadi Perawatan agar tidak bisa dipesan.'
      );
    }

    const l = s.lapangan.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!l) return gagal('Lapangan tidak ditemukan.');

    commit(
      catatAdmin(
        {
          ...s,
          lapangan: s.lapangan.filter(
            (x) => Number(x.id) !== Number(id)
          ),
          tarif: s.tarif.filter(
            (t) => Number(t.lapangan_id) !== Number(id)
          ),
        },
        `Menghapus lapangan ${l.nama}`
      )
    );

    return { ok: true };
  };

  // =====================================================
  // ADMIN - TARIF
  // =====================================================

  const saveTarif = (lapangan_id, v) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    const peta = {
      'weekday-0': v.weekday_siang,
      'weekday-1': v.weekday_malam,
      'weekend-0': v.weekend_siang,
      'weekend-1': v.weekend_malam,
    };

    if (
      Object.values(peta).some(
        (x) => !(Number(x) > 0)
      )
    ) {
      return gagal(
        'Semua tarif harus diisi dengan angka lebih dari 0.'
      );
    }

    let tarif = [...s.tarif];

    let tid = nextId(s.tarif);

    Object.entries(peta).forEach(([k, harga]) => {
      const [tipe, lampu] = k.split('-');

      const i = tarif.findIndex(
        (t) =>
          Number(t.lapangan_id) === Number(lapangan_id) &&
          t.tipe_hari === tipe &&
          String(t.pakai_lampu) === lampu
      );

      if (i >= 0) {
        tarif[i] = {
          ...tarif[i],
          harga_per_jam: Number(harga),
        };
      } else {
        tarif.push({
          id: tid++,
          lapangan_id,
          tipe_hari: tipe,
          pakai_lampu: Number(lampu),
          harga_per_jam: Number(harga),
        });
      }
    });

    const l = s.lapangan.find(
      (x) => Number(x.id) === Number(lapangan_id)
    );

    if (!l) return gagal('Lapangan tidak ditemukan.');

    commit(
      catatAdmin(
        { ...s, tarif },
        `Mengubah tarif ${l.nama}`
      )
    );

    return { ok: true };
  };

  // =====================================================
  // ADMIN - PENGGUNA
  // =====================================================

  const saveUser = (data) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    const errors = {};

    if (!data.nama.trim()) {
      errors.nama = 'Nama lengkap wajib diisi.';
    }

    if (!/^[a-z0-9_.]{4,20}$/i.test(data.username.trim())) {
      errors.username =
        'Username 4–20 karakter: huruf, angka, titik, atau garis bawah.';
    } else if (
      cekUsername(s, data.username, data.id)
    ) {
      errors.username = 'Username sudah dipakai.';
    }

    if (!cekHp(data.no_hp)) {
      errors.no_hp = 'Nomor HP tidak valid.';
    }

    if (!data.id && (data.password || '').length < 8) {
      errors.password = 'Password minimal 8 karakter.';
    }

    if (
      data.id &&
      data.password &&
      data.password.length < 8
    ) {
      errors.password = 'Password minimal 8 karakter.';
    }

    if (
      Number(data.id) === Number(actor().id) &&
      (data.role !== 'admin' || data.status !== 'aktif')
    ) {
      errors.role =
        'Kamu tidak bisa menurunkan atau menonaktifkan akunmu sendiri.';
    }

    if (Object.keys(errors).length > 0) {
      return gagal('Periksa kembali isian kamu.', errors);
    }

    const baru = {
      nama: data.nama.trim(),
      username: data.username.trim().toLowerCase(),
      no_hp: data.no_hp.replace(/[\s-]/g, ''),
      role: data.role,
      status: data.status,
    };

    const users = data.id
      ? s.users.map((u) =>
          Number(u.id) === Number(data.id)
            ? {
                ...u,
                ...baru,
                password: data.password || u.password,
              }
            : u
        )
      : [
          ...s.users,
          {
            ...baru,
            id: nextId(s.users),
            password: data.password,
            created_at: nowStamp(),
          },
        ];

    commit(
      catatAdmin(
        { ...s, users },
        `${data.id ? 'Mengubah' : 'Menambah'} pengguna ${baru.nama}`
      )
    );

    return { ok: true };
  };

  const deleteUser = (id) => {
    const deny = adminOnly();

    if (deny) return deny;

    const s = ref.current;

    if (Number(id) === Number(actor().id)) {
      return gagal('Kamu tidak bisa menghapus akunmu sendiri.');
    }

    if (
      s.bookings.some(
        (b) => Number(b.user_id) === Number(id)
      ) ||
      s.audit.some(
        (a) =>
          Number(a.user_id) === Number(id) &&
          a.aksi !== 'login'
      )
    ) {
      return gagal(
        'Akun ini punya riwayat booking atau aktivitas. Nonaktifkan akunnya sebagai gantinya.'
      );
    }

    const u = s.users.find(
      (x) => Number(x.id) === Number(id)
    );

    if (!u) return gagal('Pengguna tidak ditemukan.');

    commit(
      catatAdmin(
        {
          ...s,
          users: s.users.filter(
            (x) => Number(x.id) !== Number(id)
          ),
        },
        `Menghapus pengguna ${u.nama}`
      )
    );

    return { ok: true };
  };

  // ---------- Catat ekspor ----------

  const catatEkspor = (keterangan) => {
    const deny = adminOnly();

    if (deny) return deny;

    commit(
      withAudit(ref.current, {
        user_id: actor().id,
        aksi: 'ekspor',
        keterangan,
      })
    );

    return { ok: true };
  };

  // ---------- Reset demo ----------

  const resetDemo = () => {
    commit(buildSeed());

    clearToken();

    setSession(null);
  };

  // =====================================================
  // CONTEXT VALUE
  // =====================================================

  const value = {
    ...state,

    user,
    authLoading,

    login,
    logout,
    register,
    updateProfile,

    createBooking,
    cancelBooking,
    confirmPayment,
    markSelesai,

    saveJenis,
    deleteJenis,

    saveLapangan,
    deleteLapangan,

    saveTarif,

    saveUser,
    deleteUser,

    catatEkspor,
    resetDemo,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
    </Ctx.Provider>
  );
}
