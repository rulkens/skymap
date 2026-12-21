/**
 * milkyWayCloud factory tests.
 *
 * Focuses on the structural resource decisions the factory makes — buffer
 * labels, usage flags, capacity-derived sizes, the write-then-submit
 * generation flow, and the regenerate/destroy lifetime — rather than on the
 * pixels the compute passes produce (that needs a real WebGPU device and lives
 * in the visual gate).
 *
 * Runs on the shared fake `GPUDevice`, wrapped so each buffer's `destroy` is a spy
 * and `queue.submit` is countable. WebGPU usage-flag
 * globals (`GPUBufferUsage`) come from `tests/setup/webgpuGlobals.ts`.
 *
 * Expected capacities are DERIVED from `carveStarLayout`/`carveDustLayout`
 * (the single capacity authority) applied to the same starCount the factory
 * folds directly, never hardcoded — the carve fns stay the only source of the
 * numbers, so a tuning change to the preset re-derives the expectation instead
 * of forcing a test edit.
 */
import { describe, it, expect, vi } from 'vitest';

import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import {
  GENERATE_DUST_PIPELINE,
  GENERATE_STARS_PIPELINE,
} from '../../../../../src/services/engine/galaxyGenerator/v1/generationPipelines';
import { createMilkyWayCloud } from '../../../../../src/layers/milkyWay/cloud/render/milkyWayCloud';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../../src/data/milkyWay/milkyWayGalaxyParams';
import { MILKY_WAY_STARS_PER_TIER } from '../../../../../src/services/engine/galaxyGenerator/v1/milkyWayCalibration';
import { carveStarLayout } from '../../../../../src/services/engine/galaxyGenerator/v1/carveStarLayout';
import { carveDustLayout } from '../../../../../src/services/engine/galaxyGenerator/v1/carveDustLayout';
import { classifyHubbleType } from '../../../../../src/services/engine/galaxyGenerator/shared/classifyHubbleType';
import { splitStarBudget } from '../../../../../src/services/engine/galaxyGenerator/v1/splitStarBudget';
import { GEN_RECORD_BYTES } from '../../../../../src/services/engine/galaxyGenerator/v1/genRecordBytes';
import { GENERATION_UBO } from '../../../../../src/services/engine/galaxyGenerator/shared/generationUboLayout';

/** A stub GPUBuffer that records its descriptor and whether it was destroyed. */
type StubBuffer = GPUBuffer & {
  readonly __desc: GPUBufferDescriptor;
  readonly destroy: ReturnType<typeof vi.fn<() => void>>;
};

/** The fake device with spied buffer `destroy`s and queue `submit`. */
function makeStubDevice() {
  const device = fakeGpuDevice();
  const buffers: StubBuffer[] = [];
  const createBuffer = device.createBuffer.bind(device);
  device.createBuffer = (desc) => {
    const buf = createBuffer(desc) as unknown as { __desc: GPUBufferDescriptor; destroy: unknown };
    buf.__desc = desc;
    buf.destroy = vi.fn<() => void>();
    buffers.push(buf as unknown as StubBuffer);
    return buf as unknown as GPUBuffer;
  };
  const submit = vi.fn<() => void>();
  device.queue.submit = submit as unknown as GPUQueue['submit'];
  return { device, buffers, writes: device.calls.writeBuffer, submit };
}

/** Re-derive the carved star/dust capacities for an absolute star count, from the same fold the factory uses. */
function expectedCapacities(starCount: number): { readonly star: number; readonly dust: number } {
  const params = {
    ...MILKY_WAY_GALAXY_PARAMS,
    legacy: { ...MILKY_WAY_GALAXY_PARAMS.legacy, starCount },
  };
  const category = classifyHubbleType(params.type);
  const budget = splitStarBudget(category, params);
  return {
    star: carveStarLayout(category, params, budget).capacity,
    dust: carveDustLayout(category, params, budget).capacity,
  };
}

function findByLabel(buffers: readonly StubBuffer[], label: string): StubBuffer[] {
  return buffers.filter((b) => b.__desc.label === label);
}

