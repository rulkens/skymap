/**
 * sphereApparentMagnitude — the planets' magnitudes on 2026-12-23 18:00 UTC against JPL
 * Horizons (quantity 9, geocentre), plus the two laws that fix it: inverse square, and phase.
 */

import { describe, it, expect } from 'vitest';

import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';
import { sphereApparentMagnitude } from '../../../src/utils/photometry/sphereApparentMagnitude';
import { bodyGeometricAlbedo } from '../../../src/utils/scene/bodyGeometricAlbedo';
import { bodyFootprintRadiusM } from '../../../src/utils/scene/bodyFootprintRadiusM';
import { deriveBodyStates } from '../../../src/services/engine/frame/deriveBodyStates';
import { unixMsToJulianDays } from '../../../src/utils/time/unixMsToJulianDays';
import { SCENE_PLANETS } from '../../../src/data/bodies/scenePlanets';
import { SCALE_UNITS } from '../../../src/data/scaleUnits';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

const AU = SCALE_UNITS.AU_TO_MPC;
const STATES = deriveBodyStates(unixMsToJulianDays(Date.parse('2026-12-23T18:00:00Z')));

/** Horizons is V, the app's magnitudes Gaia G, and Mars' phase curve falls faster than Lambert's. */
const TOLERANCE_MAG = 0.65;
const HORIZONS = {
  venus: -4.656,
  mars: 0.047,
  jupiter: -2.353,
  saturn: 0.704,
  uranus: 5.613,
  neptune: 7.752,
};

describe('sphereApparentMagnitude', () => {
  it.each(Object.entries(HORIZONS))('%s matches the published magnitude', (id, published) => {
    const body = SCENE_PLANETS.find((b) => b.id === id)!;
    const magnitude = sphereApparentMagnitude({
      geometricAlbedo: bodyGeometricAlbedo(body),
      radiusM: bodyFootprintRadiusM(body),
      positionMpc: STATES.get(body.id)!.positionMpc,
      camPosMpc: STATES.get(asSceneBodyId('earth'))!.positionMpc,
    });
    expect(Math.abs(magnitude - published), `${id}: ${magnitude}`).toBeLessThan(TOLERANCE_MAG);
  });

  const SPHERE = { geometricAlbedo: 0.5, radiusM: 1e6 };
  const at = (positionAu: Vec3, camAu: Vec3): number =>
    sphereApparentMagnitude({
      ...SPHERE,
      positionMpc: [positionAu[0] * AU, positionAu[1] * AU, positionAu[2] * AU],
      camPosMpc: [camAu[0] * AU, camAu[1] * AU, camAu[2] * AU],
    });
  const TWICE_AS_FAR = 5 * Math.log10(2);

  it('dims by the inverse square of the camera distance, and of the Sun distance', () => {
    expect(at([2, 0, 0], [0, 0, 0]) - at([2, 0, 0], [1, 0, 0])).toBeCloseTo(TWICE_AS_FAR, 9);
    expect(at([2, 0, 0], [1, 0, 0]) - at([1, 0, 0], [0, 0, 0])).toBeCloseTo(TWICE_AS_FAR, 9);
  });

  it('follows a Lambert sphere from full through half to new', () => {
    const full = at([1, 0, 0], [0, 0, 0]);
    const half = at([1, 0, 0], [1, 1, 0]);
    expect(half - full).toBeCloseTo(2.5 * Math.log10(Math.PI), 9);
    expect(at([1, 0, 0], [2, 0, 0])).toBeGreaterThan(30);
  });
});
