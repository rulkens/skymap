/**
 * Risk: a row skipped because its renderer is still compiling must run once when the renderer
 * is ready, and never twice. The gate is that no row runs (so none records a key) until the ISM
 * and placement renderers are ready.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ compiled: false, runs: 0 }));

vi.mock('../../../../../../src/services/gpu/ready', () => ({
  ready: (_device: unknown, renderer: { readonly label: string }) =>
    state.compiled ? { ...renderer, pipelines: {} } : null,
}));
vi.mock(
  '../../../../../../src/layers/milkyWay/field/ismMap/resident/utils/ensureIsmMapResources',
  () => ({
    ensureIsmMapResources: () => {},
  }),
);
vi.mock('../../../../../../src/layers/milkyWay/field/stages/utils/startFieldVolumeBake', () => ({
  startFieldVolumeBake: () => {},
}));
vi.mock('../../../../../../src/layers/milkyWay/field/data/galaxyFieldStages.constants', () => ({
  GALAXY_FIELD_STAGES: [
    { name: 'ismMap', phase: 'sync', after: [], key: () => [1], run: () => void state.runs++ },
  ],
}));

import type { FieldRig } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldRig';
import type { FieldState } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldState';
import type { FieldHostTuning } from '../../../../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';
import type { FieldModelAsset } from '../../../../../../src/layers/milkyWay/field/@types/FieldModelAsset';
import { syncField } from '../../../../../../src/layers/milkyWay/field/stages/utils/syncField';

const device = {
  createCommandEncoder: () => ({ finish: () => ({}) }),
  queue: { submit: () => {} },
};
const rig = {
  field: { device, label: 'field' },
  ism: { label: 'ism' },
  placement: { label: 'placement' },
  volumes: {},
} as unknown as FieldRig;
const fieldState = (): FieldState =>
  ({
    committed: null,
    ledger: { keys: new Map(), tokens: new Map() },
    active: false,
    bake: { running: false, failed: false, abort: null },
    ismCopy: { current: () => null, release: () => {}, load: () => Promise.resolve() },
    youngMean: null,
  }) as unknown as FieldState;
const tuning = {} as FieldHostTuning;
const COMMITTED = { input: { geometry: null }, model: {}, seq: 1 } as unknown as FieldModelAsset;

describe('syncField', () => {
  it('allocates and runs nothing until the model has committed', () => {
    const s = fieldState();
    state.compiled = true;
    expect(syncField(rig, s, tuning, null, () => {}).pending).toBe(false);
    expect(s.active).toBe(false);
    expect(state.runs).toBe(0);
  });

  beforeEach(() => {
    state.compiled = false;
    state.runs = 0;
  });

  it('runs a row exactly once when its renderers become ready, not before and not twice', () => {
    const s = fieldState();
    expect(syncField(rig, s, tuning, COMMITTED, () => {}).pending).toBe(true);
    syncField(rig, s, tuning, COMMITTED, () => {});
    expect(state.runs).toBe(0);

    state.compiled = true;
    syncField(rig, s, tuning, COMMITTED, () => {});
    syncField(rig, s, tuning, COMMITTED, () => {});
    expect(state.runs).toBe(1);
  });
});
