/**
 * Risk: the grain is baked once per contrast, never twice for the same one, never after the
 * field went off, and a superseded bake must not land or wake the renderer as if it had.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const jobs = vi.hoisted(
  () =>
    [] as { contrast: number; signal: AbortSignal; done: () => void; fail: (e: unknown) => void }[],
);

vi.mock('../../../../../../src/layers/milkyWay/field/volumes/render/jobs/bakeStarGrain', () => ({
  bakeStarGrain: (_volumes: unknown, contrast: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) =>
      jobs.push({ contrast, signal, done: resolve, fail: reject }),
    ),
}));
vi.mock(
  '../../../../../../src/layers/milkyWay/field/ismMap/resident/utils/releaseIsmMapResources',
  () => ({
    releaseIsmMapResources: () => {},
  }),
);
vi.mock(
  '../../../../../../src/layers/milkyWay/field/placement/resident/utils/releasePlacementResources',
  () => ({
    releasePlacementResources: () => {},
  }),
);
vi.mock('../../../../../../src/layers/milkyWay/field/volumes/utils/releaseFieldVolumes', () => ({
  releaseFieldVolumes: () => {},
}));
vi.mock('../../../../../../src/services/gpu/resources/clearBuffer', () => ({
  clearBuffer: () => {},
}));

import type { FieldRig } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldRig';
import type { FieldState } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldState';
import { releaseField } from '../../../../../../src/layers/milkyWay/field/stages/utils/releaseField';
import { startStarGrainBake } from '../../../../../../src/layers/milkyWay/field/stages/utils/startStarGrainBake';

const rig = { volumes: {}, field: { resources: {} } } as unknown as FieldRig;
const fieldState = (): FieldState =>
  ({
    fluid: { key: null, next: 0, msPerStep: null, inFlight: false, requestRender: () => {} },
    grain: { contrast: null, running: false, abort: null },
    bake: { running: false, failed: false, abort: null },
    ledger: { keys: new Map(), tokens: new Map(), pending: new Set() },
    ismCopy: { release: () => {} },
  }) as unknown as FieldState;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('startStarGrainBake', () => {
  beforeEach(() => {
    jobs.length = 0;
  });

  it('bakes on the first contrast, re-runs when it changes, and ignores the same one', async () => {
    const state = fieldState();
    const requestRender = vi.fn();
    startStarGrainBake(rig, state, 1, requestRender);
    startStarGrainBake(rig, state, 1, requestRender);
    expect(jobs.map((j) => j.contrast)).toEqual([1]);

    jobs[0]!.done();
    await flush();
    expect(state.grain.running).toBe(false);
    expect(requestRender).toHaveBeenCalledTimes(1);

    startStarGrainBake(rig, state, 1, requestRender);
    expect(jobs).toHaveLength(1);
    startStarGrainBake(rig, state, 2, requestRender);
    expect(jobs.map((j) => j.contrast)).toEqual([1, 2]);
  });

  it('aborts a bake a newer contrast supersedes, and its late finish wakes nothing', async () => {
    const state = fieldState();
    const requestRender = vi.fn();
    startStarGrainBake(rig, state, 1, requestRender);
    startStarGrainBake(rig, state, 2, requestRender);
    expect(jobs[0]!.signal.aborted).toBe(true);
    expect(jobs[1]!.signal.aborted).toBe(false);

    jobs[0]!.done();
    await flush();
    expect(state.grain.running).toBe(true);
    expect(requestRender).not.toHaveBeenCalled();
  });

  it('aborts a running bake on the field off edge and bakes again when it comes back', async () => {
    const state = fieldState();
    const requestRender = vi.fn();
    startStarGrainBake(rig, state, 1, requestRender);
    releaseField(rig, state);
    expect(jobs[0]!.signal.aborted).toBe(true);
    expect(state.grain).toEqual({ contrast: null, running: false, abort: null });

    jobs[0]!.done();
    await flush();
    expect(requestRender).not.toHaveBeenCalled();

    startStarGrainBake(rig, state, 1, requestRender);
    expect(jobs).toHaveLength(2);
  });

  it('reports a failed bake once and does not retry the same contrast', async () => {
    const state = fieldState();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    startStarGrainBake(rig, state, 1, () => {});
    jobs[0]!.fail(new Error('compile'));
    await flush();
    startStarGrainBake(rig, state, 1, () => {});
    expect(jobs).toHaveLength(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
