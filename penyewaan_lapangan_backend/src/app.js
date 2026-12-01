import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();
app.disable('x-powered-by');

// crossOriginResourcePolicy "cross-origin": gambar di /uploads boleh dimuat oleh frontend (origin berbeda).
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '100kb' }));

app.use('/uploads', express.static(env.UPLOAD_DIR, { maxAge: '7d', index: false, dotfiles: 'deny' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
