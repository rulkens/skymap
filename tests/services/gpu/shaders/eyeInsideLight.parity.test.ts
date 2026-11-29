/**
 * The inside lamp aims at the retina ellipsoid the TS and the map bake (retinaMapGeometry.py) each
 * hold by hand; a drift lights the fundus off-centre with no error. Where the lamp comes on is
 * eyeFadeBands.parity.test.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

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
