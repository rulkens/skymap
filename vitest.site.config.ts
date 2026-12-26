import { defineConfig } from 'vitest/config';

// siteBuild.test.ts alone: `npm test` skips it, `npm run site:built` runs it.
export default defineConfig({
  test: { environment: 'node', include: ['tests/packages/website/siteBuild.test.ts'] },
});
