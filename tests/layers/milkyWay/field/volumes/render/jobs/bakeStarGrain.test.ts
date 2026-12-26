/**
 * Risk: the bake's ~15 MB of scratch must be freed, but only after the submit that uses it, and a
 * contrast re-bake must make fresh scratch instead of touching a destroyed texture. An aborted
 * bake must leave no trace, or a stale one could resurrect what the field's off edge freed.
 */
import { describe, expect, it, vi } from 'vitest';
import { createFieldVolumesRenderer } from '../../../../../../../src/layers/milkyWay/field/volumes/render/fieldVolumesRenderer';
import { bakeStarGrain } from '../../../../../../../src/layers/milkyWay/field/volumes/render/jobs/bakeStarGrain';
import { STAR_GRAIN_KEY } from '../../../../../../../src/layers/milkyWay/field/volumes/data/starGrainVolume.constants';
import { starGrainTexture } from '../../../../../../../src/layers/milkyWay/field/volumes/utils/starGrainTexture';
import { resourcesFor } from '../../../../../../../src/services/gpu/resources/resourcesFor';
import { fakeGpuDevice } from '../../../../../../helpers/gpu/fakeGpuDevice';

describe('bakeStarGrain', () => {
  it('destroys the scratch after the submit, keeps the texture, and a re-bake makes fresh scratch', async () => {
    const device = fakeGpuDevice();
    const volumes = createFieldVolumesRenderer(device);

    const order: string[] = [];
    const scratch = resourcesFor(device, volumes.resources.starGrainScratch, STAR_GRAIN_KEY);
    vi.spyOn(scratch.levels, 'destroy').mockImplementation(() => void order.push('destroy'));
    const submit = device.queue.submit.bind(device.queue);
    device.queue.submit = (buffers) => {
      order.push('submit');
      submit(buffers);
    };

    expect(starGrainTexture(volumes)).toBeUndefined();
    await bakeStarGrain(volumes, 2);
    expect(order).toEqual(['submit', 'destroy']);
    // The contrast is the params uniform's first lane.
    const written = device.calls.writeBuffer.at(-1)!;
    expect([...(written.data as Float32Array)]).toEqual([2, 0, 0, 0]);
    expect(volumes.resources.starGrainScratch.cache.size).toBe(0);
    const texture = starGrainTexture(volumes);
    expect(texture).toBeDefined();

    await bakeStarGrain(volumes, 3);
    expect(starGrainTexture(volumes)).toBe(texture);
    expect(volumes.resources.starGrainScratch.cache.size).toBe(0);
    expect(order).toEqual(['submit', 'destroy', 'submit']);
  });

  it('allocates and submits nothing when aborted while the pipelines compiled', async () => {
    const device = fakeGpuDevice();
    const volumes = createFieldVolumesRenderer(device);
    const submit = vi.spyOn(device.queue, 'submit');
    const off = new AbortController();
    const baking = bakeStarGrain(volumes, 1, off.signal);
    off.abort();
    await baking;
    expect(submit).not.toHaveBeenCalled();
    expect(starGrainTexture(volumes)).toBeUndefined();
    expect(volumes.resources.starGrainScratch.cache.size).toBe(0);
  });
});
