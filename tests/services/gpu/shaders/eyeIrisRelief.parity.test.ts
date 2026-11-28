/**
 * The iris map's relief is encoded into its alpha by `deriveIrisRelief.py` and decoded in
 * `eye/corneaFragment.wesl`: a drift in either constant raises or sinks the whole iris, which
 * still looks plausible, so nothing else would catch it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const SCRIPT = read('packages/eye-bench/scripts/deriveIrisRelief.py');
const FRAGMENT = read('src/services/gpu/shaders/eye/corneaFragment.wesl');

const valueOf = (source: string, pattern: RegExp): number => {
  const match = pattern.exec(source);
  if (match === null) throw new Error(`no match for ${pattern}`);
  return Number(match[1]);
};

it('the shader decodes the relief with the encoder’s range and zero', () => {
  expect(valueOf(FRAGMENT, /const IRIS_RELIEF_RANGE_MM: f32 = ([0-9.]+);/)).toBe(
    valueOf(SCRIPT, /^ALPHA_RANGE_MM = ([0-9.]+)$/m),
  );
  expect(valueOf(FRAGMENT, /const IRIS_RELIEF_ZERO: f32 = ([0-9.]+);/)).toBe(
    valueOf(SCRIPT, /^ALPHA_ZERO = ([0-9]+)$/m),
  );
});
