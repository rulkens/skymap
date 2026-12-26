import { fake } from '../../../../helpers/fake';
/** createCosmicWebDensitySlot — the slot frees the cube it holds: on release, and when a reload replaces it. */

import { describe, expect, it, vi } from 'vitest';

import { createCosmicWebDensitySlot } from '../../../../../src/layers/cosmicWebDensity/densityCubes/load/createCosmicWebDensitySlot';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../../../../src/layers/cosmicWebDensity/sources/cosmicWebDensitySourceRows';
import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';

function fakeVolume(): GpuVolume {
  return fake<GpuVolume>({
    texture: { destroy: vi.fn() },
    placement: {
      dims: [4, 4, 4],
      frameKind: 'equatorial-cartesian',
      origin: [0, 0, 0],
      voxelSize: 1,
      rotation: [0, 0, 0, 1],
    },
    gain: 1,
    nativeBox: { offset: [0, 0, 0], scale: [1, 1, 1] },
  });
}

const entry = COSMIC_WEB_DENSITY_SOURCE_ROWS[1];

describe('createCosmicWebDensitySlot', () => {
  it("release() destroys the row's own cube", async () => {
    const volume = fakeVolume();
    const slot = createCosmicWebDensitySlot(entry, { fetch: async () => volume });

    void slot.load({ storage: 'scfd', binBaseName: entry.binBaseName });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    expect(volume.texture.destroy).not.toHaveBeenCalled();
    slot.release();

    expect(volume.texture.destroy).toHaveBeenCalledOnce();
  });

  // A texture is never garbage-collected: a superseded volume dropped to the GC would leak.
  it('a superseded volume that never committed is destroyed exactly once', async () => {
    const a = fakeVolume();
    const b = fakeVolume();
    const resolvers: ((v: GpuVolume) => void)[] = [];
    const slot = createCosmicWebDensitySlot(entry, {
      fetch: () => new Promise<GpuVolume>((resolve) => resolvers.push(resolve)),
    });

    void slot.load({ storage: 'pyramid', binBaseName: entry.binBaseName, baseLevel: 2 });
    void slot.load({ storage: 'pyramid', binBaseName: entry.binBaseName, baseLevel: 1 });
    await vi.waitFor(() => expect(resolvers).toHaveLength(2));
    resolvers[1]!(b);
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    resolvers[0]!(a);

    await vi.waitFor(() => expect(a.texture.destroy).toHaveBeenCalledOnce());
    expect(b.texture.destroy).not.toHaveBeenCalled();
    expect(slot.current()).toBe(b);
  });
});
