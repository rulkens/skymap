import { describe, it, expect, vi } from 'vitest';

import { destroy } from '../../../src/layers/cosmicWebDensity/destroy';
import { createCosmicWebDensitySlot } from '../../../src/layers/cosmicWebDensity/densityCubes/load/createCosmicWebDensitySlot';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../../src/layers/cosmicWebDensity/sources/cosmicWebDensitySourceRows';
import type { CosmicWebDensityRuntime } from '../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime';
import type { GpuVolume } from '../../../src/@types/rendering/GpuVolume';
import type { VolumeFieldRenderer } from '../../../src/services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';

describe('cosmicWebDensity destroy', () => {
  it('a Layer torn down while a cube is in flight destroys the late volume', async () => {
    const entry = COSMIC_WEB_DENSITY_SOURCE_ROWS[0];
    const renderer = { resources: {} } as unknown as VolumeFieldRenderer;
    const volume = { texture: { destroy: vi.fn() } } as unknown as GpuVolume;
    let arrive!: (v: GpuVolume) => void;
    const slot = createCosmicWebDensitySlot(entry, {
      fetch: () => new Promise<GpuVolume>((resolve) => (arrive = resolve)),
    });
    const loaded = slot.load({ storage: 'scfd', binBaseName: entry.binBaseName });
    await vi.waitFor(() => expect(arrive).toBeDefined());

    destroy({
      renderer,
      levels: { resources: {} },
      upsample: { resources: {} },
      slots: { [entry.id]: slot },
      regions: { destroy: vi.fn() },
    } as unknown as CosmicWebDensityRuntime);
    arrive(volume);
    await loaded;

    expect(volume.texture.destroy).toHaveBeenCalledOnce();
  });
});
