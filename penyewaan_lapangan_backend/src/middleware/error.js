export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const notFound = (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, errors: err.errors });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Format JSON tidak valid.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ message: 'Data yang dikirim terlalu besar.' });
  if (err?.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran gambar maksimal 5 MB.' : 'Unggahan gambar tidak valid.';
    return res.status(400).json({ message: msg });
  }
  if (err?.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Data sudah ada (duplikat).' });
  if (err?.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'Data masih dipakai data lain sehingga tidak bisa dihapus.' });
  console.error(err); // detail error hanya di log server, tidak dikirim ke klien
  return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
}
