/**
 * The eye's distance fades are FadeBands named once in TS and copied into the shaders as
 * `vec2(fullAt, goneAt)` for lib/math.wesl `fadeBand`, since a shared module cannot take a
 * pipeline override. A drift moves a fade, or switches the OCT patch on (`retinaLayersDrawn`, the
 * inside bands) where the shader's inside light is still off, with no error.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import type { FadeBand } from '../../../../src/@types/math/FadeBand';
import { EYE_MODEL_CENTRE_DEPTH_MM } from '../../../../src/layers/eye/globe/data/eye.constants';
import { EYE_NEAR_FADE_BAND_MM } from '../../../../src/layers/eye/globe/data/eyeNearFadeBandMm.constant';
import { EYE_CAPILLARY_NEAR_FADE_BAND_MM } from '../../../../src/layers/eye/globe/data/retinaOct/eyeCapillaryNearFadeBandMm.constant';
import { EYE_INSIDE_GLOBE_FADE_BAND_MM } from '../../../../src/layers/eye/globe/data/retinaOct/eyeInsideGlobeFadeBandMm.constant';
import { EYE_INSIDE_Z_FADE_BAND_MM } from '../../../../src/layers/eye/globe/data/retinaOct/eyeInsideZFadeBandMm.constant';

const shader = (file: string, name: string): number[] =>
  (
    new RegExp(`const ${name}(?:: f32)? = (.+);`).exec(
      readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eye', file), 'utf8'),
    )?.[1] ?? ''
  )
    .replace(/vec\d<f32>/, '')
    .match(/-?\d+(?:\.\d+)?/g)
    ?.map(Number) ?? [];

const BANDS: readonly (readonly [string, string, FadeBand])[] = [
  ['clip.wesl', 'NEAR_FADE_BAND_MM', EYE_NEAR_FADE_BAND_MM],
  ['retina.wesl', 'CAPILLARY_NEAR_MM', EYE_CAPILLARY_NEAR_FADE_BAND_MM],
  ['light.wesl', 'INSIDE_Z_FADE_BAND_MM', EYE_INSIDE_Z_FADE_BAND_MM],
  ['light.wesl', 'INSIDE_GLOBE_FADE_BAND_MM', EYE_INSIDE_GLOBE_FADE_BAND_MM],
];

it.each(BANDS)('%s %s is its TS band', (file, name, band) => {
  expect(shader(file, name)).toEqual([band.fullAt, band.goneAt]);
});

it('the inside bands end where the eye does: the pupil plane, the globe round its centre', () => {
  expect(shader('optics.wesl', 'IRIS_MEAN_Z')).toEqual([EYE_INSIDE_Z_FADE_BAND_MM.fullAt]);
  expect(shader('light.wesl', 'GLOBE_RADIUS_MM')).toEqual([EYE_INSIDE_GLOBE_FADE_BAND_MM.goneAt]);
  expect(shader('light.wesl', 'EYE_CENTRE_MM')).toEqual([0, 0, -EYE_MODEL_CENTRE_DEPTH_MM]);
});
