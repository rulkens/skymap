/**
 * The fovea's vessel map is read with numbers the bake, the shader and the Blender reference each
 * hold by hand: its span, its four channels' ranges and both sheets' depths (the bake softens
 * the deep sheet by that depth; the shader and Blender carry the view down it), and the Blender
 * material's fades and parallax. A drift misplaces, rescales or re-tones the net without any error.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');
const BAKE = read('packages/eye-bench/scripts/buildFoveaDetail.py');
const RETINA = read('src/services/gpu/shaders/eye/retina.wesl');
const REFERENCE = read('packages/eye-bench/scripts/blender/eye_reference.py');

const numbers = (text: string | undefined): number[] =>
  (text ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
const bake = (name: string): number[] =>
  numbers(new RegExp(`^${name} = (.+)$`, 'm').exec(BAKE)?.[1]);
const shader = (name: string): number[] =>
  numbers(
    new RegExp(`const ${name}(?:: f32)? = (.+);`).exec(RETINA)?.[1]?.replace('vec2<f32>', ''),
  );
const reference = (names: string): number[] =>
  numbers(new RegExp(`^ +${names} = (.+)$`, 'm').exec(REFERENCE)?.[1]);

it('the shader reads the map with the bake numbers', () => {
  expect(shader('FOVEA_DETAIL_SPAN_MM')).toEqual(bake('SPAN_MM'));
  expect(shader('FOVEA_WALL_RANGE_UM')).toEqual(bake('WALL_RANGE_UM'));
  expect(shader('FOVEA_RADIUS_RANGE_UM')).toEqual(bake('RADIUS_RANGE_UM'));
  expect(shader('FOVEA_DEEP_CHORD_RANGE_UM')).toEqual(bake('DEEP_CHORD_RANGE_UM'));
  expect(shader('FOVEA_MEAN_CHORD_RANGE_UM')).toEqual(bake('MEAN_CHORD_RANGE_UM'));
  for (const name of [
    'SUPERFICIAL_DEPTH_UM',
    'DEEP_DEPTH_UM',
    'PLEXUS_DEPTH_RAMP_MM',
    'SCATTER_PER_UM',
  ]) {
    expect(shader(name), name).toEqual(bake(name));
  }
});

it('the Blender material repeats the shader numbers', () => {
  expect(
    reference('span_mm, wall_um, radius_range_um, deep_range_um, mean_range_um, edge_mm, near_mm'),
  ).toEqual(
    [
      'FOVEA_DETAIL_SPAN_MM',
      'FOVEA_WALL_RANGE_UM',
      'FOVEA_RADIUS_RANGE_UM',
      'FOVEA_DEEP_CHORD_RANGE_UM',
      'FOVEA_MEAN_CHORD_RANGE_UM',
      'FOVEA_EDGE_MM',
      'CAPILLARY_NEAR_MM',
    ].flatMap(shader),
  );
  expect(
    reference('superficial_um, deep_um, depth_ramp_mm, scatter_per_um, refraction, min_slant_cos'),
  ).toEqual(
    [
      'SUPERFICIAL_DEPTH_UM',
      'DEEP_DEPTH_UM',
      'PLEXUS_DEPTH_RAMP_MM',
      'SCATTER_PER_UM',
      'VITREOUS_OVER_RETINA',
      'MIN_SLANT_COS',
    ].flatMap(shader),
  );
});