/** A cloud whose two generation pipelines have already landed, so a reconcile generates at once. */
async function readyCloud(device: GPUDevice) {
  await compiled(device, GENERATE_STARS_PIPELINE, GENERATE_DUST_PIPELINE);
  return createMilkyWayCloud(device);
}

describe('createMilkyWayCloud', () => {
  it('compiles and submits nothing at creation; the first reconcile starts both compiles and generates once they land', async () => {
    const { device, submit } = makeStubDevice();
    const create = vi.spyOn(device, 'createComputePipelineAsync');
    const cloud = createMilkyWayCloud(device);
    expect(create).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    expect(cloud.buffers().starCount).toBe(0);

    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);
    expect(create).toHaveBeenCalledTimes(2);
    expect(cloud.pending()).toBe(true);
    expect(submit).not.toHaveBeenCalled();
    expect(cloud.buffers().starCount).toBe(0);

    await compiled(device, GENERATE_STARS_PIPELINE, GENERATE_DUST_PIPELINE);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);
    expect(cloud.pending()).toBe(false);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(cloud.buffers().starCount).toBeGreaterThan(0);
  });

  it('creates star and dust VBs with the pinned labels, VERTEX|STORAGE usage, and capacity x GEN_RECORD_BYTES sizes', async () => {
    const { device, buffers } = makeStubDevice();
    (await readyCloud(device)).reconcile(MILKY_WAY_STARS_PER_TIER.medium);

    const expected = expectedCapacities(MILKY_WAY_STARS_PER_TIER.medium);
    // The preset is barred (SBb) with dust > 0, so both layouts carve capacity.
    expect(expected.star).toBeGreaterThan(0);
    expect(expected.dust).toBeGreaterThan(0);

    const starVBs = findByLabel(buffers, 'galaxy:mwStarVB');
    expect(starVBs).toHaveLength(1);
    const starVB = starVBs[0]!;
    expect(starVB.__desc.size).toBe(expected.star * GEN_RECORD_BYTES);
    expect(starVB.__desc.usage).toBe(GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE);

    const dustVBs = findByLabel(buffers, 'galaxy:mwDustVB');
    expect(dustVBs).toHaveLength(1);
    const dustVB = dustVBs[0]!;
    expect(dustVB.__desc.size).toBe(expected.dust * GEN_RECORD_BYTES);
    expect(dustVB.__desc.usage).toBe(GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE);

    // The UBO is the fixed generation-uniform size, UNIFORM | COPY_DST.
    const ubos = findByLabel(buffers, 'galaxy:mwGenUbo');
    expect(ubos).toHaveLength(1);
    expect(ubos[0]!.__desc.size).toBe(GENERATION_UBO.byteLength);
    expect(ubos[0]!.__desc.usage).toBe(GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
  });

  it('a larger starCount packs a larger carved star capacity into the UBO', async () => {
    // starCount is now a direct pass-through into `GalaxyParams.starCount` —
    // no tier lookup in between — so reading the packed UBO's starCapacity
    // lane back confirms the requested count itself reached generation.
    const readPackedStarCapacity = async (starCount: number): Promise<number> => {
      const { device, writes } = makeStubDevice();
      (await readyCloud(device)).reconcile(starCount);
      // One generation => one UBO write.
      expect(writes).toHaveLength(1);
      const u32 = new Uint32Array(writes[0]!.data as ArrayBuffer);
      return u32[GENERATION_UBO.u32.starCapacity]!;
    };

    const smallCap = await readPackedStarCapacity(MILKY_WAY_STARS_PER_TIER.medium);
    const largeCap = await readPackedStarCapacity(MILKY_WAY_STARS_PER_TIER.large);

    expect(smallCap).toBe(expectedCapacities(MILKY_WAY_STARS_PER_TIER.medium).star);
    expect(largeCap).toBe(expectedCapacities(MILKY_WAY_STARS_PER_TIER.large).star);
    // A bigger requested count grows the carved star capacity.
    expect(largeCap).toBeGreaterThan(smallCap);
  });

  it('regenerate destroys the old buffers and submits a new generation', async () => {
    const { device, submit } = makeStubDevice();
    const cloud = await readyCloud(device);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);

    // Grab the initial generation's buffers before they're replaced.
    const before = cloud.buffers();
    const oldStar = before.starBuf as StubBuffer;
    const oldDust = before.dustBuf as StubBuffer;
    expect(submit).toHaveBeenCalledTimes(1);

    cloud.regenerate(MILKY_WAY_STARS_PER_TIER.large);

    // Old vertex buffers torn down; a second generation submitted.
    expect(oldStar.destroy).toHaveBeenCalledTimes(1);
    expect(oldDust.destroy).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(2);

    // The snapshot now points at fresh, undestroyed buffers.
    const after = cloud.buffers();
    expect(after.starBuf).not.toBe(oldStar);
    expect((after.starBuf as StubBuffer).destroy).not.toHaveBeenCalled();
  });

  it('starCount() reports the count the CURRENT buffers were generated with', async () => {
    // runFrame compares this against the live setting to decide whether to
    // regenerate; if it reported the constructor arg forever (never updating
    // on regenerate), that comparison would regenerate every single frame
    // once the two disagreed even once. Pin that it tracks the latest call.
    const { device } = makeStubDevice();
    const cloud = await readyCloud(device);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);
    expect(cloud.starCount()).toBe(MILKY_WAY_STARS_PER_TIER.medium);

    cloud.regenerate(MILKY_WAY_STARS_PER_TIER.small);
    expect(cloud.starCount()).toBe(MILKY_WAY_STARS_PER_TIER.small);
  });

  it('reconcile regenerates at the wanted count when it differs from the resident one', async () => {
    const { device, submit } = makeStubDevice();
    const cloud = await readyCloud(device);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);

    const before = cloud.buffers();
    const oldStar = before.starBuf as StubBuffer;
    const oldDust = before.dustBuf as StubBuffer;
    expect(submit).toHaveBeenCalledTimes(1);

    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.large);

    expect(oldStar.destroy).toHaveBeenCalledTimes(1);
    expect(oldDust.destroy).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(cloud.starCount()).toBe(MILKY_WAY_STARS_PER_TIER.large);
  });

  it('reconcile does nothing when the resident count already matches', async () => {
    const { device, submit } = makeStubDevice();
    const cloud = await readyCloud(device);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);
    const before = cloud.buffers();
    const star = before.starBuf as StubBuffer;
    const dust = before.dustBuf as StubBuffer;
    expect(submit).toHaveBeenCalledTimes(1);

    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);

    expect(star.destroy).not.toHaveBeenCalled();
    expect(dust.destroy).not.toHaveBeenCalled();
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("reconcile regenerates again when the resident count is reset behind the caller's back", async () => {
    const { device, submit } = makeStubDevice();
    const cloud = await readyCloud(device);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);

    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.large);
    expect(submit).toHaveBeenCalledTimes(2);

    // A direct regenerate back to the original count, bypassing reconcile —
    // pins that there is no caller-side shadow copy to go stale against it.
    cloud.regenerate(MILKY_WAY_STARS_PER_TIER.medium);
    expect(submit).toHaveBeenCalledTimes(3);

    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.large);
    expect(submit).toHaveBeenCalledTimes(4);
    expect(cloud.starCount()).toBe(MILKY_WAY_STARS_PER_TIER.large);
  });

  it('destroy releases buffers and UBO', async () => {
    const { device, buffers } = makeStubDevice();
    const cloud = await readyCloud(device);
    cloud.reconcile(MILKY_WAY_STARS_PER_TIER.medium);

    const snapshot = cloud.buffers();
    const star = snapshot.starBuf as StubBuffer;
    const dust = snapshot.dustBuf as StubBuffer;
    const ubo = findByLabel(buffers, 'galaxy:mwGenUbo')[0]!;

    cloud.destroy();

    expect(star.destroy).toHaveBeenCalledTimes(1);
    expect(dust.destroy).toHaveBeenCalledTimes(1);
    expect(ubo.destroy).toHaveBeenCalledTimes(1);

    // Idempotent: a second destroy is a no-op (no double-free of the buffers).
    cloud.destroy();
    expect(star.destroy).toHaveBeenCalledTimes(1);
    expect(ubo.destroy).toHaveBeenCalledTimes(1);
  });
});
