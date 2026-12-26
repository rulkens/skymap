/**
 * The fluid rebuild is one async job behind an asset slot: every step dispatches once, pack and
 * output run once on the last chunk, chunks never overlap, and a superseded or aborted run lands
 * nothing while the slot keeps the previous map.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAssetSlot } from '../../../../../../../packages/shared/src/services/loading/AssetSlot';
import type { IsmMapFluidRequest } from '../../../../../../../src/layers/milkyWay/field/ismMap/render/@types/IsmMapFluidRequest';
import { runIsmMapFluid } from '../../../../../../../src/layers/milkyWay/field/ismMap/render/jobs/runIsmMapFluid';

const calls = vi.hoisted(() => ({
  chunks: [] as { from: number; to: number }[],
  packs: 0,
  outputs: 0,
  setups: 0,
}));
vi.mock(
  '../../../../../../../src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapFluid',
  () => ({
    dispatchIsmMapFluid: (_p: unknown, _i: unknown, c: { from: number; to: number }) =>
      calls.chunks.push(c),
  }),
);
vi.mock(
  '../../../../../../../src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapFluidPack',
  () => ({
    dispatchIsmMapFluidPack: () => void calls.packs++,
  }),
);
vi.mock(
  '../../../../../../../src/layers/milkyWay/field/ismMap/render/dispatch/dispatchIsmMapOutput',
  () => ({
    dispatchIsmMapOutput: () => void calls.outputs++,
  }),
);
vi.mock(
  '../../../../../../../src/layers/milkyWay/field/ismMap/utils/uploadIsmMapFluidSetup',
  () => ({
    uploadIsmMapFluidSetup: () => void calls.setups++,
  }),
);
vi.mock('../../../../../../../src/layers/milkyWay/field/ismMap/utils/writeIsmMapGrid', () => ({
  writeIsmMapGrid: () => {},
}));

const STEPS = 10;
let resolveWork: (() => void)[] = [];
let now = 0;
const device = {
  createCommandEncoder: () => ({
    beginComputePass: () => ({ end: () => {} }),
    finish: () => ({}),
  }),
  queue: {
    submit: () => {},
    onSubmittedWorkDone: () => new Promise<void>((r) => resolveWork.push(r)),
  },
};
vi.mock('../../../../../../../src/services/gpu/ready', () => ({
  ready: (_d: unknown, r: unknown) => r,
}));
const ism = { device } as never;
const request = (key: string, steps = STEPS): IsmMapFluidRequest => ({
  key: [key],
  setup: {
    fluid: { steps },
    grid: { rMin: 0, rMax: 1 },
    armForcing: {},
    events: [],
  } as never,
});
/** The GPU takes `ms` for the chunk just submitted; lets the job run on to its next await. */
const resolve = async (ms: number): Promise<void> => {
  now += ms;
  resolveWork.shift()!();
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const slot = () =>
  createAssetSlot<null, IsmMapFluidRequest>({
    name: 'test:ismMap',
    fetch: (req, signal) => runIsmMapFluid(ism, req, signal),
    retry: () => 'give-up',
  });
const stepsDispatched = () =>
  calls.chunks.flatMap(({ from, to }) => Array.from({ length: to - from }, (_, i) => from + i));

beforeEach(() => {
  Object.assign(calls, { chunks: [], packs: 0, outputs: 0, setups: 0 });
  resolveWork = [];
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});

describe('runIsmMapFluid behind an asset slot', () => {
  it('dispatches every step once and packs once, on the last chunk', async () => {
    const s = slot();
    const done = s.load(request('a'));
    while (s.committed() === null) {
      await resolve(1); // 1 ms a step: 6-step chunks after the first two
      if (resolveWork.length === 0) break;
    }
    await done;
    expect(stepsDispatched()).toEqual(Array.from({ length: STEPS }, (_, i) => i));
    expect(calls.chunks.length).toBeLessThan(STEPS);
    expect(calls).toMatchObject({ packs: 1, outputs: 1, setups: 1 });
    expect(s.committed()?.req).toEqual(request('a'));
  });

  it('keeps at most two chunks outstanding: the third waits for the first', async () => {
    void slot().load(request('a'));
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(calls.chunks).toHaveLength(2);
    expect(resolveWork).toHaveLength(2);
    await resolve(1);
    expect(calls.chunks).toHaveLength(3);
    expect(resolveWork).toHaveLength(2);
  });

  it('lands nothing when aborted mid-run', async () => {
    const s = slot();
    void s.load(request('a'));
    s.cancel();
    await resolve(1);
    expect(calls.chunks).toHaveLength(2);
    expect(s.committed()).toBeNull();
  });

  it('a new request supersedes the old one, which lands nothing', async () => {
    const s = slot();
    void s.load(request('a'));
    void s.load(request('b'));
    await resolve(1); // a's first chunk: aborted, ends
    expect(calls.chunks.filter((c) => c.from === 0)).toHaveLength(2);
    while (resolveWork.length > 0) await resolve(1);
    expect(s.committed()?.req).toEqual(request('b'));
    expect(calls.packs).toBe(1);
  });

  it('keeps the previous map while a rebuild runs', async () => {
    const s = slot();
    void s.load(request('a'));
    while (resolveWork.length > 0) await resolve(1);
    expect(s.committed()?.req).toEqual(request('a'));
    void s.load(request('b'));
    await resolve(1);
    expect(s.committed()?.req).toEqual(request('a'));
    expect(s.state().kind).toBe('loading');
  });

  it('a batched completion (two chunks resolving in one tick) does not size the next chunk to every remaining step', async () => {
    void slot().load(request('a', 100));
    for (let i = 0; i < 5; i++) await Promise.resolve();
    await resolve(10); // 10 ms per step on the phone
    await resolve(0); // the poll resolves the second chunk in the same tick: a 0 ms gap
    for (let i = 0; i < 5; i++) await Promise.resolve();
    const later = calls.chunks.slice(2);
    expect(later.length).toBeGreaterThan(0);
    for (const { from, to } of later) expect(to - from).toBeLessThanOrEqual(2);
  });
});
