import { describe, expect, it } from 'vitest';
import { dispatchPlaceDigVeil } from '../../../../../../../src/layers/milkyWay/field/placement/render/dispatch/dispatchPlaceDigVeil';
import { PLACE_DIG_VEIL_UNIFORMS } from '../../../../../../../src/layers/milkyWay/field/placement/render/uniforms/placeDigVeilUniforms';
import { lastWrittenField } from '../../../../../../helpers/placement/lastWrittenField';
import { readyPlacement } from '../../../../../../helpers/placement/readyPlacement';

describe('dispatchPlaceDigVeil', () => {
  it('lands each named value in its shader field, the seed as a u32 bit pattern', async () => {
    const { device, placement, pass } = await readyPlacement();
    dispatchPlaceDigVeil(pass, placement, {
      seed: -5,
      budget: {
        count: 900,
        childrenPerComplex: 3,
        complexSpread: 0.25,
        elongation: 4.5,
        coherence: 0.5,
        amplitudeBase: 0.75,
        color: [0.5, 1, 2],
        textureWeight: 0.125,
        scaleHeight: 0.375,
        sigmaMin: 0.0625,
        sigmaMax: 0.25,
      },
      reservationOffset: 77,
      generatorIsFluid: false,
      cdfRings: 512,
      cdfAz: 1536,
      cdfRMin: 0.5,
      cdfRMax: 12.5,
      warp: { warpStrength: 0.5, warpTwist: 1.5, warpStartRadius: 3.5, outerRadius: 9.5 },
      hiiCompsBuffer: {} as GPUBuffer,
    });
    const read = (field: string) =>
      lastWrittenField(device.calls, placement.resources.digParams, PLACE_DIG_VEIL_UNIFORMS, field);
    expect(read('seed')).toBe(4294967291);
    expect(read('reservationOffset')).toBe(77);
    expect(read('generatorIsFluid')).toBe(0);
    expect(read('cdfAz')).toBe(1536);
    expect(read('cdfRMax')).toBe(12.5);
    expect(read('sigmaMax')).toBe(0.25);
    expect(read('outerRadius')).toBe(9.5);
    expect(read('color')).toEqual([0.5, 1, 2]);
  });
});
