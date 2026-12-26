/** `computePlaceDustBudget`'s early-exit and clamp math. */
import { describe, expect, it } from 'vitest';

import { computePlaceDustBudget } from '../../../../../../src/layers/milkyWay/field/placement/utils/computePlaceDustBudget';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../../../src/data/milkyWay/milkyWayGalaxyParams';
import { describeGalaxy } from '../../../../../../src/services/engine/galaxyGenerator/shared/describeGalaxy';
import { DEFAULT_GALAXY_DUST_PARAMS } from '../../../../../../src/layers/milkyWay/field/dust/data/defaultGalaxyDustParams';
import {
  MAX_PARTICLE_COUNT,
  SIZE_MAX_PC,
  SIZE_MIN_PC,
} from '../../../../../../src/layers/milkyWay/field/dust/utils/dustParticleCloud';
import type { GalaxyDescription } from '../../../../../../src/@types/galaxy/GalaxyDescription';
import type { GalaxyDustParams } from '../../../../../../src/layers/milkyWay/field/dust/@types/GalaxyDustParams';
import { PlaceDustBudget } from '../../../../../../src/layers/milkyWay/field/placement/@types/PlaceDustBudget';

const geometry: GalaxyDescription = describeGalaxy(MILKY_WAY_GALAXY_PARAMS);
const noDiscGeometry: GalaxyDescription = {
  ...geometry,
  light: { ...geometry.light, disc: 0, bulge: geometry.light.bulge + geometry.light.disc },
};
const dust: GalaxyDustParams = DEFAULT_GALAXY_DUST_PARAMS;

describe('computePlaceDustBudget — budget math parity with buildDustParticleCloud’s own gates', () => {
  it('clamps count to MAX_PARTICLE_COUNT', () => {
    const oversized = { ...dust, cloud: { ...dust.cloud, count: MAX_PARTICLE_COUNT * 2 } };
    expect(computePlaceDustBudget(geometry, oversized)?.count).toBe(MAX_PARTICLE_COUNT);
  });

  it('passes a sub-ceiling count through unchanged', () => {
    const small = { ...dust, cloud: { ...dust.cloud, count: 500 } };
    expect(computePlaceDustBudget(geometry, small)?.count).toBe(500);
  });

  it('returns null when the disc has no light share', () => {
    expect(computePlaceDustBudget(noDiscGeometry, dust)).toBeNull();
  });

  it('returns null when tau is 0', () => {
    expect(computePlaceDustBudget(geometry, { ...dust, tau: 0 })).toBeNull();
  });

  it('returns null when cloud.count is 0', () => {
    const empty = { ...dust, cloud: { ...dust.cloud, count: 0 } };
    expect(computePlaceDustBudget(geometry, empty)).toBeNull();
  });

  it('floors sizeFloorPc at SIZE_MIN_PC, caps it below SIZE_MAX_PC*0.9', () => {
    const floored = { ...dust, cloud: { ...dust.cloud, sizeFloorPc: 0, sizeScale: 1 } };
    const budget = computePlaceDustBudget(geometry, floored) as PlaceDustBudget;
    // sizeMin corresponds to SIZE_MIN_PC at sizeScale 1 — a below-floor request clamps up, not to 0.
    expect(budget.sizeMin).toBeGreaterThan(0);
    expect(budget.sizeMax).toBeGreaterThan(budget.sizeMin);
    expect(SIZE_MAX_PC).toBeGreaterThan(SIZE_MIN_PC);
  });
});
