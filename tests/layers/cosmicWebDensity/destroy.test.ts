import { fake } from '../../helpers/fake';
import { describe, it, expect, vi } from 'vitest';

import { destroy } from '../../../src/layers/cosmicWebDensity/destroy';
import { createJitterMaskSlot } from '../../../src/services/loading/createJitterMaskSlot';
import { createCosmicWebDensitySlot } from '../../../src/layers/cosmicWebDensity/densityCubes/load/createCosmicWebDensitySlot';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../../src/layers/cosmicWebDensity/sources/cosmicWebDensitySourceRows';
import type { CosmicWebDensityRuntime } from '../../../src/layers/cosmicWebDensity/@types/CosmicWebDensityRuntime';
import type { GpuVolume } from '../../../src/@types/rendering/GpuVolume';
import type { VolumeFieldRenderer } from '../../../src/services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import { useFetchMock } from '../../setup/fetchMock';

describe('cosmicWebDensity destroy', () => {
  const fetch = useFetchMock();

  it('a Layer torn down while the jitter mask is in flight writes nothing when the bytes land', async () => {
    // A late writeTexture aimed at the destroyed mask is a WebGPU validation error.
    let respond!: (r: Response) => void;
    fetch.mock.mockReturnValue(new Promise<Response>((resolve) => (respond = resolve)));
    const writeTexture = vi.fn();
    const device = { queue: { writeTexture } } as unknown as GPUDevice;
    const jitterMask = { width: 1, height: 1 } as unknown as GPUTexture;
    const jitterMaskSlot = createJitterMaskSlot(device, jitterMask, 'jitter-mask');
    const loaded = jitterMaskSlot.load();

    destroy(
      fake<CosmicWebDensityRuntime>({
        renderer: { resources: {} },
        levels: { resources: {} },
        upsample: { resources: {} },
        jitterMaskSlot,
        slots: {},
        regions: { destroy: vi.fn() },
      }),
    );
    respond(new Response(new Uint8Array(1), { status: 200 }));
    await loaded;

    expect(writeTexture).not.toHaveBeenCalled();
  });

  it('a Layer torn down while a cube is in flight destroys the late volume', async () => {
    const entry = COSMIC_WEB_DENSITY_SOURCE_ROWS[0];
    const renderer = fake<VolumeFieldRenderer>({ resources: {} });
    const volume = fake<GpuVolume>({ texture: { destroy: vi.fn() } });
    let arrive!: (v: GpuVolume) => void;
    const slot = createCosmicWebDensitySlot(entry, {
      fetch: () => new Promise<GpuVolume>((resolve) => (arrive = resolve)),
    });
    const loaded = slot.load({ storage: 'scfd', binBaseName: entry.binBaseName });
    await vi.waitFor(() => expect(arrive).toBeDefined());

    destroy(
      fake<CosmicWebDensityRuntime>({
        renderer,
        levels: { resources: {} },
        upsample: { resources: {} },
        jitterMaskSlot: { release: vi.fn() },
        slots: { [entry.id]: slot },
        regions: { destroy: vi.fn() },
      }),
    );
    arrive(volume);
    await loaded;

    expect(volume.texture.destroy).toHaveBeenCalledOnce();
  });
});
