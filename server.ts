import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createApiApp, renderAppPageHtml } from './server/app.ts';
import { ensureDbReady } from './server/db.ts';

async function startServer() {
  await ensureDbReady();

  const app = createApiApp();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });

    app.get('/apps/:slug', async (req, res, next) => {
      try {
        const indexFile = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(indexFile, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const result = await renderAppPageHtml({
          templateHtml: transformed,
          slug: String(req.params.slug || ''),
          requestOrigin: `${req.protocol}://${req.get('host')}`,
        });
        if (result.redirectTo) {
          return res.redirect(301, result.redirectTo);
        }
        return res
          .status(result.status)
          .set('Content-Type', 'text/html; charset=utf-8')
          .send(result.html);
      } catch (err) {
        return next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));

    app.get('/apps/:slug', async (req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        return res.status(404).send('Build output not found. Run npm run build first.');
      }
      const templateHtml = fs.readFileSync(indexFile, 'utf8');
      const result = await renderAppPageHtml({
        templateHtml,
        slug: String(req.params.slug || ''),
        requestOrigin: `${req.protocol}://${req.get('host')}`,
      });
      if (result.redirectTo) {
        return res.redirect(301, result.redirectTo);
      }
      return res
        .status(result.status)
        .set('Content-Type', 'text/html; charset=utf-8')
        .send(result.html);
    });

    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send('Build output not found. Run npm run build first.');
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Asif AppHub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Asif AppHub server:', err);
  process.exit(1);
});
