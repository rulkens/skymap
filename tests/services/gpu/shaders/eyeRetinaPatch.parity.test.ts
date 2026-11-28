/**
 * The OCT patch's disc and retinaPatch.wesl agree: the mesh is built at the TS radius and eases its
 * ILM over the TS ring, the shader decides the section and the rim's colour grade by its own copy,
 * so a change on one side only would cut the section short of the mesh or grade the wrong ring.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  EYE_RETINA_PATCH_BLEND_MM,
  EYE_RETINA_PATCH_RADIUS_MM,
} from '../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaPatchDisc.constants';

const source = readFileSync(
  new URL('../../../../src/services/gpu/shaders/eye/retinaPatch.wesl', import.meta.url),
  'utf8',
);
const constant = (name: string) =>
  Number(new RegExp(`const ${name}: f32 = ([0-9.]+);`).exec(source)?.[1]);

it('retinaPatch.wesl mirrors the patch disc', () => {
  expect(constant('PATCH_RADIUS_MM')).toBe(EYE_RETINA_PATCH_RADIUS_MM);
  expect(constant('PATCH_BLEND_MM')).toBe(EYE_RETINA_PATCH_BLEND_MM);
});
