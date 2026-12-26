import { configDefaults, defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { weslStaticPlugin } from './tools/utils/vite/weslStaticPlugin.ts';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { satelliteJsDistAlias } from './tools/utils/vite/satelliteJsDistAlias.ts';

// Vite's TS/JSX transform reads the nearest tsconfig.json (target, jsx), which
// vitest's fs module cache does not key on; a tsconfig edit would serve stale code.
const tsconfigByDir = new Map<string, string>();
function nearestTsconfigHash(dir: string): string {
  const known = tsconfigByDir.get(dir);
  if (known !== undefined) return known;
  const file = path.join(dir, 'tsconfig.json');
  const hash = existsSync(file)
    ? createHash('sha1').update(readFileSync(file)).digest('hex')
    : dir === path.dirname(dir)
      ? ''
      : nearestTsconfigHash(path.dirname(dir));
  tsconfigByDir.set(dir, hash);
  return hash;
}
const tsconfigCacheKey: Plugin = {
  name: 'cosmomap:tsconfig-cache-key',
  configureVitest: ({ experimental_defineCacheKeyGenerator }) =>
    experimental_defineCacheKeyGenerator(({ id }) =>
      nearestTsconfigHash(path.dirname(id.split('?')[0]!)),
    ),
};

// Vitest doesn't auto-inherit plugins from vite.config.ts in our setup,
// so we re-register weslStaticPlugin here. Without this, Vitest's SSR transform
// pipeline tries to parse .wesl files as JavaScript and rolldown rejects
// them as syntax errors. The plugin claims those imports first and emits
// a string, which is what the existing tests expect.
//
// The React plugin is included here (not just in vite.config.ts) so that
// Vitest can transform .tsx component files — without it, JSX syntax in
// test files triggers a parse error in the SSR pipeline.
export default defineConfig({
  resolve: { alias: satelliteJsDistAlias },
  plugins: [react(), weslStaticPlugin(), tsconfigCacheKey],
  test: {
    // Outside node_modules so CI's dependency cache never carries it.
    experimental: { fsModuleCache: true, fsModuleCachePath: '.vitest-cache' },
    environment: 'node',
    include: [
      'tests/**/*.test.ts',
      'tests/**/*.test.tsx',
      'packages/move-files/tests/**/*.test.ts',
      'packages/shared/tests/**/*.test.{ts,tsx}',
      'packages/mcpm-workbench/tests/**/*.test.{ts,tsx}',
      'packages/studio/tests/**/*.test.{ts,tsx}',
    ],
    // An astro build (~10 s); run by `npm run site:built` (vitest.site.config.ts).
    exclude: [...configDefaults.exclude, 'tests/packages/website/siteBuild.test.ts'],
    setupFiles: ['tests/setup/webgpuGlobals.ts', 'tests/setup/reactTestEnv.ts'],
  },
});
