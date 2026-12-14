import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { seedDatabase } from './services/seed.js';
import authRoutes from './routes/auth.js';
import roleRoutes from './routes/roles.js';
import permissionRoutes from './routes/permissions.js';
import userRoutes from './routes/users.js';
import registrationRequestRoutes from './routes/registrationRequests.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const directory = path.dirname(fileURLToPath(import.meta.url));
const frontendDirectory = path.resolve(directory, '../../frontend/dist');

app.disable('x-powered-by');
app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:4200' }));
app.use(express.json({ limit: '32kb' }));

app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on('finish', () => {
    const elapsed = Date.now() - startedAt;
    const line = `[http] ${req.method} ${req.path} ${res.statusCode} ${elapsed}ms`;
    if (res.statusCode >= 500) console.error(line);
    else if (res.statusCode >= 400) console.warn(line);
    else console.info(line);
  });
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/users', userRoutes);
app.use('/api/registration-requests', registrationRequestRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use(express.static(frontendDirectory));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(frontendDirectory, 'index.html'), (error) => {
    if (error) next();
  });
});

app.use((error, req, res, _next) => {
  const status = error.code === '23505' ? 409
    : ['23503', '22P02', '23514'].includes(error.code) ? 400
      : Number(error.status) >= 400 && Number(error.status) < 500 ? Number(error.status) : 500;
  console.error('[api:error]', {
    method: req.method,
    path: req.originalUrl,
    status,
    code: error.code || 'INTERNAL',
    message: error.message,
    stack: process.env.NODE_ENV === 'production' ? undefined : error.stack
  });
  const message = status === 409 ? 'That value already exists or conflicts with another record.'
    : status === 400 ? 'The request contains invalid or conflicting data.'
      : 'Unexpected server error. Check the backend console for details.';
  res.status(status).json({ error: message });
});

await seedDatabase();
app.listen(port, () => console.info(`[server] API and static app listening at http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    console.info(`[server] received ${signal}; closing database pool`);
    await pool.end();
    process.exit(0);
  });
}
