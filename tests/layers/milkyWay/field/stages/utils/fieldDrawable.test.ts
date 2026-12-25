import { fake } from '../../../../../helpers/fake';
/**
 * The tool app plans the field whenever `fieldDrawable` holds, and `planField` throws without a
 * committed model. The ISM textures and noise bake start beside the model's build, so the GPU
 * half can be ready while the model is still in flight: drawable must wait for the commit.
 */
import { expect, it, vi } from 'vitest';
import { fieldDrawable } from '../../../../../../src/layers/milkyWay/field/stages/utils/fieldDrawable';
import type { FieldModelAsset } from '../../../../../../src/layers/milkyWay/field/@types/FieldModelAsset';
import type { FieldRig } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldRig';
import type { FieldState } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldState';

vi.mock('../../../../../../src/layers/milkyWay/field/volumes/utils/fieldVolumesBaked', () => ({
  fieldVolumesBaked: () => true,
}));
vi.mock('../../../../../../src/layers/milkyWay/field/ismMap/resident/utils/ismMapResident', () => ({
  ismMapResident: () => true,
}));

const MODEL = fake<FieldModelAsset>({});
const rig = fake<FieldRig>({ volumes: {}, ism: {} });
const state = (committed: FieldModelAsset | null, mapLanded: boolean) =>
  fake<FieldState>(({
    committed,
    ismMap: { committed: () => (mapLanded ? { req: {} } : null) },
  }));

it('the field is not drawable before its model commits, even with the GPU half ready', () => {
  expect(fieldDrawable(rig, state(null, true))).toBe(false);
  expect(fieldDrawable(rig, state(MODEL, true))).toBe(true);
});

it('the field draws nothing until the first ISM map has landed', () => {
  expect(fieldDrawable(rig, state(MODEL, false))).toBe(false);
  expect(fieldDrawable(rig, state(MODEL, true))).toBe(true);
});
