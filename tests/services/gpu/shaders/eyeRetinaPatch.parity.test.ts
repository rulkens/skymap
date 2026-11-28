/**
 * The OCT patch's disc and retinaPatch.wesl agree: the mesh is built at the TS radius, the shader
 * decides the section by its own copy, so a change on one side only would cut the section short of
 * the mesh or let it stand in for the cut face past it.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EYE_RETINA_PATCH_RADIUS_MM } from '../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaPatchDisc.constants';

const source = readFileSync(
  new URL('../../../../src/services/gpu/shaders/eye/retinaPatch.wesl', import.meta.url),
  'utf8',
);
const constant = (name: string) =>
  Number(new RegExp(`const ${name}: f32 = ([0-9.]+);`).exec(source)?.[1]);

it('retinaPatch.wesl mirrors the patch disc', () => {
  expect(constant('PATCH_RADIUS_MM')).toBe(EYE_RETINA_PATCH_RADIUS_MM);
});
