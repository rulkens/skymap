/**
 * bodyGlintsOf — a small body's glint is a soft dot in the body's hue: as bright as a star of
 * its magnitude until it levels off, and as much light as the disc where the disc takes over.
 */

import { describe, it, expect } from 'vitest';

import { bodyGlintsOf } from '../../../src/utils/scene/bodyGlintsOf';
import { sphereApparentMagnitude } from '../../../src/utils/photometry/sphereApparentMagnitude';
import { bodyApparentDiameterPx } from '../../../src/utils/scene/bodyApparentDiameterPx';
import { BODY_AMBIENT_LIGHT } from '../../../src/data/bodies/bodyAmbientLight';
import { GLINT_CORE_LIMIT } from '../../../src/data/rendering/glintCoreLimit.constants';
import { SCALE_UNITS } from '../../../src/data/scaleUnits';
import type { PlanetBody } from '../../../src/@types/scene/PlanetBody';
import type { BodyState } from '../../../src/@types/scene/BodyState';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';

const PX_PER_RAD = 1200;
const POSITION: Vec3 = [1e9 * SCALE_UNITS.KM_TO_MPC, 0, 0];
const RADIUS_M = 6e7;

const BODY: PlanetBody = {
  id: asSceneBodyId('saturn'),
  label: 'saturn',
  captionKind: 'planet',
  surface: { datumRadiusM: RADIUS_M, reliefM: [0, 0] },
  albedo: [0.8, 0.4, 0.2],
  geometricAlbedo: 0.5,
  resolvePx: 3,
};
const STATES = new Map([['saturn', { positionMpc: POSITION } as BodyState]]);

/** A camera on the Sun's side of the body (full phase) where it subtends `px`. */
function cameraAtDiameter(px: number): Vec3 {
  const oneMpcAway = bodyApparentDiameterPx({
    positionMpc: [1, 0, 0],
    radiusM: RADIUS_M,
    camPosMpc: [0, 0, 0],
    pxPerRad: PX_PER_RAD,
  });
  return [POSITION[0] - oneMpcAway / px, 0, 0];
}

/** The dot's centre value per channel, as `bodyGlint/vertex.wesl` premultiplies it. */
function coreAt(px: number, starPeakPerFlux: number) {
  const [glint] = bodyGlintsOf([BODY], {
    states: STATES,
    camPosMpc: cameraAtDiameter(px),
    pxPerRad: PX_PER_RAD,
    backdropFade: 1,
    starPeakPerFlux,
  });
  return {
    core: glint!.color.map((c) => c * glint!.brightness),
    radiusPx: 2 + 6 * glint!.brightness,
  };
}

const flux = (px: number) =>
  10 **
  (-0.4 *
    sphereApparentMagnitude({
      geometricAlbedo: 0.5,
      radiusM: RADIUS_M,
      positionMpc: POSITION,
      camPosMpc: cameraAtDiameter(px),
    }));

describe('bodyGlintsOf', () => {
  it('gives a faint body the core of an equally bright star, in the body’s hue', () => {
    const starPeakPerFlux = 0.001 / flux(0.3);
    const { core } = coreAt(0.3, starPeakPerFlux);

    expect(core[0]).toBeCloseTo(0.001, 5);
    expect(core[1]! / core[0]!).toBeCloseTo(0.5, 9);
    expect(core[2]! / core[0]!).toBeCloseTo(0.25, 9);
  });

  it('levels a bright body off at the limit', () => {
    expect(coreAt(0.3, 1e30).core[0]).toBeCloseTo(GLINT_CORE_LIMIT, 9);
  });

  it('carries the disc’s light where the disc takes over', () => {
    const { core, radiusPx } = coreAt(BODY.resolvePx - 1e-6, 1e30);
    // Integral of `bodyGlint/fragment.wesl`'s exp(-4 r²) over the quad's inscribed disc.
    const dotLight = core[0]! * ((Math.PI * radiusPx ** 2) / 4) * (1 - Math.exp(-4));
    // texturedBody's lit Lambert disc at full phase: (1 - ambient) * 2/3 + ambient.
    const discShade = (1 - BODY_AMBIENT_LIGHT) * (2 / 3) + BODY_AMBIENT_LIGHT;
    const discLight = 0.8 * discShade * ((Math.PI * BODY.resolvePx ** 2) / 4);

    expect(dotLight / discLight).toBeGreaterThan(0.95);
    expect(dotLight / discLight).toBeLessThan(1.05);
  });
});
