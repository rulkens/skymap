/**
 * Risk: the bake's ~15 MB of scratch must be freed, but only after the submit that uses it, and a
 * contrast re-bake must make fresh scratch instead of touching a destroyed texture.
 */
import { describe, expect, it, vi } from 'vitest';
import { createFieldVolumesRenderer } from '../../../../../../src/layers/milkyWay/field/volumes/render/fieldVolumesRenderer';
import { bakeStarGrain } from '../../../../../../src/layers/milkyWay/field/volumes/utils/bakeStarGrain';
import { starGrainScratch } from '../../../../../../src/layers/milkyWay/field/volumes/utils/starGrainScratch';
import { starGrainTexture } from '../../../../../../src/layers/milkyWay/field/volumes/utils/starGrainTexture';
import { ready } from '../../../../../../src/services/gpu/ready';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import { landSpecs } from '../../../../../helpers/gpu/landSpecs';

describe('bakeStarGrain', () => {
  it('destroys the scratch after the submit, keeps the texture, and a re-bake makes fresh scratch', async () => {
    const device = fakeGpuDevice();
    const created = createFieldVolumesRenderer(device);
    await landSpecs(device, Object.values(created.pipelines));
    const volumes = ready(device, created)!;

    const order: string[] = [];
    const scratch = starGrainScratch(volumes);
    vi.spyOn(scratch.levels, 'destroy').mockImplementation(() => void order.push('destroy'));
    const submit = device.queue.submit.bind(device.queue);
    device.queue.submit = (buffers) => {
      order.push('submit');
      submit(buffers);
    };

    expect(starGrainTexture(created)).toBeUndefined();
    bakeStarGrain(volumes, 2);
    expect(order).toEqual(['submit', 'destroy']);
    // The contrast is the params uniform's first lane.
    const written = device.calls.writeBuffer.at(-1)!;
    expect([...(written.data as Float32Array)]).toEqual([2, 0, 0, 0]);
    expect(created.resources.starGrainScratch.cache.size).toBe(0);
    const texture = starGrainTexture(created);
    expect(texture).toBeDefined();

    bakeStarGrain(volumes, 3);
    expect(starGrainTexture(created)).toBe(texture);
    expect(created.resources.starGrainScratch.cache.size).toBe(0);
    expect(order).toEqual(['submit', 'destroy', 'submit']);
  });
});
