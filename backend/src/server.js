/**
 * Purpose: Builds and starts the Express API, mounts route modules, logs requests, and serves the frontend build.
 * Called by: Started by npm run dev or npm start; npm hooks apply migrations first.
 */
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
import clientRoutes from './routes/clients.js';
import projectRoutes from './routes/projects.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const directory = path.dirname(fileURLToPath(import.meta.url));
const frontendDirectory = path.resolve(directory, '../../frontend/dist');

app.disable('x-powered-by');
app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:4200' }));
app.use(express.json({ limit: '32kb' }));

// This middleware records request duration and response status for backend-console debugging.
app.use((req, res, next) => {
  const startedAt = Date.now();
  // This response callback logs the completed request after Express sends its response.
  res.on('finish', () => {
    const elapsed = Date.now() - startedAt;
    const line = `[http] ${req.method} ${req.path} ${res.statusCode} ${elapsed}ms`;
    if (res.statusCode >= 500) console.error(line);
    else if (res.statusCode >= 400) console.warn(line);
    else console.info(line);
  });
  next();
});

// This callback answers a simple availability check without requiring authentication.
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/users', userRoutes);
app.use('/api/registration-requests', registrationRequestRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/projects', projectRoutes);

// This callback returns a JSON 404 for API paths that have no matching route.
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use(express.static(frontendDirectory));
// This callback serves the React application for browser routes after API routes are checked.
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  // This callback passes file-serving failures to Express error handling.
  res.sendFile(path.join(frontendDirectory, 'index.html'), (error) => {
    if (error) next();
  });
});

// This callback converts database and route exceptions into safe JSON API errors.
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
// This callback logs the local address once Express has finished binding the port.
app.listen(port, () => console.info(`[server] API and static app listening at http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  // This callback closes the database pool cleanly when the process receives a stop signal.
  process.on(signal, async () => {
    console.info(`[server] received ${signal}; closing database pool`);
    await pool.end();
    process.exit(0);
  });
}
