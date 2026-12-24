/**
 * bodyGlintsOf — a body's glint is a star of the same apparent magnitude, and it hands over to
 * the drawn body with no diameter showing neither.
 */

import { describe, it, expect } from 'vitest';

import { bodyGlintsOf } from '../../../src/utils/scene/bodyGlintsOf';
import { sphereApparentMagnitude } from '../../../src/utils/photometry/sphereApparentMagnitude';
import { bodyApparentDiameterPx } from '../../../src/utils/scene/bodyApparentDiameterPx';
import { isBodyResolved } from '../../../src/utils/scene/isBodyResolved';
import { D_REF_MPC, MIN_D2_MPC2 } from '../../../src/data/rendering/starPointDistance.constants';
import {
  STAR_GLOW_MIN_PX,
  STAR_SIZE_REF_PX,
} from '../../../src/data/rendering/starCullSlack.constants';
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

const glintsAt = (camPosMpc: Vec3, sizePx: number) =>
  bodyGlintsOf([BODY], {
    states: STATES,
    camPosMpc,
    pxPerRad: PX_PER_RAD,
    backdropFade: 1,
    sizePx,
  });

describe('bodyGlintsOf', () => {
  it('hands the star shader the apparent flux of the body’s magnitude, in its hue', () => {
    const camPosMpc = cameraAtDiameter(1);
    const magnitude = sphereApparentMagnitude({
      geometricAlbedo: 0.5,
      radiusM: RADIUS_M,
      positionMpc: POSITION,
      camPosMpc,
    });
    const [glint] = glintsAt(camPosMpc, STAR_SIZE_REF_PX);

    // bodies/starPoints/vertex.wesl's own flux line: a star at 10 pc has fluxApp 10^(-0.4 M).
    const p = glint!.positionMpc;
    const fluxApp =
      (10 ** (-0.4 * glint!.absMag) * D_REF_MPC ** 2) /
      Math.max(p[0] ** 2 + p[1] ** 2 + p[2] ** 2, MIN_D2_MPC2);
    expect(-2.5 * Math.log10(fluxApp)).toBeCloseTo(magnitude, 9);
    expect(glint!.color).toEqual([1, 0.5, 0.25]);
  });

  it.each([2.5, 4.7, 10])('leaves no gap on approach (star size %s px)', (sizePx) => {
    const dotPx = (2 * STAR_GLOW_MIN_PX * sizePx) / STAR_SIZE_REF_PX;
    const coveredAtPx = Math.max(dotPx, BODY.resolvePx);
    let previous = 1;
    for (let px = 0.5; px <= 30; px += 0.05) {
      const camPosMpc = cameraAtDiameter(px);
      const strength = glintsAt(camPosMpc, sizePx)[0]?.color[0] ?? 0;
      const resolved = isBodyResolved({ body: BODY, positionMpc: POSITION }, camPosMpc, PX_PER_RAD);

      if (!resolved) expect(strength, `${px} px`).toBeCloseTo(1, 9);
      expect(strength, `${px} px`).toBeLessThanOrEqual(previous + 1e-9);
      if (px > coveredAtPx + 1e-6) expect(strength, `${px} px`).toBe(0);
      if (coveredAtPx > BODY.resolvePx && px <= (BODY.resolvePx + coveredAtPx) / 2)
        expect(strength, `${px} px`).toBeGreaterThanOrEqual(0.49);
      previous = strength;
    }
  });
});
