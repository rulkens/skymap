/**
 * Risk: a row skipped because its renderer is still compiling must run once when the renderer
 * is ready, and never twice. The gate is that no row runs (so none records a key) until the volumes,
 * ISM and placement renderers are ready.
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
vi.mock('../../../../../../src/layers/milkyWay/field/stages/utils/startStarGrainBake', () => ({
  startStarGrainBake: () => {},
}));
vi.mock('../../../../../../src/layers/milkyWay/field/stages/utils/fieldMixtureInputOf', () => ({
  fieldMixtureInputOf: () => ({ geometry: null, fieldTuning: { hii: { shells: {} } } }),
}));
vi.mock('../../../../../../src/layers/milkyWay/field/data/galaxyFieldStages.constants', () => ({
  GALAXY_FIELD_STAGES: [
    { name: 'ismMap', phase: 'sync', after: [], key: () => [1], run: () => void state.runs++ },
  ],
}));

import type { FieldRig } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldRig';
import type { FieldState } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldState';
import type { FieldHostTuning } from '../../../../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';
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
    model: {},
    ledger: { keys: new Map(), tokens: new Map() },
    active: false,
    bake: { running: false, failed: false, abort: null },
    grain: { contrast: null, running: false, abort: null },
    ismCopy: { current: () => null, release: () => {}, load: () => Promise.resolve() },
    input: null,
    youngMean: null,
  }) as unknown as FieldState;
const tuning = {} as FieldHostTuning;

describe('syncField', () => {
  beforeEach(() => {
    state.compiled = false;
    state.runs = 0;
  });

  it('runs a row exactly once when its renderers become ready, not before and not twice', () => {
    const s = fieldState();
    expect(syncField(rig, s, tuning, () => {}).pending).toBe(true);
    syncField(rig, s, tuning, () => {});
    expect(state.runs).toBe(0);

    state.compiled = true;
    syncField(rig, s, tuning, () => {});
    syncField(rig, s, tuning, () => {});
    expect(state.runs).toBe(1);
  });
});
