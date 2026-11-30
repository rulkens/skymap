/** When the wheel heads into the fovea: only a view that lands on the retina by the pit, in
 * through the pupil or from inside the vitreous. */
import { describe, expect, it } from 'vitest';
import { bodyFixedOfBenchPose } from '../../../../src/camera/utils/bodyFixedOfBenchPose';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { sitePivotUnderView } from '../../../../src/camera/utils/sitePivotUnderView';

const FOVEA = siteFrameOf('fovea');
/** The orbit round a target (mm from the eye centre), from `distMm`. */
const pivotUnder = (yawDeg: number, pitchDeg: number, distMm: number, panMm = [0, 0, 0]) =>
  sitePivotUnderView(
    bodyFixedOfBenchPose({
      yawDeg,
      pitchDeg,
      rollDeg: 0,
      distMm,
      panMm: panMm as [number, number, number],
    }),
    FOVEA,
  );

describe('sitePivotUnderView on the fovea', () => {
  it('finds the pit under the default view, and the retina beside it under a slanted one', () => {
    // On the optical axis, at the depth of the pivot 0.55 mm aside: its sphere's sag there is 15 µm.
    const pit = pivotUnder(0, 0, 60)!;
    expect(pit[0]).toBe(0);
    expect(pit[1]).toBe(0);
    expect((pit[2] - FOVEA.pointRootM[2]) * 1e6).toBeCloseTo(15.35, 1);
    const beside = pivotUnder(8, 0, 60)!;
    expect(beside[0] * 1000).toBeCloseTo(-10.75 * Math.tan((8 * Math.PI) / 180), 0);
  });

  it('is not aimed past the pupil’s edge, from the side, from behind, or at the iris', () => {
    expect(pivotUnder(16, 0, 60)).toBeNull();
    expect(pivotUnder(90, 0, 40)).toBeNull();
    expect(pivotUnder(180, 0, 40)).toBeNull();
    expect(pivotUnder(0, 0, 30, [4, 0, 8])).toBeNull();
    // Beside the globe, looking at the pit through the sclera.
    expect(pivotUnder(80, 0, 14, [0, 0, -10.75])).toBeNull();
  });

  it('is aimed from inside the eye: behind the lens, and in the vitreous off the axis', () => {
    expect(pivotUnder(0, 0, 15, [0, 0, -10.75])).not.toBeNull();
    expect(pivotUnder(30, 10, 6, [0.5, 0, -10.7])).not.toBeNull();
  });
});
