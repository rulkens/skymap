import { configDefaults, defineConfig } from 'vitest/config';
import { weslStaticPlugin } from './tools/utils/vite/weslStaticPlugin.ts';
import react from '@vitejs/plugin-react';

import { satelliteJsDistAlias } from './tools/utils/vite/satelliteJsDistAlias.ts';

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
  plugins: [react(), weslStaticPlugin()],
  test: {
    experimental: { fsModuleCache: true },
    environment: 'node',
    include: [
      'tests/**/*.test.ts',
      'tests/**/*.test.tsx',
      'packages/move-files/tests/**/*.test.ts',
      'packages/shared/tests/**/*.test.{ts,tsx}',
      'packages/mcpm-workbench/tests/**/*.test.{ts,tsx}',
    ],
    // Two astro builds (~20 s); run by `npm run site:modes` (vitest.site.config.ts).
    exclude: [...configDefaults.exclude, 'tests/packages/website/siteMode.test.ts'],
    setupFiles: ['tests/setup/webgpuGlobals.ts', 'tests/setup/reactTestEnv.ts'],
  },
});
