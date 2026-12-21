/**
 * generateMilkyWayCloud job tests.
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

import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../../helpers/gpu/trivialPipelineSpec';
import { createMilkyWayCloudRenderer } from '../../../../../../src/layers/milkyWay/cloud/render/milkyWayCloudRenderer';
import { generateMilkyWayCloud } from '../../../../../../src/layers/milkyWay/cloud/render/jobs/generateMilkyWayCloud';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../../../src/data/milkyWay/milkyWayGalaxyParams';
import { MILKY_WAY_STARS_PER_TIER } from '../../../../../../src/services/engine/galaxyGenerator/v1/milkyWayCalibration';
import { carveStarLayout } from '../../../../../../src/services/engine/galaxyGenerator/v1/carveStarLayout';
import { carveDustLayout } from '../../../../../../src/services/engine/galaxyGenerator/v1/carveDustLayout';
import { classifyHubbleType } from '../../../../../../src/services/engine/galaxyGenerator/shared/classifyHubbleType';
import { splitStarBudget } from '../../../../../../src/services/engine/galaxyGenerator/v1/splitStarBudget';
import { GEN_RECORD_BYTES } from '../../../../../../src/services/engine/galaxyGenerator/v1/genRecordBytes';
import { GENERATION_UNIFORMS } from '../../../../../../src/services/engine/galaxyGenerator/shared/generationUniformsLayout';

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

const OPTS = { targetFormat: 'rgba16float' } as const;

/** The renderer on a fresh device; the job compiles its own generation pipelines. */
function makeCloud() {
  const stub = makeStubDevice();
  const cloud = createMilkyWayCloudRenderer(stub.device, OPTS);
  return { ...stub, cloud };
}

describe('generateMilkyWayCloud', () => {
  it('compiles nothing at creation; the job compiles both generation pipelines and submits once', async () => {
    const { device, submit, cloud } = makeCloud();
    const create = vi.spyOn(device, 'createComputePipelineAsync');
    expect(create).not.toHaveBeenCalled();

    const buffers = await generateMilkyWayCloud(cloud, MILKY_WAY_STARS_PER_TIER.medium);
    expect(create).toHaveBeenCalledTimes(2);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(buffers.starCount).toBeGreaterThan(0);
  });

  it('creates star and dust VBs with the pinned labels, VERTEX|STORAGE|COPY_DST usage, and capacity x GEN_RECORD_BYTES sizes', async () => {
    const { buffers, cloud } = makeCloud();
    await generateMilkyWayCloud(cloud, MILKY_WAY_STARS_PER_TIER.medium);

    const expected = expectedCapacities(MILKY_WAY_STARS_PER_TIER.medium);
    // The preset is barred (SBb) with dust > 0, so both layouts carve capacity.
    expect(expected.star).toBeGreaterThan(0);
    expect(expected.dust).toBeGreaterThan(0);

    const starVBs = findByLabel(buffers, 'galaxy:mwStarVB');
    expect(starVBs).toHaveLength(1);
    expect(starVBs[0]!.__desc.size).toBe(expected.star * GEN_RECORD_BYTES);
    expect(starVBs[0]!.__desc.usage).toBe(
      GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    );

    const dustVBs = findByLabel(buffers, 'galaxy:mwDustVB');
    expect(dustVBs).toHaveLength(1);
    expect(dustVBs[0]!.__desc.size).toBe(expected.dust * GEN_RECORD_BYTES);
    expect(dustVBs[0]!.__desc.usage).toBe(
      GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    );

    // The UBO is the fixed generation-uniform size, UNIFORM | COPY_DST.
    const ubos = findByLabel(buffers, 'milkyWayCloud.generationUniforms');
    expect(ubos).toHaveLength(1);
    expect(ubos[0]!.__desc.size).toBe(GENERATION_UNIFORMS.size);
    expect(ubos[0]!.__desc.usage).toBe(GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
  });

  it('a larger starCount packs a larger carved star capacity into the UBO', async () => {
    // starCount passes straight into the params, so the packed UBO's starCapacity lane shows
    // the requested count itself reached generation.
    const readPackedStarCapacity = async (starCount: number): Promise<number> => {
      const { writes, cloud } = makeCloud();
      await generateMilkyWayCloud(cloud, starCount);
      const uboWrites = writes.filter(
        (w) => (w.buffer as GPUBuffer).label === 'milkyWayCloud.generationUniforms',
      );
      expect(uboWrites).toHaveLength(1);
      const bytes = uboWrites[0]!.data as Float32Array;
      const u32 = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length);
      return u32[GENERATION_UNIFORMS.fields.starCapacity!.offset >> 2]!;
    };

    const smallCap = await readPackedStarCapacity(MILKY_WAY_STARS_PER_TIER.medium);
    const largeCap = await readPackedStarCapacity(MILKY_WAY_STARS_PER_TIER.large);

    expect(smallCap).toBe(expectedCapacities(MILKY_WAY_STARS_PER_TIER.medium).star);
    expect(largeCap).toBe(expectedCapacities(MILKY_WAY_STARS_PER_TIER.large).star);
    expect(largeCap).toBeGreaterThan(smallCap);
  });
});
