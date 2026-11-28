/**
 * Eye bench — Vite dev server config: a sibling dev tool on its own port
 * (`tools/utils/io/devPorts.ts`), own `root`, the repo's shared `public/`. `weslToml` is passed
 * explicitly and `envDir` is the repo root, for the reasons the MCPM workbench's config gives.
 * `__SKYMAP_PROJECT_ROOT__` is defined because `npm run shot` reads it off the page hook. The
 * bench reads git-ignored `data/raw/` files, so it has no deploy: `eye-bench:build` only proves
 * the bundle compiles, into this package's own git-ignored `dist/`.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { weslStaticPlugin } from '../../tools/utils/vite/weslStaticPlugin.ts';
import { serveDataRawPlugin } from './vite/serveDataRawPlugin.ts';

const repoRoot = resolve(import.meta.dirname, '../..');

export default defineConfig(({ command }) => ({
  root: resolve(import.meta.dirname),
  base: '/',
  publicDir: command === 'build' ? false : resolve(repoRoot, 'public'),
  envDir: repoRoot,
  build: { outDir: resolve(import.meta.dirname, 'dist'), emptyOutDir: true },
  define: { __SKYMAP_PROJECT_ROOT__: JSON.stringify(command === 'serve' ? repoRoot : '') },
  // Not in DEV_PORTS: that table is held to the public workbenches page, which has no picture of
  // this dev-only bench. Free of 5173-5800.
  server: { port: 5900 },
  plugins: [
    weslStaticPlugin({ weslToml: resolve(import.meta.dirname, 'wesl.toml') }),
    react(),
    serveDataRawPlugin(),
  ],
}));
