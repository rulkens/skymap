import { defineConfig } from 'vitest/config';

// siteMode.test.ts alone: `npm test` skips it, `npm run site:modes` runs it.
export default defineConfig({
  test: { environment: 'node', include: ['tests/packages/website/siteMode.test.ts'] },
});
