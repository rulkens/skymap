import type { BandBakeParams } from '../@types/BandBakeParams';
import type { BandSeed } from '../@types/BandSeed';
import type { BandSpline } from '../@types/BandSpline';
import { mulberry32 } from '../../../../../packages/shared/src/utils/random/mulberry32';
import { BAND_CELL_KM, BAND_PATCH_KM } from '../data/auroraBand.constants';
import { lerp } from '../../../../../packages/shared/src/utils/math/lerp';
import { smoothstep } from '../../../../utils/math/smoothstep';

/** Points per seeded segment. A multiple of four: the footprint raster merges segments in runs
 *  of four (`vertexFootprint.wesl`), so a line's segments must come in whole runs. */
const SUBDIVISIONS = 8;
/** Slots after a line's last point, so the next line starts on a run of four. */
const PADDING = 3;
const END_FADE_KM = 240;

/**
 * The seeded centre lines as the dense points the GPU bake carries along its flow, with what
 * stays fixed to each point. The point count is fixed here (the bake cannot add points where the
 * flow stretches a line), so the points start an eighth of a cell apart. A line's brightness
 * follows its patches and fades to nothing over its last stretch at either end, measured in its
 * label so the light stays with the material: an open curtain thins out, it does not stop at a
 * cut edge. Its soft body's width wanders between the two widths asked for, and a wide stretch is
 * dimmer: the same light over more ground.
 */
export function bandLinePoints(
  splines: readonly BandSpline[],
  params: Pick<BandBakeParams, 'seed' | 'widthMinKm' | 'widthMaxKm' | 'widthLengthKm'>,
): Pick<BandSeed, 'points' | 'attributes'> {
  // Its own stream, so the width rows leave every other random choice as it was.
  const random = mulberry32(params.seed ^ 0x7f4a7c15);
  const widestKm = Math.max(params.widthMaxKm, params.widthMinKm);
  const slotsOf = (spline: BandSpline): number =>
    (spline.labels.length - 1) * SUBDIVISIONS + 1 + PADDING;
  const slots = splines.reduce((sum, spline) => sum + slotsOf(spline), 0);
  const points = new Float32Array(slots * 2);
  const attributes = new Float32Array(slots * 4);
  let slot = 0;
  for (const spline of splines) {
    const segments = spline.labels.length - 1;
    const firstLabel = spline.labels[0]!;
    const lastLabel = spline.labels[segments]!;
    const last = segments * SUBDIVISIONS;
    // One width every `widthLengthKm` of label, squared so narrow stretches are the usual.
    const widthsKm = Float64Array.from(
      { length: Math.ceil((lastLabel - firstLabel) / params.widthLengthKm) + 2 },
      () => params.widthMinKm + (widestKm - params.widthMinKm) * random() ** 2,
    );
    for (let index = 0; index < last + 1 + PADDING; index += 1) {
      const at = Math.min(index, last);
      const segment = Math.min(Math.floor(at / SUBDIVISIONS), segments - 1);
      const blend = at / SUBDIVISIONS - segment;
      const along = (values: Float64Array, stride: number, offset: number): number =>
        lerp(values[segment * stride + offset]!, values[(segment + 1) * stride + offset]!, blend);
      const label = along(spline.labels, 1, 0);
      const patch = (label - firstLabel) / BAND_PATCH_KM;
      const low = Math.floor(patch);
      const stretch = (label - firstLabel) / params.widthLengthKm;
      const narrow = Math.floor(stretch);
      const widthKm = lerp(
        widthsKm[narrow]!,
        widthsKm[narrow + 1]!,
        smoothstep(0, 1, stretch - narrow),
      );
      points[slot * 2] = along(spline.points, 2, 0);
      points[slot * 2 + 1] = along(spline.points, 2, 1);
      attributes[slot * 4] = label;
      attributes[slot * 4 + 1] =
        spline.brightness *
        Math.sqrt(params.widthMinKm / widthKm) *
        lerp(spline.patches[low]!, spline.patches[low + 1]!, smoothstep(0, 1, patch - low)) *
        smoothstep(0, END_FADE_KM, label - firstLabel) *
        smoothstep(0, END_FADE_KM, lastLabel - label);
      attributes[slot * 4 + 2] = widthKm / BAND_CELL_KM;
      attributes[slot * 4 + 3] = index < last ? 1 : index === last ? 0 : -1;
      slot += 1;
    }
  }
  return { points, attributes };
}
