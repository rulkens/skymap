/**
 * reconcileMilkyWayCloud: generates when none is resident or the count moved, never twice at
 * once, replaces and frees the old buffers on landing, and frees a landing after release.
 */
import { describe, it, expect, vi } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { createMilkyWayCloudRenderer } from '../../../../../src/layers/milkyWay/cloud/render/milkyWayCloudRenderer';
import { reconcileMilkyWayCloud } from '../../../../../src/layers/milkyWay/cloud/utils/reconcileMilkyWayCloud';
import { releaseMilkyWayCloud } from '../../../../../src/layers/milkyWay/cloud/utils/releaseMilkyWayCloud';
import { MILKY_WAY_STARS_PER_TIER } from '../../../../../src/services/engine/galaxyGenerator/v1/milkyWayCalibration';
import type { MilkyWayCloudGeneration } from '../../../../../src/layers/milkyWay/cloud/@types/MilkyWayCloudGeneration';

const MEDIUM = MILKY_WAY_STARS_PER_TIER.medium;
const LARGE = MILKY_WAY_STARS_PER_TIER.large;

function setup() {
  const device = fakeGpuDevice();
  const submit = vi.fn<() => void>();
  device.queue.submit = submit as unknown as GPUQueue['submit'];
  const cloud = createMilkyWayCloudRenderer(device, { targetFormat: 'rgba16float' });
  const generation: MilkyWayCloudGeneration = {
    buffers: null,
    starCount: 0,
    inFlight: false,
    released: false,
  };
  return { cloud, generation, submit };
}

/** Let the job's compile awaits and landing run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('reconcileMilkyWayCloud', () => {
  it('is in flight until the first generation lands, then holds buffers at that count', async () => {
    const { cloud, generation, submit } = setup();
    reconcileMilkyWayCloud(cloud, generation, MEDIUM);
    expect(generation.inFlight).toBe(true);
    expect(generation.buffers).toBeNull();

    await settle();
    expect(generation.inFlight).toBe(false);
    expect(generation.starCount).toBe(MEDIUM);
    expect(generation.buffers!.starCount).toBeGreaterThan(0);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('starts no second job while one runs, and none when the resident count matches', async () => {
    const { cloud, generation, submit } = setup();
    reconcileMilkyWayCloud(cloud, generation, MEDIUM);
    reconcileMilkyWayCloud(cloud, generation, LARGE);
    await settle();
    expect(submit).toHaveBeenCalledTimes(1);

    reconcileMilkyWayCloud(cloud, generation, MEDIUM);
    expect(generation.inFlight).toBe(false);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('a moved count regenerates and destroys the old buffers', async () => {
    const { cloud, generation, submit } = setup();
    reconcileMilkyWayCloud(cloud, generation, MEDIUM);
    await settle();
    const old = generation.buffers!;
    const destroyStar = vi.spyOn(old.starBuf, 'destroy');
    const destroyDust = vi.spyOn(old.dustBuf!, 'destroy');

    reconcileMilkyWayCloud(cloud, generation, LARGE);
    await settle();
    expect(destroyStar).toHaveBeenCalledTimes(1);
    expect(destroyDust).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(generation.buffers).not.toBe(old);
    expect(generation.starCount).toBe(LARGE);
  });

  it('release frees the resident buffers; a job landing after it frees its own', async () => {
    const { cloud, generation } = setup();
    reconcileMilkyWayCloud(cloud, generation, MEDIUM);
    await settle();
    const resident = generation.buffers!;
    const destroyResident = vi.spyOn(resident.starBuf, 'destroy');
    releaseMilkyWayCloud(generation);
    expect(destroyResident).toHaveBeenCalledTimes(1);
    expect(generation.buffers).toBeNull();

    const later = setup();
    reconcileMilkyWayCloud(later.cloud, later.generation, MEDIUM);
    releaseMilkyWayCloud(later.generation);
    await settle();
    expect(later.generation.buffers).toBeNull();
  });
});
