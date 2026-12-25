import { fake } from '../../../../helpers/fake';
/** dustGlowVolume: the glow's pyramid copy is stretched over the contrast window, the slot's stays at gain 1. */
import { describe, expect, it } from 'vitest';

import { dustGlowVolume } from '../../../../../src/layers/interstellarDust/glow/present/dustGlowVolume';
import { EDENHOFER_DUST_ENTRY } from '../../../../../src/layers/interstellarDust/sources/edenhofer-dust';
import type { DustVolume } from '../../../../../src/layers/interstellarDust/volume/@types/DustVolume';

describe('dustGlowVolume', () => {
  it('divides the gain by the populated range ceiling and leaves the slot volume alone', () => {
    const slot = fake<DustVolume>({ gain: 1, codeTop: 5 });
    const glow = dustGlowVolume(slot);
    expect(glow.gain).toBe(1 / EDENHOFER_DUST_ENTRY.valueCeiling);
    expect(slot.gain).toBe(1);
  });
});
