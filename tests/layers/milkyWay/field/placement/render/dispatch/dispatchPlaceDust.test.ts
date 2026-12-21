import { describe, expect, it } from 'vitest';
import { dispatchPlaceDust } from '../../../../../../../src/layers/milkyWay/field/placement/render/dispatch/dispatchPlaceDust';
import { PLACE_DUST_UNIFORMS } from '../../../../../../../src/layers/milkyWay/field/placement/render/uniforms/placeDustUniforms';
import { lastWrittenField } from '../../../../../../helpers/placement/lastWrittenField';
import { readyPlacement } from '../../../../../../helpers/placement/readyPlacement';

describe('dispatchPlaceDust', () => {
  it('lands each named value in its shader field, the seed as a u32 bit pattern', async () => {
    const { device, placement, pass } = await readyPlacement();
    dispatchPlaceDust(pass, placement, {
      seed: -5,
      budget: {
        count: 6501,
        childrenPerComplex: 3,
        complexSpread: 0.25,
        elongation: 4.5,
        sigmaZComplex: 0.5,
        discWeightSum: 0.75,
        discSigmaR: [1, 2, 3, 4],
        sizeMin: 0.125,
        sizeMax: 0.5,
        extinctionRgb: [0.5, 1, 2],
        totalMass: 1,
      },
      dustOffset: 4242,
      generatorIsFluid: true,
      grid: { rings: 512, az: 1536, rMin: 0.5, rMax: 12.5 },
      warp: { warpStrength: 0.5, warpTwist: 1.5, warpStartRadius: 3.5, outerRadius: 9.5 },
      ringMeansBuffer: {} as GPUBuffer,
      ismMapTexture: { createView: () => ({}) } as unknown as GPUTexture,
      orientationTexture: { createView: () => ({}) } as unknown as GPUTexture,
      fieldCompsBuffer: {} as GPUBuffer,
    });
    const read = (field: string) =>
      lastWrittenField(device.calls, placement.resources.dustParams, PLACE_DUST_UNIFORMS, field);
    expect(read('seed')).toBe(4294967291);
    expect(read('count')).toBe(6501);
    expect(read('generatorIsFluid')).toBe(1);
    expect(read('dustOffset')).toBe(4242);
    expect(read('gridAz')).toBe(1536);
    expect(read('rMax')).toBe(12.5);
    expect(read('discSigmaR')).toEqual([1, 2, 3, 4]);
    expect(read('outerRadius')).toBe(9.5);
    expect(read('extinctionRgb')).toEqual([0.5, 1, 2]);
  });
});
