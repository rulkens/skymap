/**
 * resolveDiskPlacement — exercises the per-row composition of the three
 * placement-math primitives plus the no-calibration default, so the
 * textured-disk loop body reads one frozen record per row.
 */

import { describe, it, expect } from 'vitest';

import type { FamousCalibration } from '../../../../../../src/@types/loading/FamousCalibration';
import { resolveDiskPlacement } from '../../../../../../src/layers/galaxyCatalog/disks/textured/utils/resolveDiskPlacement';

describe('resolveDiskPlacement', () => {
  it('pads the quad and keeps the catalog tilt when there is no calibration', () => {
    // A 40 kpc galaxy: the padded quad is four diameters across.
    expect(resolveDiskPlacement(40, 0.72, 137, undefined, 'sdss')).toEqual({
      sizeWorld: 0.16,
      axisRatio: 0.72,
      positionAngleDeg: 137,
      nucleusOffset: [0, 0],
    });
  });

  it('never pads a famous galaxy: an unmarked picture frame spans the true diameter', () => {
    expect(resolveDiskPlacement(40, 0.72, 137, undefined, 'famousGalaxy').sizeWorld).toBe(0.04);
  });

  it('sizes from the true diameter and keeps catalog tilt for a deprojected calibration', () => {
    // diskRadiusFrac 0.5 → quad twice the 40 kpc diameter; deprojected keeps the
    // catalog axisRatio/PA; a centred nucleus stays [0, 0].
    const calibration: FamousCalibration = {
      center: [0.5, 0.5],
      diskRadiusFrac: 0.5,
      deprojected: true,
    };
    expect(resolveDiskPlacement(40, 0.72, 137, calibration, 'famousGalaxy')).toEqual({
      sizeWorld: 0.08,
      axisRatio: 0.72,
      positionAngleDeg: 137,
      nucleusOffset: [0, 0],
    });
  });

  it('flattens an as-shot calibration and turns it to the catalog PA', () => {
    // deprojected:false → the image already carries the inclination, so the
    // disk faces the sky plane and takes only the catalog PA.
    const calibration: FamousCalibration = {
      center: [0.5, 0.5],
      diskRadiusFrac: 0.5,
      deprojected: false,
    };
    expect(resolveDiskPlacement(40, 0.72, 137, calibration, 'famousGalaxy')).toEqual({
      sizeWorld: 0.08,
      axisRatio: 1,
      positionAngleDeg: 137,
      nucleusOffset: [0, 0],
    });
  });
});
