/**
 * The remap tables are filled in TS (`irisRemapTables`) and read in `eye/optics.wesl`: both must
 * agree on their entry count, or the traced iris sits at the wrong depth and carries the wrong
 * ring of the map.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { IRIS_PROFILE_BINS } from '../../../../src/layers/eye/globe/data/irisProfile.constants';

const OPTICS = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/eye/optics.wesl'),
  'utf8',
);
const IO = readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eye/io.wesl'), 'utf8');

it('optics.wesl reads as many entries as TS writes', () => {
  expect(Number(/const IRIS_PROFILE_BINS: i32 = (\d+);/.exec(OPTICS)?.[1])).toBe(IRIS_PROFILE_BINS);
});

it('the uniform holds one segment per pair of neighbouring entries', () => {
  const segments = Number(/irisSegments:\s*array<vec4<f32>,\s*(\d+)>/.exec(IO)?.[1]);
  expect(segments).toBe(IRIS_PROFILE_BINS - 1);
});
