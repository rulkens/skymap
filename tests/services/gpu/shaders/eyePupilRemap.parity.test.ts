/**
 * The pupil remap is built in TS (`pupilRemap`, from the rest pupil and the collarette, a radius
 * in deriveIrisRelief.py's photo span) and `irisTextureUv` (WESL) reads the map from the same
 * rest pupil out to the root. A drift in any of them shifts the iris pattern or the dilation's
 * hold radially, which still looks plausible.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { IRIS_COLLARETTE_OUTER_MM } from '../../../../src/layers/eye/globe/data/irisCollaretteOuterMm.constant';
import { IRIS_PHOTO_SPAN_MM } from '../../../../src/layers/eye/globe/data/irisPhotoSpanMm.constant';
import { PUPIL_RADIUS_REST_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const OPTICS = read('src/services/gpu/shaders/eye/optics.wesl');
const SCRIPT = read('packages/eye-bench/scripts/deriveIrisRelief.py');

const valueOf = (source: string, pattern: RegExp, group = 1): number => {
  const match = pattern.exec(source);
  if (match === null) throw new Error(`no match for ${pattern}`);
  return Number(match[group]);
};

it('optics.wesl remaps about the rest pupil TS packs the uniform for', () => {
  expect(valueOf(OPTICS, /const PUPIL_RADIUS_REST_MM: f32 = ([0-9.]+);/)).toBe(
    PUPIL_RADIUS_REST_MM,
  );
});

it('the photo span and the collarette band are the relief script’s', () => {
  const span = /^INNER_MM, OUTER_MM = ([0-9.]+), ([0-9.]+)$/m;
  expect(valueOf(SCRIPT, span, 1)).toBe(IRIS_PHOTO_SPAN_MM.inner);
  expect(valueOf(SCRIPT, span, 2)).toBe(IRIS_PHOTO_SPAN_MM.outer);
  expect(valueOf(SCRIPT, /^COLLARETTE_SEARCH_MM = \([0-9.]+, ([0-9.]+)\)$/m)).toBe(
    IRIS_COLLARETTE_OUTER_MM,
  );
});
