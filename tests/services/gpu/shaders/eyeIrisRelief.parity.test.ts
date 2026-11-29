/**
 * The iris map's relief is encoded into its alpha by `deriveIrisRelief.py` and decoded in
 * `eye/iris.wesl`: a drift in either constant raises or sinks the whole iris, which
 * still looks plausible, so nothing else would catch it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const SCRIPT = read('packages/eye-bench/scripts/deriveIrisRelief.py');
const FRAGMENT = read('src/services/gpu/shaders/eye/iris.wesl');

const valueOf = (source: string, pattern: RegExp): number => {
  const match = pattern.exec(source);
  if (match === null) throw new Error(`no match for ${pattern}`);
  return Number(match[1]);
};

// The map's colour is divided by the shading the shader gives its relief under the photo's light; a
// drift leaves the photo's own shading counted twice or taken out too far, which also still looks
// plausible.
it('the de-lighting divides out the shading the shader adds back', () => {
  const OPTICS = read('src/services/gpu/shaders/eye/optics.wesl');
  const LIGHT = read('src/services/gpu/shaders/eye/light.wesl');
  const pairs: [string, string][] = [
    [FRAGMENT, 'IRIS_RELIEF_SHADING'],
    [FRAGMENT, 'IRIS_RELIEF_MAX_SLOPE'],
    [FRAGMENT, 'IRIS_SHADOW_TAPS'],
    [FRAGMENT, 'IRIS_PARALLAX_MIN_DEPTH_RATE'],
    [OPTICS, 'AQUEOUS_INDEX'],
    [LIGHT, 'DISC_BAND_RATIO'],
  ];
  for (const [shader, name] of pairs) {
    expect(valueOf(shader, new RegExp(`const ${name}: [if]32 = ([0-9.]+);`)), name).toBe(
      valueOf(SCRIPT, new RegExp(`^${name} = ([0-9.]+)$`, 'm')),
    );
  }
});

it('the shader decodes the relief with the encoder’s range and zero', () => {
  expect(valueOf(FRAGMENT, /const IRIS_RELIEF_RANGE_MM: f32 = ([0-9.]+);/)).toBe(
    valueOf(SCRIPT, /^ALPHA_RANGE_MM = ([0-9.]+)$/m),
  );
  expect(valueOf(FRAGMENT, /const IRIS_RELIEF_ZERO: f32 = ([0-9.]+);/)).toBe(
    valueOf(SCRIPT, /^ALPHA_ZERO = ([0-9]+)$/m),
  );
});
