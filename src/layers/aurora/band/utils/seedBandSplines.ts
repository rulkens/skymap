/**
 * seedBandSplines — the curtains' centre lines before the flow touches them: a few long open
 * splines, as astronauts photograph them. Each crosses the band at a slant, so none follows the
 * oval round (parallel lines read as rings from orbit). Two are sheets the flow will fold; one
 * long arc beside them stays straight; one peels off a sheet as a branch. Everything here is
 * illustration from a seed; the forecast grid later decides which stretches are lit.
 * Every line is drawn from the seed whatever `lines` says, so dropping one leaves the rest as they were.
 */

import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import type { BandBakeParams } from '../@types/BandBakeParams';
import type { BandSpline } from '../@types/BandSpline';
import { mulberry32 } from '../../../../../packages/shared/src/utils/random/mulberry32';
import { BAND_PATCH_KM } from '../data/auroraBand.constants';
import { smoothstep } from '../../../../utils/math/smoothstep';
import { openCatmullRom } from './openCatmullRom';

/** Cells between a line's control points, and between the polyline points it is traced into. */
const CONTROL_SPACING = 30;
const POINT_SPACING = 1;

export function seedBandSplines(
  { seed, lines: kept, slant: steepness }: Pick<BandBakeParams, 'seed' | 'lines' | 'slant'>,
  width: number,
  height: number,
  cellKm: number,
): BandSpline[] {
  const random = mulberry32(seed);
  const centre = height / 2;
  const wave = (cells: number, lengthCells: number): ((x: number) => number) => {
    const phase = random() * 2 * Math.PI;
    return (x) => cells * Math.sin((2 * Math.PI * x) / lengthCells + phase);
  };
  // A line from one offset (cells from the band's middle) to another, gently waved.
  const slant = (from: number, to: number, start: number, end: number, waveCells: number) => {
    const waved = wave(waveCells, 240 + random() * 200);
    return (x: number): number =>
      start + ((end - start) * (x - from * width)) / ((to - from) * width) + waved(x);
  };
  const main = slant(0.02, 0.5, -40, 20, 3);

  type Line = readonly [number, number, (x: number) => number, number, boolean];
  const lines: readonly Line[] = [
    // from, to (fractions of the tile), offset from the band's middle, brightness, folds
    [0.02, 0.5, main, 1, true],
    [0.3, 0.9, slant(0.3, 0.9, 44, 26, 2), 0.8, false],
    [0.56, 0.98, slant(0.56, 0.98, 6, -40, 3), 0.9, true],
    // The branch: leaves the main sheet and runs on level while that climbs away.
    [0.14, 0.36, (x) => main(x) - 30 * smoothstep(0.15 * width, 0.3 * width, x), 0.6, false],
    [0.72, 0.86, slant(0.72, 0.86, -8, 4, 1), 0.6, false],
  ];

  const splines = lines.map(([from, to, offset, brightness, folds]) => {
    const start = from * width;
    const controlCount = Math.max(Math.round(((to - from) * width) / CONTROL_SPACING), 2);
    const control = Array.from({ length: controlCount + 1 }, (_, index): Vec2 => {
      const x = start + (index / controlCount) * (to - from) * width;
      return [x, centre + steepness * offset(x) + (random() - 0.5) * 2];
    });
    const pointCount = Math.round(((to - from) * width) / POINT_SPACING);
    const points = new Float64Array((pointCount + 1) * 2);
    const labels = new Float64Array(pointCount + 1);
    for (let index = 0; index <= pointCount; index += 1) {
      const [x, y] = openCatmullRom(control, (index / pointCount) * controlCount);
      points[index * 2] = x;
      points[index * 2 + 1] = y;
      if (index > 0) {
        const stepCells = Math.hypot(x - points[index * 2 - 2]!, y - points[index * 2 - 1]!);
        labels[index] = labels[index - 1]! + stepCells * cellKm;
      }
    }
    // Mostly dim with a few bright stretches: a curtain is never evenly lit along its length.
    const patches = Float64Array.from(
      { length: Math.ceil(labels[pointCount]! / BAND_PATCH_KM) + 2 },
      () => 0.4 + 1.2 * random() ** 2,
    );
    return { points, labels, brightness, patches, folds };
  });
  return splines.slice(0, kept);
}
