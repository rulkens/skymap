/** createDustVolumeSlot — the slot owns the pyramid: a tier switch or a release frees the old one. */

import { describe, expect, it, vi } from 'vitest';

import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';
import { createDustVolumeSlot } from '../../../../../src/layers/interstellarDust/volume/load/createDustVolumeSlot';

const arrivals = vi.hoisted(() => [] as GpuVolume[]);
vi.mock('../../../../../src/services/loading/volume/loadVolumePyramid', () => ({
  loadVolumePyramid: async () => arrivals.shift()!,
}));
vi.mock('../../../../../src/services/loading/volume/fetchVolumePyramidSidecar', () => ({
  fetchVolumePyramidSidecar: async () => ({
    levelMax: [4, 3, 2, 1],
    dataBox: { dims: [48, 48, 48] },
  }),
}));
vi.mock('../../../../../src/layers/interstellarDust/volume/load/fetchDustOccupancy', () => ({
  fetchDustOccupancy: async () => ({ grid: [1, 1, 1], codes: new Uint8Array(1) }),
}));

const occupancies = vi.hoisted(() => [] as { destroy: () => void }[]);
vi.mock('../../../../../src/services/loading/volume/uploadDustOccupancy', () => ({
  uploadDustOccupancy: () => {
    const texture = { destroy: vi.fn() };
    occupancies.push(texture);
    return texture;
  },
}));

const fakeVolume = () => ({ texture: { destroy: vi.fn() }, gain: 3.82 }) as unknown as GpuVolume;

describe('createDustVolumeSlot', () => {
  // No renderer owns the texture, and WebGPU never frees one on GC: a 240 MB leak per tier switch.
  it('frees the committed volume a reload replaces, then the last one on release', async () => {
    const a = fakeVolume();
    const b = fakeVolume();
    arrivals.push(a, b);
    const slot = createDustVolumeSlot({} as GPUDevice);

    await slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 2 });
    await slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 1 });
    expect(slot.current()?.texture).toBe(b.texture);
    expect(slot.current()?.nativePeak).toBe(4);
    expect(a.texture.destroy).toHaveBeenCalledOnce();
    expect(b.texture.destroy).not.toHaveBeenCalled();
    // The occupancy texture goes with its volume.
    expect(occupancies[0]!.destroy).toHaveBeenCalledOnce();
    expect(occupancies[1]!.destroy).not.toHaveBeenCalled();

    slot.release();
    expect(b.texture.destroy).toHaveBeenCalledOnce();
    expect(occupancies[1]!.destroy).toHaveBeenCalledOnce();
    expect(a.texture.destroy).toHaveBeenCalledOnce();
  });

  // The codes are on the native peak's scale: the loader's per-tier gain would clamp every region
  // voxel denser than the base level's peak in the glow (a flat amber patch).
  it('commits the pyramid at gain 1', async () => {
    arrivals.push(fakeVolume());
    const slot = createDustVolumeSlot({} as GPUDevice);
    await slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 2 });
    expect(slot.current()?.gain).toBe(1);
  });
});
