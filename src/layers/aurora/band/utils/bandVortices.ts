/**
 * bandVortices — where the band's flow starts turning. The shear that rolls a curtain up sits on
 * the curtain itself, so the flow starts as that shear already gathered into a handful of
 * vortices of uneven size, strength and spacing along the lines that fold; a folding line's last
 * stretch has none. Four floats each, as `BandSeed.vortices` says.
 */

import type { BandBakeParams } from '../@types/BandBakeParams';
import type { BandSpline } from '../@types/BandSpline';
import { mulberry32 } from '../../../../../packages/shared/src/utils/random/mulberry32';
import { BAND_CELL_KM, BAND_MAX_VORTICES } from '../data/auroraBand.constants';

/** Fraction of a folding line that holds vortices. */
const DISTURBED_SHARE = 0.8;
/** How far a vortex's spacing, core radius and speed stray from the typical value, as a share
 *  of it either way: uneven vortices are what keeps the folds from reading as a pattern. */
const SPACING_SPREAD = 0.38;
const CORE_SPREAD = 0.41;
const SPEED_SPREAD = 2 / 7;
/** How far off its line a vortex may sit, cells. */
const OFFSET_CELLS = 6;

export function bandVortices(
  params: Pick<BandBakeParams, 'seed' | 'vortexSpacingKm' | 'vortexSizeKm' | 'vortexSpeed'>,
  splines: readonly BandSpline[],
): Float32Array<ArrayBuffer> {
  // Its own stream: the splines draw from the plain seed.
  const random = mulberry32(params.seed ^ 0x5bd1e995);
  const around = (typical: number, spread: number): number =>
    typical * (1 + (random() * 2 - 1) * spread);
  // A line's points are a cell apart, nearly, so km along it turn into points this way.
  const spacingPoints = params.vortexSpacingKm / BAND_CELL_KM;
  const vortices: number[] = [];
  for (const { points } of splines.filter((spline) => spline.folds)) {
    const last = (points.length / 2) * DISTURBED_SHARE;
    for (let at = 30 + random() * 40; at < last; at += around(spacingPoints, SPACING_SPREAD)) {
      const point = Math.floor(at);
      vortices.push(
        points[point * 2]!,
        points[point * 2 + 1]! + (random() * 2 - 1) * OFFSET_CELLS,
        around(params.vortexSizeKm / BAND_CELL_KM, CORE_SPREAD),
        // About one in three turns the other way, which makes S-bends where two unlike ones meet.
        around(params.vortexSpeed, SPEED_SPREAD) * (random() < 0.65 ? 1 : -1),
      );
    }
  }
  return Float32Array.from(vortices.slice(0, BAND_MAX_VORTICES * 4));
}
