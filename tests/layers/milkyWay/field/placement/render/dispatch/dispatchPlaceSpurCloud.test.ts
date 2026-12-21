import { describe, expect, it } from 'vitest';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../../../../src/data/milkyWay/milkyWayGalaxyParams';
import { dispatchPlaceSpurCloud } from '../../../../../../../src/layers/milkyWay/field/placement/render/dispatch/dispatchPlaceSpurCloud';
import { PLACE_ARM_SPUR_CLOUD_UNIFORMS } from '../../../../../../../src/layers/milkyWay/field/placement/render/uniforms/placeArmSpurCloudUniforms';
import { DEFAULT_GALAXY_FIELD_TUNING } from '../../../../../../../src/layers/milkyWay/field/mixture/utils/galaxyFieldMixture';
import { describeGalaxy } from '../../../../../../../src/services/engine/galaxyGenerator/shared/describeGalaxy';
import { lastWrittenField } from '../../../../../../helpers/placement/lastWrittenField';
import { readyPlacement } from '../../../../../../helpers/placement/readyPlacement';

describe('dispatchPlaceSpurCloud', () => {
  it('lands the count, offset and the galaxy values in their shader fields', async () => {
    const { device, placement, pass } = await readyPlacement();
    const geometry = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
    dispatchPlaceSpurCloud(pass, placement, {
      seed: -5,
      offset: 321,
      count: 600,
      flux: 0.5,
      spurArms: geometry.arms,
      geometry,
      tuning: DEFAULT_GALAXY_FIELD_TUNING,
      fieldCompsBuffer: {} as GPUBuffer,
    });
    const read = (field: string) =>
      lastWrittenField(
        device.calls,
        placement.resources.spurParams,
        PLACE_ARM_SPUR_CLOUD_UNIFORMS,
        field,
      );
    expect(read('seed')).toBe(4294967291);
    expect(read('count')).toBe(600);
    expect(read('reservationOffset')).toBe(321);
    expect(read('spurCount')).toBe(geometry.arms.length);
    expect(read('spurFlux')).toBe(0.5);
    expect(read('diskHeight')).toBe(Math.fround(geometry.diskHeight));
    expect(read('outerRadius')).toBe(Math.fround(geometry.outerRadius));
    expect(read('weightSum')).toBeGreaterThan(0);
  });
});
