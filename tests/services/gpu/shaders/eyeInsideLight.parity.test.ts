/**
 * The renderer draws the OCT patch once the camera is inside the globe (`retinaLayersDrawn`), by
 * the bounds the shader's inside light starts at (light.wesl `insideShare`). A drift would switch
 * the patch on where the retina is still lit from outside, or late, inside, with no error. The lamp
 * aims at the retina ellipsoid the TS and the map bake (retinaMapGeometry.py) each hold by hand.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { EYE_MODEL_CENTRE_DEPTH_MM } from '../../../../src/layers/eye/globe/data/eye.constants';
import {
  EYE_INSIDE_CORNEA_BACK_Z_MM,
  EYE_INSIDE_GLOBE_RADIUS_MM,
} from '../../../../src/layers/eye/globe/data/retinaOct/eyeInsideLight.constants';
import {
  RETINA_POLE_Z_MM,
  RETINA_SEMI_AXIS_EQ_MM,
  RETINA_SEMI_AXIS_Z_MM,
} from '../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants';

const LIGHT = readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eye/light.wesl'), 'utf8');
const shader = (name: string): number[] =>
  (new RegExp(`const ${name}(?:: f32)? = (.+);`).exec(LIGHT)?.[1] ?? '')
    .replace(/vec\d<f32>/, '')
    .match(/-?\d+(?:\.\d+)?/g)
    ?.map(Number) ?? [];

it('the inside lamp aims at the back pole of the retina the maps are laid on', () => {
  expect(shader('FUNDUS_POLE_Z_MM')).toEqual([RETINA_POLE_Z_MM]);
  const [curvatureMm] = shader('FUNDUS_CURVATURE_MM');
  expect(curvatureMm).toBeCloseTo(RETINA_SEMI_AXIS_EQ_MM ** 2 / RETINA_SEMI_AXIS_Z_MM, 1);
  const geometry = readFileSync(
    join(process.cwd(), 'packages/eye-bench/scripts/retinaMapGeometry.py'),
    'utf8',
  );
  const [, a, b] = /^RETINA_SEMI_AXIS_EQ = \(([\d.]+) \+ ([\d.]+)\) \/ 2$/m.exec(geometry) ?? [];
  expect((Number(a) + Number(b)) / 2).toBe(RETINA_SEMI_AXIS_EQ_MM);
  expect(Number(/^RETINA_SEMI_AXIS_Z = ([\d.]+)$/m.exec(geometry)?.[1])).toBe(
    RETINA_SEMI_AXIS_Z_MM,
  );
  expect(Number(/^RETINA_CENTRE_Z = (-[\d.]+) \+ RETINA_SEMI_AXIS_Z$/m.exec(geometry)?.[1])).toBe(
    RETINA_POLE_Z_MM,
  );
});

it('the patch switches on where the inside light starts', () => {
  expect(shader('CORNEA_BACK_Z_MM')).toEqual([EYE_INSIDE_CORNEA_BACK_Z_MM]);
  expect(shader('GLOBE_RADIUS_MM')).toEqual([EYE_INSIDE_GLOBE_RADIUS_MM]);
  expect(shader('EYE_CENTRE_MM')).toEqual([0, 0, -EYE_MODEL_CENTRE_DEPTH_MM]);
});
