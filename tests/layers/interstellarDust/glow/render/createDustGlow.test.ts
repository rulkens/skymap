/** createDustGlow — the glow stretches the dust's populated range over the contrast window. */

import { describe, expect, it, vi } from 'vitest';

import type { DustVolume } from '../../../../../src/layers/interstellarDust/volume/@types/DustVolume';
import type { FadeUniformsBgl } from '../../../../../src/@types/rendering/FadeUniformsBgl';
import { createDustGlow } from '../../../../../src/layers/interstellarDust/glow/render/createDustGlow';

const borrow = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/services/gpu/renderers/volumeField/volumeFieldRenderer', () => ({
  createVolumeFieldRenderer: () => ({ borrow }),
}));
vi.mock('../../../../../src/services/gpu/passes/additiveUpsample', () => ({
  createAdditiveUpsample: () => ({}),
}));

// r8 codes of the 2 pc bake's non-empty voxels: 1 is the median, 7 the 99th percentile, 13 the
// 99.9th (the 4 and 8 pc levels match).
const t = (code: number) => code / 255;

describe('createDustGlow', () => {
  // At gain 1 these all sit under t 0.06, so contrast 1.05 already cut the whole map: the slider
  // flipped the glow off instead of thinning it.
  it('binds the pyramid with a gain that spreads the populated codes over the window', () => {
    const volume = { texture: {}, gain: 1, nativePeak: 0.2 } as unknown as DustVolume;
    createDustGlow({} as GPUDevice, {} as FadeUniformsBgl, {} as GPUTexture).bind(volume);

    const [, bound] = borrow.mock.calls[0]!;
    const windowT = (code: number) => Math.min(t(code) * bound.gain, 1);
    expect(bound.texture).toBe(volume.texture);
    expect(windowT(13)).toBe(1);
    // Contrast 2's deadband is 0.5: it cuts the median voxel and keeps the top percent.
    expect(windowT(1)).toBeLessThan(0.5);
    expect(windowT(7)).toBeGreaterThan(0.5);
    // The extinction reads the slot's own volume, which keeps gain 1.
    expect(volume.gain).toBe(1);
  });
});
