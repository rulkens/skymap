/**
 * ovalFrame — one hemisphere's oval chart: its centre is the area-weighted mean direction of the
 * grid cells where aurora is likely at all, which lands near the geomagnetic pole. A mask, not a
 * probability weighting: the oval is brightest around midnight, and weighting by probability
 * would drag the centre that way.
 */

import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { OvalFrame } from '../@types/OvalFrame';
import { OVAL_GRID_HEIGHT, OVAL_GRID_WIDTH } from '../data/ovalGrid.constants';

/** Byte value, about 5%: below it the grid is forecast noise. */
const MASK_BYTE = 13;
/** Nearer the equator than this the grid holds no oval, only a spurious line on the equator. */
const MIN_LATITUDE_DEG = 40;
const DEG = Math.PI / 180;

/** @param hemisphere 1 for the north, -1 for the south */
export function ovalFrame(oval: Uint8Array, hemisphere: 1 | -1): OvalFrame {
  const sum = [0, 0, 0];
  for (let row = 0; row < OVAL_GRID_HEIGHT; row += 1) {
    const latitude = (90 - row) * DEG;
    if (latitude * hemisphere < MIN_LATITUDE_DEG * DEG) continue;
    for (let column = 0; column < OVAL_GRID_WIDTH; column += 1) {
      if (oval[row * OVAL_GRID_WIDTH + column]! < MASK_BYTE) continue;
      const longitude = (column - 180) * DEG;
      // Weighted by the cell's area, cos(latitude); the second cosine is its direction's.
      const area = Math.cos(latitude);
      sum[0]! += area * Math.cos(latitude) * Math.cos(longitude);
      sum[1]! += area * Math.cos(latitude) * Math.sin(longitude);
      sum[2]! += area * Math.sin(latitude);
    }
  }
  const length = Math.hypot(sum[0]!, sum[1]!, sum[2]!);
  // No oval at all: chart about the pole, so the shader still has a frame.
  const centre: Vec3 =
    length > 0 ? [sum[0]! / length, sum[1]! / length, sum[2]! / length] : [0, 0, hemisphere];
  // East is z cross centre; at the pole itself that vanishes, and any tangent serves.
  const flat = Math.hypot(centre[0], centre[1]);
  const east: Vec3 = flat > 1e-6 ? [-centre[1] / flat, centre[0] / flat, 0] : [1, 0, 0];
  const north: Vec3 = [
    centre[1] * east[2] - centre[2] * east[1],
    centre[2] * east[0] - centre[0] * east[2],
    centre[0] * east[1] - centre[1] * east[0],
  ];
  return { centre, east, north };
}
