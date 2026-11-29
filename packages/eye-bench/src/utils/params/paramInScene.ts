import type { EyeParam } from '../../../@types/params/EyeParam';
import type { BenchScene } from '../../../@types/scene/BenchScene';
import { BENCH_SCENES } from '../../scene/data/benchScenes.constant';

/** A row as `scene` reads it: a length the table writes in the eye's mm (the Cut position) counts
 * in the scene's own unit, so its pill names that unit. */
export function paramInScene(param: EyeParam, scene: BenchScene): EyeParam {
  if (!('unit' in param) || param.unit !== BENCH_SCENES.eye.unitLabel) return param;
  return { ...param, unit: BENCH_SCENES[scene].unitLabel };
}
