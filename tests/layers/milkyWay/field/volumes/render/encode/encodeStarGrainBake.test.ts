/**
 * Risk: the grain's bake chain is a point field, one downsample per mip, then a pack per mip, all
 * through layouts generated from `starGrainMips.wesl` and `starGrainBake.wesl`. The fake device
 * rejects a bind group that does not fit its pipeline's layout, so a wrong binding name or entry
 * fails here instead of at the first frame.
 */
import { describe, expect, it } from 'vitest';
import { STAR_GRAIN_MIP_LEVELS } from '../../../../../../../src/layers/milkyWay/field/volumes/data/starGrainVolume.constants';
import { createFieldVolumesRenderer } from '../../../../../../../src/layers/milkyWay/field/volumes/render/fieldVolumesRenderer';
import { encodeStarGrainBake } from '../../../../../../../src/layers/milkyWay/field/volumes/render/encode/encodeStarGrainBake';
import { fieldVolumesBaked } from '../../../../../../../src/layers/milkyWay/field/volumes/utils/fieldVolumesBaked';
import { releaseFieldVolumes } from '../../../../../../../src/layers/milkyWay/field/volumes/utils/releaseFieldVolumes';
import { starGrainTexture } from '../../../../../../../src/layers/milkyWay/field/volumes/utils/starGrainTexture';
import { ready } from '../../../../../../../src/services/gpu/ready';
import { fakeGpuDevice } from '../../../../../../helpers/gpu/fakeGpuDevice';
import { landSpecs } from '../../../../../../helpers/gpu/landSpecs';

describe('encodeStarGrainBake', () => {
  it('records the whole chain into one pass, copies every level in, and refills the same texture', async () => {
    const device = fakeGpuDevice();
    const created = createFieldVolumesRenderer(device);
    await landSpecs(device, Object.values(created.pipelines));
    const volumes = ready(device, created)!;
    expect(starGrainTexture(created)).toBeUndefined();

    encodeStarGrainBake(device.createCommandEncoder(), volumes, 2);
    const texture = starGrainTexture(created);
    expect(texture).toBeDefined();
    expect(device.calls.passes).toHaveLength(1);
    const dispatches = device.calls.passes[0]!.commands.filter(
      (c) => c.method === 'dispatchWorkgroups',
    );
    // The points, then a downsample per level past the first, then a pack per level.
    expect(dispatches).toHaveLength(1 + (STAR_GRAIN_MIP_LEVELS - 1) + STAR_GRAIN_MIP_LEVELS);
    expect(device.calls.copies.filter((c) => c.method === 'copyBufferToTexture')).toHaveLength(
      STAR_GRAIN_MIP_LEVELS,
    );
    // The contrast is the uniform's first lane.
    const written = device.calls.writeBuffer.at(-1)!;
    expect([...(written.data as Float32Array)]).toEqual([2, 0, 0, 0]);

    encodeStarGrainBake(device.createCommandEncoder(), volumes, 3);
    expect(starGrainTexture(created)).toBe(texture);

    // The noise volumes are the other job's: not resident, so the field is not drawable yet.
    expect(fieldVolumesBaked(created)).toBe(false);
    releaseFieldVolumes(created);
    expect(starGrainTexture(created)).toBeUndefined();
  });
});
