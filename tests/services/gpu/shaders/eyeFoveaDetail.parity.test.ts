/**
 * The fovea's capillary map is read with numbers the bake, the shader and the Blender reference each
 * hold by hand: its span, its two byte ranges and the capillaries' radii (the bake's mean chord is
 * drawn with the shader's radii, so the net keeps the map's tone only while they agree), and the
 * Blender material's fades. A drift misplaces, rescales or re-tones the net without any error.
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

it('the shader reads the map with the bake numbers', () => {
  expect(shader('FOVEA_DETAIL_SPAN_MM')).toEqual(bake('SPAN_MM'));
  expect(shader('FOVEA_DIST_RANGE_UM')).toEqual(bake('DIST_RANGE_UM'));
  expect(shader('FOVEA_MEAN_CHORD_RANGE_UM')).toEqual(bake('MEAN_CHORD_RANGE_UM'));
  expect(shader('CAPILLARY_RADIUS_UM')).toEqual(bake('CAPILLARY_RADIUS_UM'));
});

it('the Blender material repeats the shader numbers', () => {
  const line = /span_mm, range_um, mean_range_um, radius_um, edge_mm, near_mm = (.+)$/m.exec(
    REFERENCE,
  );
  expect(numbers(line?.[1])).toEqual([
    ...shader('FOVEA_DETAIL_SPAN_MM'),
    ...shader('FOVEA_DIST_RANGE_UM'),
    ...shader('FOVEA_MEAN_CHORD_RANGE_UM'),
    ...shader('CAPILLARY_RADIUS_UM'),
    ...shader('FOVEA_EDGE_MM'),
    ...shader('CAPILLARY_NEAR_MM'),
  ]);
});
