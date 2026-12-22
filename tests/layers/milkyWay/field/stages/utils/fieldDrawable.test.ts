/**
 * The tool app plans the field whenever `fieldDrawable` holds, and `planField` throws without a
 * committed model. The ISM textures and noise bake start beside the model's build, so the GPU
 * half can be ready while the model is still in flight: drawable must wait for the commit.
 */
import { expect, it, vi } from 'vitest';
import { fieldDrawable } from '../../../../../../src/layers/milkyWay/field/stages/utils/fieldDrawable';
import type { FieldRig } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldRig';
import type { FieldState } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldState';

vi.mock('../../../../../../src/layers/milkyWay/field/volumes/utils/fieldVolumesBaked', () => ({
  fieldVolumesBaked: () => true,
}));
vi.mock('../../../../../../src/layers/milkyWay/field/ismMap/resident/utils/ismMapResident', () => ({
  ismMapResident: () => true,
}));

const rig = { volumes: {}, ism: {} } as unknown as FieldRig;
const ledger = (landed: boolean) => ({
  keys: new Map(landed ? [['ismMap', []]] : []),
  tokens: new Map(),
});

it('the field is not drawable before its model commits, even with the GPU half ready', () => {
  expect(
    fieldDrawable(rig, { committed: null, ledger: ledger(true) } as unknown as FieldState),
  ).toBe(false);
  expect(fieldDrawable(rig, { committed: {}, ledger: ledger(true) } as unknown as FieldState)).toBe(
    true,
  );
});

it('the field draws nothing until the first ISM map has landed', () => {
  expect(
    fieldDrawable(rig, { committed: {}, ledger: ledger(false) } as unknown as FieldState),
  ).toBe(false);
  expect(fieldDrawable(rig, { committed: {}, ledger: ledger(true) } as unknown as FieldState)).toBe(
    true,
  );
});
