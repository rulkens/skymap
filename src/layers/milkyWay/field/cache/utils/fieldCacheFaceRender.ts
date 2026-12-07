import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';

import { FIELD_CALIBRATION } from '../../data/fieldCalibration';

/**
 * fieldCacheFaceRender — the render lanes a cube face is drawn with, or null
 * when `gain` (the largest exposure x galaxy weight the resample applies this
 * frame) shows nothing. Neutral debug lanes and weight 1: the emission passes
 * are linear in the gain and the dust map reads none of it, so the resample
 * applies the live product. The adaptive cut is not linear: its floor is in
 * shown units, so a face drawn at gain 1 packs `cutFloor / ceiling`. Shown
 * under the ceiling it only draws more than a direct pass would.
 */
export function fieldCacheFaceRender(
  render: FieldHostTuning['render'],
  gain: number,
): FieldHostTuning['render'] | null {
  if (!(gain > 0) || !Number.isFinite(gain)) return null;
  // A power of two, so a fade or an exposure drag moves the lane, and with it
  // the cache key, once per octave and not every frame.
  const ceiling = 2 ** Math.ceil(Math.log2(gain));
  return {
    ...render,
    debugViews: FIELD_CALIBRATION.render.debugViews,
    galaxyWeight: 1,
    cutFloor: render.cutFloor / ceiling,
  };
}
