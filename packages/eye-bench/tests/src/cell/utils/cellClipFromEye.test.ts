/** The chain's folded view puts a cell point on the pixel, and at the depth, where the eye's own view
 * draws that point's eye-frame place, so the cell sits in the eye and composites with it; the
 * camera the ganglion turntable holds 30 µm off looks straight at its pivot in the nucleus. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { GANGLION_PIVOT_CELL_UM } from '../../../../src/camera/data/ganglionPivotCellUm.constant';
import { EYE_FROM_CELL } from '../../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { cellClipFromEye } from '../../../../src/cell/utils/cellClipFromEye';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { eyeViewOf } from '../../../../src/camera/utils/eyeViewOf';
import { siteNearCapMm } from '../../../../src/camera/utils/siteNearCapMm';
import { cameraOf } from '../../../../src/params/utils/cameraOf';
import { parseParamsUrl } from '../../../../src/params/utils/parseParamsUrl';
import { sitesOf } from '../../../../src/params/utils/sitesOf';

const ASPECT = 16 / 9;
const SHIFT = [0.2, 0] as const;

const ndcOf = (m: ArrayLike<number>, p: Readonly<Vec3>): Vec3 => {
  const c = [0, 1, 2, 3].map(
    (r) => m[r]! * p[0] + m[4 + r]! * p[1] + m[8 + r]! * p[2] + m[12 + r]!,
  );
  return [c[0]! / c[3]!, c[1]! / c[3]!, c[2]! / c[3]!];
};
const eyeMmOf = (p: Readonly<Vec3>): Vec3 =>
  EYE_FROM_CELL.map((row) => row[0] * p[0] + row[1] * p[1] + row[2] * p[2] + row[3]) as Vec3;

describe('cellClipFromEye', () => {
  it.each([
    ['the ganglion turntable at its 30 µm standoff', '?cells=1&site=ganglion&range=0.03'],
    ['the fovea turntable', '?cells=1&site=fovea&range=2.8&heading=40&elev=60'],
    ['the whole eye', '?cells=1&yaw=30&pitch=10'],
  ])('draws a cell point where the eye view draws its place: %s', (_, search) => {
    const values = parseParamsUrl(search);
    const camera = cameraOf(values);
    const arm = bodyFixedOf(camera);
    const nearCap = siteNearCapMm(camera, sitesOf(values));
    const eye = eyeViewOf(arm, 2, ASPECT, SHIFT, nearCap).viewProj;
    const clip = cellClipFromEye(arm, ASPECT, SHIFT, nearCap, EYE_FROM_CELL);
    for (const p of [
      [0, 0, 0],
      [8, -3, 5],
      [-300, -150, 20],
    ] as Vec3[]) {
      const [a, b] = [ndcOf(clip, p), ndcOf(eye, eyeMmOf(p))];
      // The eye's f32 view carries ~2 nm at 23 mm: at 30 µm under a thousandth of the screen, and
      // in depth (whose slope is steepest by the near plane, 15 µm off) under 1e-4.
      expect(Math.abs(a[0] - b[0])).toBeLessThan(1e-3);
      expect(Math.abs(a[1] - b[1])).toBeLessThan(1e-3);
      expect(Math.abs(a[2] - b[2])).toBeLessThan(1e-4);
    }
  });

  it('looks at its pivot from the ganglion turntable, inside the near plane it allows', () => {
    const values = parseParamsUrl('?cells=1&site=ganglion&range=0.03');
    const camera = cameraOf(values);
    expect(siteNearCapMm(camera, sitesOf(values))).toBeCloseTo(0.015, 9);
    const centre = ndcOf(
      cellClipFromEye(
        bodyFixedOf(camera),
        ASPECT,
        [0, 0],
        siteNearCapMm(camera, sitesOf(values)),
        EYE_FROM_CELL,
      ),
      GANGLION_PIVOT_CELL_UM,
    );
    // The f32 matrix rounds its entries: ~1e-8 of the screen, a pivot µm off the cell origin.
    expect(centre[0]).toBeCloseTo(0, 7);
    expect(centre[1]).toBeCloseTo(0, 7);
    expect(centre[2]).toBeGreaterThan(0);
    expect(centre[2]).toBeLessThan(1);
  });
});
