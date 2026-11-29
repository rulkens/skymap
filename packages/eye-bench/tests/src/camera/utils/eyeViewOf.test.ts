/** The lens-shifted view: the eye centres in what the panel leaves free, and the pick un-projects
 * the pixel the draw projects a point to. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { coverShiftNdc } from '../../../../../../src/services/engine/camera/lens/utils/coverShiftNdc';
import { freeRectPx } from '../../../../src/anatomy/utils/freeRectPx';
import { projectToPx } from '../../../../src/anatomy/utils/projectToPx';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { eyeViewOf } from '../../../../src/camera/utils/eyeViewOf';
import { EYE_CENTRE_MM } from '../../../../src/data/eyeBench.constants';
import { cameraOf } from '../../../../src/params/utils/cameraOf';
import { defaultParamValues } from '../../../../src/params/utils/defaultParamValues';
import { rayThroughPx } from '../../../../src/utils/pick/rayThroughPx';

const CSS: [number, number] = [1600, 900];
const PX_SCALE = 2;
const PANEL = { top: 0, right: 0, bottom: 0, left: 340 };
const view = eyeViewOf(
  bodyFixedOf(cameraOf(defaultParamValues())),
  2,
  CSS[0] / CSS[1],
  coverShiftNdc(PANEL, CSS),
);

describe('eyeViewOf with the panel shift', () => {
  it('draws the eye centre at the centre of the labels’ free rectangle', () => {
    const [w, h] = [CSS[0] * PX_SCALE, CSS[1] * PX_SCALE];
    const free = freeRectPx(PANEL, w, h, PX_SCALE);
    expect(free.x0).toBe(680);
    const centre = projectToPx(view.viewProj, EYE_CENTRE_MM, w, h)!;
    expect(centre[0]).toBeCloseTo((free.x0 + free.x1) / 2, 1);
    expect(centre[1]).toBeCloseTo((free.y0 + free.y1) / 2, 1);
  });

  it('casts the pick ray through the point drawn at the clicked pixel', () => {
    const point: Vec3 = [4, -3, -18];
    const [x, y] = projectToPx(view.viewProj, point, CSS[0], CSS[1])!;
    const { origin, dir } = rayThroughPx(view, x, y, CSS[0], CSS[1]);
    const rel = [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]];
    const along = rel[0]! * dir[0] + rel[1]! * dir[1] + rel[2]! * dir[2];
    const miss = Math.hypot(
      rel[0]! - along * dir[0],
      rel[1]! - along * dir[1],
      rel[2]! - along * dir[2],
    );
    expect(miss).toBeLessThan(1e-3);
  });
});
