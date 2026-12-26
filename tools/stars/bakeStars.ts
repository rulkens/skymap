/**
 * `npm run build-stars -- [--out <dir>] [--pages <n>]` — fills the Rust star bake's path flags from
 * the raw-data registry and runs it. `--out` (default `public/data`) is also where the bake reads
 * the dust bricks, so run it after `build-dust-bricks`. Exits with the binary's code; 2 here also
 * means a raw input is missing.
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { rawDataPath } from '../utils/io/rawDataRegistry';

const { values } = parseArgs({
  options: { out: { type: 'string', default: 'public/data' }, pages: { type: 'string' } },
});

const inputs = [
  ['--gaia-pages', 'gaia.dir'],
  ['--gcns', 'gaia.gcns'],
  ['--hip', 'gaia.hipparcos'],
  ['--hip-xmatch', 'gaia.hip-xmatch'],
  ['--famous-seed', 'famous-stars.seed'],
  ['--constellation-lines', 'constellations.lines'],
  ['--constellation-overrides', 'constellation-overrides.seed'],
] as const;

const flags: string[] = [];
const missing: string[] = [];
for (const [flag, key] of inputs) {
  const path = rawDataPath(key);
  if (!existsSync(path)) missing.push(path);
  flags.push(flag, path);
}
if (missing.length > 0) {
  console.error(`bakeStars: missing inputs:\n  ${missing.join('\n  ')}`);
  process.exit(2);
}

const { status } = spawnSync(
  'cargo',
  [
    'run',
    '--release',
    '--manifest-path',
    'tools/stars-rs/Cargo.toml',
    '--',
    'bake',
    ...flags,
    '--out',
    values.out,
    ...(values.pages ? ['--pages', values.pages] : []),
  ],
  { stdio: 'inherit' },
);
process.exit(status ?? 1);
