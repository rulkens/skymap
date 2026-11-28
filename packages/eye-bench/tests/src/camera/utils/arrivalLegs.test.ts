/** The generic site arrival on the fovea: it ends on the site's arrival pose, hands over without a
 * jump, and its dolly runs down the optical axis, through the pupil whatever the start. */
import { describe, expect, it } from 'vitest';
import { PUPIL_RADIUS_MIN_MM } from '../../../../../../src/layers/eye/globe/data/pupilRadiusMinMm.constant';
import { bodyFixedEyeM } from '../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import { SITE_CAMERA_ARM } from '../../../../../../src/services/engine/camera/arms/site/data/siteCameraArm';
import type { BenchCamera } from '../../../../@types/camera/BenchCamera';
import { sameView } from '../../../../src/camera/arms/utils/sameView';
import { arrivalLegs } from '../../../../src/camera/utils/arrivalLegs';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { legCameraAt } from '../../../../src/camera/utils/legCameraAt';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';

const FOVEA = siteFrameOf('fovea');
const FOV = (30 * Math.PI) / 180;
const body = (yawDeg: number, pitchDeg: number, distMm: number): BenchCamera => ({
  arm: 'body',
  pose: { yawDeg, pitchDeg, distMm, panMm: [4, -3, 2] },
});

describe('arrivalLegs', () => {
  it.each([body(0, 0, 60), body(120, 30, 40), body(-170, -60, 150)])(
    'orbits to straight above the fovea, hands over in place and dollies down the axis',
    (start) => {
      const legs = arrivalLegs(start, FOVEA, FOV);
      expect(legs.map((leg) => leg.arm)).toEqual(['body', 'site']);
      const [orbit, dolly] = legs as [(typeof legs)[0], Extract<(typeof legs)[0], { arm: 'site' }>];
      expect(sameView(bodyFixedOf(legCameraAt(orbit, 0)), bodyFixedOf(start))).toBe(true);
      expect(sameView(bodyFixedOf(legCameraAt(orbit, 1)), bodyFixedOf(legCameraAt(dolly, 0)))).toBe(
        true,
      );
      expect(dolly.to).toMatchObject({
        elevationRad: SITE_CAMERA_ARM.elevationCeilRad,
        rangeM: expect.closeTo(2.8e-3, 4),
      });
      for (let t = 0; t <= 1; t += 1 / 64) {
        const [x, y] = bodyFixedEyeM(bodyFixedOf(legCameraAt(dolly, t))).map((m) => m * 1000);
        expect(Math.hypot(x!, y!)).toBeLessThan(PUPIL_RADIUS_MIN_MM);
      }
    },
  );
});
