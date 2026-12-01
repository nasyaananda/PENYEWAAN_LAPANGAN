import { asyncHandler, HttpError } from '../middleware/error.js';
import * as svc from '../services/bookingService.js';
import { wajibId } from '../utils/validate.js';

const METODE = ['Tunai di loket', 'Transfer bank', 'QRIS', 'Kartu debit'];

export const buat = asyncHandler(async (req, res) => {
  const data = await svc.buatBooking(req.user, req.body);
  res.status(201).json({ data });
});

export const daftar = asyncHandler(async (req, res) => res.json(await svc.daftarBooking(req.user, req.query)));

export const ringkasan = asyncHandler(async (req, res) => res.json({ data: await svc.ringkasanHariIni() }));

export const detail = asyncHandler(async (req, res) => {
  res.json({ data: await svc.ambilBooking(req.user, wajibId(req.params.id, 'ID booking')) });
});

export const riwayat = asyncHandler(async (req, res) => {
  const id = wajibId(req.params.id, 'ID booking');
  await svc.ambilBooking(req.user, id); // pastikan booking ada
  res.json({ data: await svc.riwayatBooking(id) });
});

export const batal = asyncHandler(async (req, res) => {
  res.json({ data: await svc.batalkanBooking(req.user, wajibId(req.params.id, 'ID booking')) });
});

export const bayar = asyncHandler(async (req, res) => {
  const metode = req.body?.metode ?? METODE[0];
  if (!METODE.includes(metode)) throw new HttpError(400, 'Metode pembayaran tidak valid.', { metode: `Pilih salah satu: ${METODE.join(', ')}.` });
  res.json({ data: await svc.konfirmasiBayar(req.user, wajibId(req.params.id, 'ID booking'), metode) });
});

export const selesai = asyncHandler(async (req, res) => {
  res.json({ data: await svc.tandaiSelesai(req.user, wajibId(req.params.id, 'ID booking')) });
});
