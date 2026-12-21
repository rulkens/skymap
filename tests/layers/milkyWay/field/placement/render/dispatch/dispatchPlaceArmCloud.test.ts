import { describe, expect, it } from 'vitest';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../../../../src/data/milkyWay/milkyWayGalaxyParams';
import { dispatchPlaceArmCloud } from '../../../../../../../src/layers/milkyWay/field/placement/render/dispatch/dispatchPlaceArmCloud';
import { PLACE_ARM_CLOUD_UNIFORMS } from '../../../../../../../src/layers/milkyWay/field/placement/render/uniforms/placeArmCloudUniforms';
import { DEFAULT_GALAXY_FIELD_TUNING } from '../../../../../../../src/layers/milkyWay/field/mixture/utils/galaxyFieldMixture';
import { describeGalaxy } from '../../../../../../../src/services/engine/galaxyGenerator/shared/describeGalaxy';
import { lastWrittenField } from '../../../../../../helpers/placement/lastWrittenField';
import { readyPlacement } from '../../../../../../helpers/placement/readyPlacement';

describe('dispatchPlaceArmCloud', () => {
  it('lands the count, offset and the galaxy values in their shader fields', async () => {
    const { device, placement, pass } = await readyPlacement();
    const geometry = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
    dispatchPlaceArmCloud(pass, placement, {
      seed: -5,
      offset: 123,
      count: 800,
      flux: 0.25,
      geometry,
      tuning: DEFAULT_GALAXY_FIELD_TUNING,
      orientationTexture: { createView: () => ({}) } as unknown as GPUTexture,
      fieldCompsBuffer: {} as GPUBuffer,
    });
    const read = (field: string) =>
      lastWrittenField(
        device.calls,
        placement.resources.armParams,
        PLACE_ARM_CLOUD_UNIFORMS,
        field,
      );
    expect(read('seed')).toBe(4294967291);
    expect(read('count')).toBe(800);
    expect(read('reservationOffset')).toBe(123);
    expect(read('armCount')).toBe(geometry.arms.length);
    expect(read('cloudFlux')).toBe(0.25);
    expect(read('outerRadius')).toBe(Math.fround(geometry.outerRadius));
    expect(read('armFullRadius')).toBe(Math.fround(geometry.armFullRadius));
    const sigmas = read('discSigmaR') as number[];
    expect(sigmas[1]! / sigmas[0]!).toBeGreaterThan(1);
    expect(read('armWeightSum')).toBeGreaterThan(0);
  });
});
