import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { ZodError } from 'zod';
import { createAuth } from './auth.js';
import { createMarketplace } from './marketplace.js';
import { createSupport } from './support.js';
import { ApiError } from './validation.js';

const defaultDist = resolve(import.meta.dirname, '..', 'dist');

export function createApp(db, { secure = false, demo = false, google = null, distDir = defaultDist } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (secure || process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }
  app.use((request, response, next) => {
    response.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    next();
  });
  app.use('/api', (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    const hasBody = Number(request.headers['content-length'] || 0) > 0 || Boolean(request.headers['transfer-encoding']);
    if (['POST', 'PATCH'].includes(request.method) && hasBody && !request.is('application/json')) {
      return next(new ApiError(415, 'invalidInput'));
    }
    next();
  });
  app.use('/api', express.json({ limit: '24kb' }));
  const { router, requireUser } = createAuth(db, secure, google);
  app.get('/api/health', (request, response) => response.json({ ok: true, demo }));
  app.use('/api/auth', router);
  app.use('/api', createMarketplace(db, requireUser, demo));
  app.use('/api', createSupport(db, demo));
  app.use('/api', (request, response) => response.status(404).json({ error: 'notFound' }));

  if (existsSync(resolve(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get('/{*path}', (request, response) => response.sendFile(resolve(distDir, 'index.html')));
  }

  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    if (error instanceof ZodError) return response.status(400).json({ error: 'invalidInput', fields: error.issues.map((issue) => issue.path.join('.')) });
    if (error instanceof ApiError) return response.status(error.status).json({ error: error.message });
    if (error.status === 400 || error.status === 413) return response.status(error.status).json({ error: 'invalidInput' });
    console.error(error);
    response.status(500).json({ error: 'serverError' });
  });

  return app;
}
