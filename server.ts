import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { connectDatabase, getDatabaseHealth } from './server/config/database.ts';
import { env } from './server/config/env.ts';
import { errorHandler, notFoundHandler } from './server/middleware/errorHandler.ts';
import { resolveSafeUploadPath } from './server/middleware/upload.ts';
import { initializeStoreSeed } from './server/repositories/store.ts';
import adminRoutes from './server/routes/adminRoutes.ts';
import authRoutes from './server/routes/authRoutes.ts';
import cartRoutes from './server/routes/cartRoutes.ts';
import orderRoutes from './server/routes/orderRoutes.ts';
import productRoutes from './server/routes/productRoutes.ts';

async function bootstrap() {
  await connectDatabase();
  await initializeStoreSeed();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers (never set X-Frame-Options so iframe preview works properly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict origin-checked CORS for optional external origins
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && env.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // Serve admin-uploaded product images with strict path confinement
  app.get('/uploads/:filename', (req, res) => {
    const safePath = resolveSafeUploadPath(String(req.params.filename ?? ''));
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(safePath);
  });

  // API Health
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ShopSphere API',
      database: getDatabaseHealth(),
    });
  });

  // REST API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);

  // Unknown API route handler
  app.use('/api/*', notFoundHandler);

  // Frontend serving: Vite dev middleware in development, static dist in production
  if (!env.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[ShopSphere] Server listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[ShopSphere] Fatal startup error:', err);
  process.exit(1);
});
