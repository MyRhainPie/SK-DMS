import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApiRouter } from './lib/routes.mjs';
import { createStore } from './lib/store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = fs.existsSync(path.join(process.cwd(), 'public'))
  ? path.join(process.cwd(), 'public')
  : path.join(__dirname, 'public');
const INDEX_HTML = path.join(PUBLIC_DIR, 'index.html');

export function createApp(options = {}) {
  const app = express();
  const store = options.store || createStore(options);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers suitable for iframe embedding in AI Studio & Vercel
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', createApiRouter(store));

  app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));

  app.use((req, res) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      return res.sendFile(INDEX_HTML);
    }
    return res.status(404).json({ error: 'Not found' });
  });

  return app;
}

const app = createApp();

const isMainModule =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL && isMainModule) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';

  app.listen(PORT, HOST, () => {
    console.log(`SK Pugaan DMS server running at http://localhost:${PORT}`);
  });
}

export default app;
