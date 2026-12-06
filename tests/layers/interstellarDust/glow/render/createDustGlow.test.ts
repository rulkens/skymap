import { describe, expect, it, vi } from 'vitest';

import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';
import type { FadeUniformsBgl } from '../../../../../src/@types/rendering/FadeUniformsBgl';
import type { DustVolume } from '../../../../../src/layers/interstellarDust/volume/@types/DustVolume';
import { volumePyramidPlacement } from '../../../../../src/utils/volume/volumePyramidPlacement';

const borrow = vi.fn();
vi.mock('../../../../../src/services/gpu/renderers/volumeField/volumeFieldRenderer', () => ({
  createVolumeFieldRenderer: () => ({ borrow, destroy: () => {} }),
}));
vi.mock('../../../../../src/services/gpu/passes/additiveUpsample', () => ({
  createAdditiveUpsample: () => ({ destroy: () => {} }),
}));

const { createDustGlow } =
  await import('../../../../../src/layers/interstellarDust/glow/render/createDustGlow');

// The shipped edenhofer-dust sidecar's peaks: 2 pc native, then the 4, 8 and 16 pc block means.
const LEVEL_MAX = [
  0.20548726618289948, 0.1086391806602478, 0.05014016479253769, 0.016236839815974236,
] as const;

describe('createDustGlow', () => {
  it.each([1, 2] as const)('never clamps a detail-region sample on base level %i', (baseLevel) => {
    const placement = volumePyramidPlacement(
      {
        gridDims: [1248, 1248, 1248],
        unit: 'pc',
        voxelSize: 2,
        origin: [-1248, -1248, -1248],
        frame: 'galactic',
        dataBox: { originVox: [0, 0, 0], dims: [1248, 1248, 1248] },
        levelMax: LEVEL_MAX,
      },
      baseLevel,
    );
    const volume: DustVolume = { texture: {} as GPUTexture, ...placement, levelMax: LEVEL_MAX };
    createDustGlow({} as GPUDevice, {} as FadeUniformsBgl, {} as GPUTexture).bind(volume);
    // Every level's codes are written against the native peak, so the region's top code is 1;
    // the march reads min(code · gain, 1), and a gain above 1 flattens the densest cores.
    const borrowed = borrow.mock.lastCall![1] as GpuVolume;
    expect(borrowed.gain).toBeLessThanOrEqual(1);
    expect(borrowed.texture).toBe(volume.texture);
  });
});
