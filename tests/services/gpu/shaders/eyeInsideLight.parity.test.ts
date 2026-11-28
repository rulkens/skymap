/**
 * The renderer draws the OCT patch once the camera is inside the globe (`retinaLayersDrawn`), by
 * the bounds the shader's inside light starts at (light.wesl `insideShare`). A drift would switch
 * the patch on where the retina is still lit from outside, or late, inside, with no error.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { EYE_MODEL_CENTRE_DEPTH_MM } from '../../../../src/layers/eye/globe/data/eye.constants';
import {
  EYE_INSIDE_CORNEA_BACK_Z_MM,
  EYE_INSIDE_GLOBE_RADIUS_MM,
} from '../../../../src/layers/eye/globe/data/retinaOct/eyeInsideLight.constants';

const LIGHT = readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eye/light.wesl'), 'utf8');
const shader = (name: string): number[] =>
  (new RegExp(`const ${name}(?:: f32)? = (.+);`).exec(LIGHT)?.[1] ?? '')
    .replace(/vec\d<f32>/, '')
    .match(/-?\d+(?:\.\d+)?/g)
    ?.map(Number) ?? [];

it('the patch switches on where the inside light starts', () => {
  expect(shader('CORNEA_BACK_Z_MM')).toEqual([EYE_INSIDE_CORNEA_BACK_Z_MM]);
  expect(shader('GLOBE_RADIUS_MM')).toEqual([EYE_INSIDE_GLOBE_RADIUS_MM]);
  expect(shader('EYE_CENTRE_MM')).toEqual([0, 0, -EYE_MODEL_CENTRE_DEPTH_MM]);
});
