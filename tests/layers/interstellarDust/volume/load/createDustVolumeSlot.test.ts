/** createDustVolumeSlot — the slot owns the pyramid: a tier switch or a release frees the old one. */

import { describe, expect, it, vi } from 'vitest';

import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';
import { createDustVolumeSlot } from '../../../../../src/layers/interstellarDust/volume/load/createDustVolumeSlot';

const arrivals = vi.hoisted(() => [] as GpuVolume[]);
const sidecar = vi.hoisted(() => ({ codeCurve: 'cbrt' }));
vi.mock('../../../../../src/services/loading/volume/loadVolumePyramid', () => ({
  loadVolumePyramid: async () => arrivals.shift()!,
}));
vi.mock('../../../../../src/services/loading/volume/fetchVolumePyramidSidecar', () => ({
  fetchVolumePyramidSidecar: async () => ({
    levelMax: [8, 3, 2, 1],
    codeTop: 4,
    codeCurve: sidecar.codeCurve,
  }),
}));

const fakeVolume = () => ({ texture: { destroy: vi.fn() }, gain: 3.82 }) as unknown as GpuVolume;

describe('createDustVolumeSlot', () => {
  // No renderer owns the texture, and WebGPU never frees one on GC: a 240 MB leak per tier switch.
  // The glow borrows each commit: a missed one draws a freed texture after a tier switch.
  it('frees the committed volume a reload replaces, then the last one on release', async () => {
    const a = fakeVolume();
    const b = fakeVolume();
    arrivals.push(a, b);
    const onCommit = vi.fn();
    const slot = createDustVolumeSlot({} as GPUDevice, onCommit);

    await slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 2 });
    await slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 1 });
    expect(slot.current()?.texture).toBe(b.texture);
    expect(slot.current()?.codeTop).toBe(4);
    expect(onCommit.mock.calls.map(([volume]) => volume.texture)).toEqual([a.texture, b.texture]);
    expect(a.texture.destroy).toHaveBeenCalledOnce();
    expect(b.texture.destroy).not.toHaveBeenCalled();

    slot.release();
    expect(b.texture.destroy).toHaveBeenCalledOnce();
    expect(a.texture.destroy).toHaveBeenCalledOnce();
  });

  // The codes are on the native peak's scale: the loader's per-tier gain would clamp every region
  // voxel denser than the base level's peak in the glow (a flat amber patch).
  it('commits the pyramid at gain 1', async () => {
    arrivals.push(fakeVolume());
    const slot = createDustVolumeSlot({} as GPUDevice, () => {});
    await slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 2 });
    expect(slot.current()?.gain).toBe(1);
  });

  // The march decodes cube-root codes only: a log1p bake would read every density wrong, silently.
  it('refuses a pyramid whose sidecar names another code curve, before loading it', async () => {
    sidecar.codeCurve = 'log1p';
    const volume = fakeVolume();
    arrivals.push(volume);
    const slot = createDustVolumeSlot({} as GPUDevice, () => {});
    vi.useFakeTimers();
    const loading = slot.load({ binBaseName: 'edenhofer-dust', baseLevel: 2 });
    await vi.runAllTimersAsync(); // the retry policy's backoff
    await loading;
    vi.useRealTimers();
    expect(slot.state().kind).toBe('error');
    expect(arrivals).toEqual([volume]);
    sidecar.codeCurve = 'cbrt';
  });
});
