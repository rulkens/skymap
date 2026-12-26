import { fake } from '../../helpers/fake';
/**
 * create — mints a non-null renderer and a slot whose commit closes over it
 * directly (Task 3's whole point: no `state.gpu` reach, no `?.` guard). The
 * fetcher is mocked so `slot.load` exercises the real commit without a
 * network round-trip, mirroring `volumeSlotIngest.test.ts`'s idiom. Also pins
 * the Layer's composed shape (folded in from the deleted `layer.test.ts`) —
 * `FRAME_ORDER` matches passes/computes by these names.
 */
import { describe, it, expect, vi } from 'vitest';

const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));
vi.mock('../../../src/layers/flow/streamlines/load/flowFieldFetcher', () => ({
  flowFieldFetcher: mockFetch,
}));

import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { create } from '../../../src/layers/flow/create';
import { flowFieldGpu } from '../../../src/layers/flow/streamlines/utils/flowFieldGpu';
import { flowLayer } from '../../../src/layers/flow/layer';
import type { LayerCoreDeps } from '../../../src/@types/engine/layer/LayerCoreDeps';
import type { ScalarCube } from '../../../packages/shared/src/@types/data/volume/ScalarCube';

function mockCube(): ScalarCube {
  return fake<ScalarCube>({
    dims: [4, 4, 4],
    channels: 4,
    voxels: new Uint16Array(4 * 4 * 4 * 4),
    frameKind: 'equatorial-cartesian',
    origin: [-100, -100, -100],
    voxelSize: 50,
    rotation: [0, 0, 0, 1],
    valueMin: 0,
    valueMax: 1,
    velocityStats: { speedKmsMax: 1, speedKmsP99: 1, deltaP99: 1 },
  });
}

describe('flow create', () => {
  it('mints a non-null renderer and a slot whose commit uploads into it', async () => {
    const deps = fake<LayerCoreDeps>({ ctx: { device: fakeGpuDevice() } });
    const runtime = await create(deps);
    expect(runtime.renderer).not.toBeNull();
    expect(runtime.slot).not.toBeNull();

    const cube = mockCube();
    mockFetch.mockResolvedValue(cube);

    runtime.slot.load(undefined as never);
    await vi.waitFor(() => expect(runtime.slot.state().kind).toBe('ready'));

    // The slot committed into the runtime's own renderer, and armed its first seed.
    expect(flowFieldGpu(runtime.renderer)).not.toBeNull();
    expect(runtime.sim.reseed.consume()).toBe(true);
  });

  it('contributes exactly one named "flow" row to each runtime-bound surface', async () => {
    const deps = fake<LayerCoreDeps>({ ctx: { device: fakeGpuDevice() } });
    const runtime = await flowLayer.create(deps);

    expect(flowLayer.passes(runtime).map((p) => p.name)).toEqual(['flow']);
    expect(flowLayer.computes?.(runtime).map((c) => c.name)).toEqual(['flow']);
    expect(flowLayer.assets?.(runtime).map((a) => a.key)).toEqual(['flow']);
  });
});
