/**
 * The fluid rebuild spreads its steps over frames: every step runs once, the map is packed once on
 * the last chunk, at most one chunk is in flight, and a key change or the off edge ends a run.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FieldFluidRun } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldFluidRun';
import type { FieldStageContext } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldStageContext';
import type { FieldState } from '../../../../../../src/layers/milkyWay/field/stages/@types/FieldState';
import { advanceIsmMapFluid } from '../../../../../../src/layers/milkyWay/field/stages/utils/advanceIsmMapFluid';

const calls = vi.hoisted(() => ({
  chunks: [] as { from: number; to: number }[],
  packs: 0,
  outputs: 0,
  setups: 0,
}));
vi.mock(
  '../../../../../../src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapFluid',
  () => ({
    dispatchIsmMapFluid: (_p: unknown, _i: unknown, c: { from: number; to: number }) =>
      calls.chunks.push(c),
  }),
);
vi.mock(
  '../../../../../../src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapFluidPack',
  () => ({
    dispatchIsmMapFluidPack: () => void calls.packs++,
  }),
);
vi.mock(
  '../../../../../../src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapOutput',
  () => ({
    dispatchIsmMapOutput: () => void calls.outputs++,
  }),
);
vi.mock('../../../../../../src/layers/milkyWay/field/ismMap/utils/uploadIsmMapFluidSetup', () => ({
  uploadIsmMapFluidSetup: () => void calls.setups++,
}));

vi.mock('../../../../../../src/services/gpu/resources/clearBuffer', () => ({
  clearBuffer: () => {},
}));
vi.mock('../../../../../../src/layers/milkyWay/field/volumes/utils/releaseFieldVolumes', () => ({
  releaseFieldVolumes: () => {},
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

const STEPS = 10;
let resolveWork: (() => void)[] = [];
let now = 0;
let renders = 0;
const run = (): FieldFluidRun => ({
  key: null,
  next: 0,
  msPerStep: null,
  inFlight: false,
  requestRender: () => void renders++,
});
const makeCtx = (fluid: FieldFluidRun): FieldStageContext =>
  ({
    device: {
      createCommandEncoder: () => ({
        beginComputePass: () => ({ end: () => {} }),
        finish: () => ({}),
      }),
      queue: {
        submit: () => {},
        onSubmittedWorkDone: () => new Promise<void>((r) => resolveWork.push(r)),
      },
    },
    ism: {},
    model: { fluidEvents: [], armForcing: {} },
    input: { fieldTuning: { ismMapFluid: { steps: STEPS } } },
    fluid,
  }) as unknown as FieldStageContext;
const grid = { rMin: 0, rMax: 1 } as never;
/** The GPU takes `ms` for the chunk just submitted. */
const resolve = async (ms: number): Promise<void> => {
  now += ms;
  resolveWork.shift()!();
  await Promise.resolve();
  await Promise.resolve();
};

beforeEach(() => {
  Object.assign(calls, { chunks: [], packs: 0, outputs: 0, setups: 0 });
  resolveWork = [];
  renders = 0;
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});

describe('advanceIsmMapFluid', () => {
  it('dispatches every step once, packs once on the last chunk and sets up once', async () => {
    const f = run();
    const ctx = makeCtx(f);
    let result = advanceIsmMapFluid(ctx, ['k'], grid);
    while (result === 'pending') {
      await resolve(1); // 1 ms a step: 6-step chunks after the first two
      result = advanceIsmMapFluid(ctx, ['k'], grid);
    }
    const steps = calls.chunks.flatMap(({ from, to }) =>
      Array.from({ length: to - from }, (_, i) => from + i),
    );
    expect(steps).toEqual(Array.from({ length: STEPS }, (_, i) => i));
    expect(calls.chunks.length).toBeLessThan(STEPS);
    expect(calls).toMatchObject({ packs: 1, outputs: 1, setups: 1 });
    expect(f.key).toBeNull();
    expect(renders).toBeGreaterThan(0);
  });

  it('submits nothing while a chunk is in flight', () => {
    const ctx = makeCtx(run());
    expect(advanceIsmMapFluid(ctx, ['k'], grid)).toBe('pending');
    expect(advanceIsmMapFluid(ctx, ['k'], grid)).toBe('pending');
    expect(calls.chunks).toHaveLength(1);
  });

  it('restarts at step 0 when the key moves mid-run', async () => {
    const ctx = makeCtx(run());
    advanceIsmMapFluid(ctx, ['a'], grid);
    await resolve(1);
    advanceIsmMapFluid(ctx, ['a'], grid);
    await resolve(1);
    advanceIsmMapFluid(ctx, ['b'], grid);
    expect(calls.chunks.at(-1)!.from).toBe(0);
    expect(calls.setups).toBe(2);
  });
});

describe('releaseField', () => {
  it('abandons a run: the next frame starts again from step 0', async () => {
    const { releaseField } =
      await import('../../../../../../src/layers/milkyWay/field/stages/utils/releaseField');
    const f = run();
    const ctx = makeCtx(f);
    advanceIsmMapFluid(ctx, ['k'], grid);
    const state = {
      fluid: f,
      bake: { abort: null },
      grain: { abort: null },
      ledger: { keys: new Map(), tokens: new Map(), pending: new Set() },
      committed: null,
      youngMean: null,
      ismCopy: { release: () => {} },
    } as unknown as FieldState;
    releaseField({ volumes: {}, ism: {}, placement: {}, field: { resources: {} } } as never, state);
    expect(f.key).toBeNull();
    expect(f.next).toBe(0);
    await resolve(1);
    expect(calls.chunks).toHaveLength(1);
    advanceIsmMapFluid(ctx, ['k'], grid);
    expect(calls.chunks.at(-1)!.from).toBe(0);
  });
});
