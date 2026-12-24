/** A roster past the capacity throws at draw time, on whichever frame first shows it whole. */

import { describe, it, expect } from 'vitest';

import { STAR_POINT_CAPACITY } from '../../../../../../src/services/gpu/renderers/starPoints/data/starPointCapacity.constants';
import { SEEDED_STAR_CATALOGS } from '../../../../../../src/layers/starCatalog/seededStars/data/seededStarCatalogs';
import { APP_BODY_REGISTRY } from '../../../../../../src/compositions/appBodies';

describe('STAR_POINT_CAPACITY', () => {
  it('holds the whole seeded star roster, and every scene body', () => {
    expect(Object.values(SEEDED_STAR_CATALOGS).flat().length).toBeLessThanOrEqual(
      STAR_POINT_CAPACITY,
    );
    expect(APP_BODY_REGISTRY.length).toBeLessThanOrEqual(STAR_POINT_CAPACITY);
  });
});
