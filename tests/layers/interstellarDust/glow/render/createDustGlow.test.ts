/** createDustGlow — the glow stretches the dust's populated range over the contrast window. */

import { describe, expect, it, vi } from 'vitest';

import type { DustVolume } from '../../../../../src/layers/interstellarDust/volume/@types/DustVolume';
import type { FadeUniformsBgl } from '../../../../../src/@types/rendering/FadeUniformsBgl';
import { EDENHOFER_DUST_ENTRY } from '../../../../../src/layers/interstellarDust/sources/edenhofer-dust';
import { createDustGlow } from '../../../../../src/layers/interstellarDust/glow/render/createDustGlow';

const borrow = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/services/gpu/renderers/volumeField/volumeFieldRenderer', () => ({
  createVolumeFieldRenderer: () => ({ borrow }),
}));
vi.mock('../../../../../src/services/gpu/passes/additiveUpsample', () => ({
  createAdditiveUpsample: () => ({}),
}));

describe('createDustGlow', () => {
  it('binds the pyramid with a gain that maps the look window ceiling to 1', () => {
    const volume = { texture: {}, gain: 1, codeTop: 0.2 } as unknown as DustVolume;
    createDustGlow({} as GPUDevice, {} as FadeUniformsBgl, {} as GPUTexture).bind(volume);

    const [, bound] = borrow.mock.calls[0]!;
    expect(bound.texture).toBe(volume.texture);
    expect(bound.gain).toBeCloseTo(1 / EDENHOFER_DUST_ENTRY.valueCeiling);
    // The extinction reads the slot's own volume, which keeps gain 1.
    expect(volume.gain).toBe(1);
  });
});
