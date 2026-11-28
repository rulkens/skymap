/**
 * serveDataRawPlugin — serves the repo's git-ignored `data/raw/` at `/data/raw/`. The app's dev
 * server does that by being rooted at the repo; this bench's own server is rooted in its package
 * and would not. A missing file falls through to Vite's SPA index, which `fetchBenchAsset`
 * already reads as "missing".
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const RAW_ROOT = resolve(import.meta.dirname, '../../../data/raw');
const CONTENT_TYPES: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
};

export const serveDataRawPlugin = (): Plugin => ({
  name: 'eye-bench-data-raw',
  configureServer(server) {
    server.middlewares.use('/data/raw', (req, res, next) => {
      const path = resolve(RAW_ROOT, `.${decodeURIComponent((req.url ?? '').split('?')[0]!)}`);
      if (!path.startsWith(RAW_ROOT) || !existsSync(path) || !statSync(path).isFile()) {
        return next();
      }
      const ext = path.slice(path.lastIndexOf('.'));
      res.setHeader('Content-Type', CONTENT_TYPES[ext] ?? 'application/octet-stream');
      createReadStream(path).pipe(res);
    });
  },
});
