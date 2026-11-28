/**
 * The sclera map's generator (`growScleraVessels.py`) and the shaders share two sets of numbers
 * by hand: the alpha's decoding into relief and blood (in `eye/sclera.wesl`) and the sclera's
 * measured scattering (`eye/light.wesl`). A drift in either still renders plausibly — a sunk or
 * raised surface, superficial vessels redder in the browser than at the limbus where the bake
 * holds them, vessels blurred by one diffusion length and the terminator by another — so nothing
 * else would catch it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const SCRIPT = read('packages/eye-bench/scripts/growScleraVessels.py');
const SCLERA = read('src/services/gpu/shaders/eye/sclera.wesl');
const LIGHT = read('src/services/gpu/shaders/eye/light.wesl');

const numbersOf = (source: string, pattern: RegExp): number[] => {
  const captured = pattern.exec(source)?.[1];
  if (captured === undefined) throw new Error(`no match for ${pattern}`);
  return captured.split(',').map(Number);
};

it('the shader decodes the superficial vessels’ relief and blood as the encoder wrote them', () => {
  expect(numbersOf(SCLERA, /const SCLERA_RELIEF_RANGE_MM: f32 = ([0-9.]+);/)).toEqual(
    numbersOf(SCRIPT, /^HEIGHT_RANGE_MM = ([0-9.]+)$/m),
  );
  expect(numbersOf(SCLERA, /const SCLERA_RELIEF_PER_BLOOD: f32 = ([0-9.]+);/)).toEqual(
    numbersOf(SCRIPT, /^RELIEF_PER_BLOOD = ([0-9.]+)$/m),
  );
  expect(numbersOf(SCLERA, /const SCLERA_VESSEL_ABSORPTION = vec3<f32>\(([0-9., ]+)\);/)).toEqual(
    numbersOf(SCRIPT, /^BLOOD_ARTERIAL = np\.array\(\[([0-9., ]+)\], np\.float32\)$/m),
  );
});

it('the deep layer starts sliding where the bake stops holding superficial vessels in rgb', () => {
  const reliefFade =
    /^RELIEF_FADE_ALPHA = \(math\.radians\([0-9.]+\), math\.radians\(([0-9.]+)\)\)$/m;
  expect(
    numbersOf(
      SCLERA,
      /const PARALLAX_FADE_RAD = vec2<f32>\(radians\(([0-9.]+)\), radians\([0-9.]+\)\);/,
    ),
  ).toEqual(numbersOf(SCRIPT, reliefFade));
});

it('the terminator and the baked vessels diffuse with the same sclera coefficients', () => {
  for (const name of ['SCLERA_REDUCED_SCATTERING', 'SCLERA_ABSORPTION']) {
    expect(numbersOf(LIGHT, new RegExp(`const ${name} = vec3<f32>\\(([0-9., ]+)\\);`))).toEqual(
      numbersOf(SCRIPT, new RegExp(`^${name} = \\(([0-9., ]+)\\)$`, 'm')),
    );
  }
  expect(numbersOf(LIGHT, /const GLOBE_RADIUS_MM: f32 = ([0-9.]+);/)).toEqual(
    numbersOf(SCRIPT, /^GLOBE_RADIUS_MM = ([0-9.]+)$/m),
  );
});
