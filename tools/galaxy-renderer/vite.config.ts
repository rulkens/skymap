/**
 * Galaxy Renderer — Vite dev server config. A sibling dev tool (own port,
 * see `../utils/io/devPorts.ts`; own `root` at this directory), not part of
 * the runtime bundle.
 * `publicDir` points at the repo's `public/` so the compare panel can serve
 * curated reference images from one source; the shaders are the runtime's
 * own, linked through `wesl.toml`'s `root`.
 *
 * `weslToml` is passed EXPLICITLY: the plugin otherwise reads
 * `<process.cwd()>/wesl.toml`, and `npm run galaxy-renderer` keeps cwd at the
 * repo root, where the RUNTIME's toml lives — omit the path and it links
 * against the wrong shader set and never finds this tool's `.wesl` files.
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { weslStaticPlugin } from '../utils/vite/weslStaticPlugin.ts';

import { DEV_PORTS } from '../utils/io/devPorts.ts';
import { distDir } from '../utils/io/distDir.ts';
import { toolPages } from '../utils/io/toolPages.ts';

export default defineConfig(({ command }) => ({
  root: resolve(import.meta.dirname),
  // Build = the /galaxy/ subpath deploy (docs/DEPLOY.md). envDir at the repo
  // root is load-bearing: with `root:` here Vite looks for env files locally
  // and dataUrl() silently falls back to same-origin /data/. publicDir off in
  // build: the main shell already serves those files; copying duplicates GBs.
  base: command === 'build' ? `/${toolPages.galaxyRenderer}/` : '/',
  publicDir: command === 'build' ? false : resolve(import.meta.dirname, '../../public'),
  envDir: resolve(import.meta.dirname, '../../'),
  build: { outDir: resolve(distDir, toolPages.galaxyRenderer), emptyOutDir: true },
  server: { port: DEV_PORTS.galaxyRenderer },
  plugins: [weslStaticPlugin({ weslToml: resolve(import.meta.dirname, 'wesl.toml') }), react()],
}));
