/** createCosmicWebDensitySlot — release frees exactly this row's cube on the shared renderer. */

import { describe, expect, it, vi } from 'vitest';

import { createCosmicWebDensitySlot } from '../../../../../src/layers/cosmicWebDensity/densityCubes/load/createCosmicWebDensitySlot';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../../../../src/layers/cosmicWebDensity/sources/cosmicWebDensitySourceRows';
import type { VolumeFieldRenderer } from '../../../../../src/services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';

/** A renderer with an empty field registry: the real upload and unload run against it. */
function fakeRenderer(): VolumeFieldRenderer {
  return {
    device: {
      createTexture: () => ({ destroy: vi.fn() }),
      createBuffer: () => ({ destroy: vi.fn() }),
      queue: { writeTexture: vi.fn() },
    },
    resources: { fields: new Map() },
  } as unknown as VolumeFieldRenderer;
}

function fakeVolume(): GpuVolume {
  return {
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
  } as unknown as GpuVolume;
}

const entry = COSMIC_WEB_DENSITY_SOURCE_ROWS[1];

describe('createCosmicWebDensitySlot', () => {
  it("release() unloads the row's own cube", async () => {
    const renderer = fakeRenderer();
    const slot = createCosmicWebDensitySlot(entry, {
      renderer,
      fetch: async () => fakeVolume(),
    });

    void slot.load({ storage: 'scfd', binBaseName: entry.binBaseName });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    expect(renderer.resources.fields.has(entry.id)).toBe(true);
    slot.release();

    expect(renderer.resources.fields.has(entry.id)).toBe(false);
  });

  // A texture is never garbage-collected: a superseded volume dropped to the GC would leak.
  it('a superseded volume that never committed is destroyed exactly once', async () => {
    const renderer = fakeRenderer();
    const a = fakeVolume();
    const b = fakeVolume();
    const resolvers: ((v: GpuVolume) => void)[] = [];
    const slot = createCosmicWebDensitySlot(entry, {
      renderer,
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
    expect(renderer.resources.fields.get(entry.id)?.volume).toBe(b);
  });
});
