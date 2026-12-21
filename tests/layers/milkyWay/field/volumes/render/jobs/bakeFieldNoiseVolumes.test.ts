import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../../../helpers/gpu/fakeGpuDevice';
import { createFieldVolumesRenderer } from '../../../../../../../src/layers/milkyWay/field/volumes/render/fieldVolumesRenderer';
import { bakeFieldNoiseVolumes } from '../../../../../../../src/layers/milkyWay/field/volumes/render/jobs/bakeFieldNoiseVolumes';
import { fieldVolumesBaked } from '../../../../../../../src/layers/milkyWay/field/volumes/utils/fieldVolumesBaked';
import { releaseFieldVolumes } from '../../../../../../../src/layers/milkyWay/field/volumes/utils/releaseFieldVolumes';

describe('field noise volumes', () => {
  it('allocate nothing at create, bake both noise volumes once, and free them on release', async () => {
    const device = fakeGpuDevice();
    const volumes = createFieldVolumesRenderer(device);
    expect(device.calls.createTexture).toHaveLength(0);
    expect(fieldVolumesBaked(volumes)).toBe(false);

    await bakeFieldNoiseVolumes(volumes);
    expect(device.calls.createTexture.map((d) => d.label)).toEqual([
      'fieldVolumes.volumes[dustNoise].texture',
      'fieldVolumes.volumes[warpNoise].texture',
    ]);
    expect(device.calls.passes).toHaveLength(2);
    // The star grain is the stage row's, so the volumes are not all resident yet.
    expect(fieldVolumesBaked(volumes)).toBe(false);

    await bakeFieldNoiseVolumes(volumes);
    expect(device.calls.createTexture).toHaveLength(2);

    releaseFieldVolumes(volumes);
    expect(fieldVolumesBaked(volumes)).toBe(false);
  });

  it('allocates nothing when the field went off while the bake pipelines compiled', async () => {
    const device = fakeGpuDevice();
    const volumes = createFieldVolumesRenderer(device);
    const off = new AbortController();
    const baking = bakeFieldNoiseVolumes(volumes, off.signal);
    off.abort();
    await baking;
    expect(device.calls.createTexture).toHaveLength(0);
  });
});
