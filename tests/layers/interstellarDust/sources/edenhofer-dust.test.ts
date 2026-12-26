import { fake } from '../../../helpers/fake';
/** The dust look the owner ruled on the cube-root bake: the uniforms the glow and density views send. */
import { describe, expect, it } from 'vitest';

import { dustGlowVolume } from '../../../../src/layers/interstellarDust/glow/present/dustGlowVolume';
import { EDENHOFER_DUST_ENTRY } from '../../../../src/layers/interstellarDust/sources/edenhofer-dust';
import { initialState } from '../../../../src/layers/interstellarDust/state/interstellarDust/initialState';
import type { DustVolume } from '../../../../src/layers/interstellarDust/volume/@types/DustVolume';

describe('dust look on the cube-root bake', () => {
  it('stretches the codes by 1 / 0.36 and trims the window at 0.31', () => {
    expect(dustGlowVolume(fake<DustVolume>({ gain: 1 })).gain).toBeCloseTo(1 / 0.36, 10);
    expect(EDENHOFER_DUST_ENTRY.trim).toBe(0.31);
  });

  it.each(['glow', 'density'] as const)('%s view starts at the ruled look', (view) => {
    expect(initialState[view]).toMatchObject({
      contrast: 1,
      densityScale: 3.5,
      trim: 0.31,
      exposure: 2,
    });
  });
});
