/**
 * effectiveTilt — exercises the pure placement-math for the tilt (PA /
 * axis ratio) a famous-galaxy thumbnail renders with.
 */

import { describe, it, expect } from 'vitest';

import type { FamousCalibration } from '../../../../../../src/@types/loading/FamousCalibration';
import { effectiveTilt } from '../../../../../../src/layers/galaxyCatalog/disks/textured/utils/effectiveTilt';

describe('effectiveTilt', () => {
  it('places a deprojected texture in the catalog 3D plane', () => {
    // A deprojected (face-on) texture re-projects correctly when mapped onto
    // the galaxy's real world-fixed plane, so the disk must render with the
    // catalog's on-sky PA + inclination — identical to the procedural and
    // uncalibrated paths. The calibration contributes no orientation.
    const calibration: FamousCalibration = {
      center: [0.5, 0.5],
      diskRadiusFrac: 1,
      deprojected: true,
    };
    expect(effectiveTilt(calibration, 0.72, 137)).toEqual({
      positionAngleDeg: 137,
      axisRatio: 0.72,
    });
  });

  it('turns an as-shot texture until its major axis lies at the catalog PA', () => {
    // As-shot images already carry Earth's projection, so the quad stays flat
    // to the sky (axisRatio 1). The quad's PA puts image +x on the sky, so an
    // image whose major axis is drawn 30° clockwise of +x needs PA 137 + 30.
    const calibration: FamousCalibration = {
      center: [0.5, 0.5],
      diskRadiusFrac: 1,
      deprojected: false,
      majorAxisDeg: 30,
    };
    expect(effectiveTilt(calibration, 0.72, 137)).toEqual({
      positionAngleDeg: 167,
      axisRatio: 1,
    });
  });
});
