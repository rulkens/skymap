/**
 * The Blender reference (packages/eye-bench/scripts/blender/) repeats the browser's numbers by
 * hand: the pupil remap its geometry nodes solve, the optics and map encodings its materials use,
 * the bench camera a link sets. A drift in any of them still renders a plausible eye, only no
 * longer the browser's, which is the one thing the reference is for.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import {
  BENCH_DIST_MAX_MM,
  BENCH_DIST_MIN_MM,
  BENCH_FOV_Y_DEG,
  BENCH_PAN_LIMIT_MM,
  BENCH_PITCH_LIMIT_DEG,
  EYE_CENTRE_MM,
} from '../../../../packages/eye-bench/src/data/eyeBench.constants';
import { IRIS_COLLARETTE_OUTER_MM } from '../../../../src/layers/eye/globe/data/irisCollaretteOuterMm.constant';
import { IRIS_PHOTO_SPAN_MM } from '../../../../src/layers/eye/globe/data/irisPhotoSpanMm.constant';
import { IRIS_MARGIN_FIT_MM } from '../../../../src/layers/eye/globe/data/pupilFit.constants';
import { PUPIL_RADIUS_MAX_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusMaxMm.constant';
import { PUPIL_RADIUS_MIN_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusMinMm.constant';
import { PUPIL_RADIUS_REST_MM } from '../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const REFERENCE = read('packages/eye-bench/scripts/blender/eye_reference.py');
const LINK = read('packages/eye-bench/scripts/blender/apply_bench_link.py');
const SHADERS = 'src/services/gpu/shaders/eye/';
const OPTICS = read(`${SHADERS}optics.wesl`);
const CORNEA = read(`${SHADERS}corneaFragment.wesl`);
const IRIS = read(`${SHADERS}iris.wesl`);
const SCLERA = read(`${SHADERS}sclera.wesl`);
const LIGHT = read(`${SHADERS}light.wesl`);

/** The numbers of a Python `NAME = value` line (a number or a tuple of them). */
const python = (source: string, name: string): number[] => {
  const captured = new RegExp(`^${name} = \\(?([-0-9., ]+?)\\)?(?:  #.*)?$`, 'm').exec(source)?.[1];
  if (captured === undefined) throw new Error(`no Python constant ${name}`);
  return captured.split(',').map(Number);
};

/** The numbers of a WESL `const NAME: f32 = x;` or `const NAME = vec3<f32>(x, y, z);`. */
const wesl = (source: string, name: string): number[] => {
  const captured = new RegExp(`const ${name}(?:: f32)? = (?:vec3<f32>\\()?([-0-9., ]+)\\)?;`).exec(
    source,
  )?.[1];
  if (captured === undefined) throw new Error(`no WESL constant ${name}`);
  return captured.split(',').map(Number);
};

it('the dilation node group solves the pupil remap the TS layer builds', () => {
  expect(python(REFERENCE, 'PUPIL_RADIUS_REST_MM')).toEqual([PUPIL_RADIUS_REST_MM]);
  expect(python(REFERENCE, 'PUPIL_RADIUS_MIN_MM')).toEqual([PUPIL_RADIUS_MIN_MM]);
  expect(python(REFERENCE, 'PUPIL_RADIUS_MAX_MM')).toEqual([PUPIL_RADIUS_MAX_MM]);
  expect(python(REFERENCE, 'IRIS_COLLARETTE_OUTER_MM')).toEqual([IRIS_COLLARETTE_OUTER_MM]);
  expect(python(REFERENCE, 'IRIS_PHOTO_SPAN_MM')).toEqual([
    IRIS_PHOTO_SPAN_MM.inner,
    IRIS_PHOTO_SPAN_MM.outer,
  ]);
  expect(python(REFERENCE, 'IRIS_MARGIN_FIT_MM')).toEqual([IRIS_MARGIN_FIT_MM]);
  for (const name of ['ROLL_JOIN_COS', 'ROLL_BLEND_TUBES']) {
    expect(python(REFERENCE, name)).toEqual(wesl(OPTICS, name));
  }
});

it('the materials use the shaders’ indices, map encodings and sclera scattering', () => {
  for (const name of ['CORNEA_INDEX', 'AQUEOUS_INDEX', 'TEAR_INDEX', 'LENS_INDEX']) {
    expect(python(REFERENCE, name)).toEqual(wesl(OPTICS, name));
  }
  for (const name of ['IRIS_RELIEF_RANGE_MM', 'IRIS_RELIEF_ZERO']) {
    expect(python(REFERENCE, name)).toEqual(wesl(IRIS, name));
  }
  for (const name of ['LIMBUS_INNER_MM', 'LIMBUS_OUTER_MM']) {
    expect(python(REFERENCE, name)).toEqual(wesl(CORNEA, name));
  }
  expect(python(REFERENCE, 'SCLERA_RELIEF_RANGE_MM')).toEqual(
    wesl(SCLERA, 'SCLERA_RELIEF_RANGE_MM'),
  );
  for (const name of ['EYE_CENTRE_MM', 'SCLERA_REDUCED_SCATTERING', 'SCLERA_ABSORPTION']) {
    expect(python(REFERENCE, name)).toEqual(wesl(LIGHT, name));
  }
});

it('a bench link frames the Blender camera as the bench frames its own', () => {
  expect(python(REFERENCE, 'EYE_CENTRE_MM')).toEqual([...EYE_CENTRE_MM]);
  expect(python(LINK, 'BENCH_FOV_Y_DEG')).toEqual([BENCH_FOV_Y_DEG]);
  expect(python(LINK, 'BENCH_DIST_MIN_MM')).toEqual([BENCH_DIST_MIN_MM]);
  expect(python(LINK, 'BENCH_DIST_MAX_MM')).toEqual([BENCH_DIST_MAX_MM]);
  expect(python(LINK, 'BENCH_PITCH_LIMIT_DEG')).toEqual([BENCH_PITCH_LIMIT_DEG]);
  expect(python(LINK, 'BENCH_PAN_LIMIT_MM')).toEqual([BENCH_PAN_LIMIT_MM]);
});
