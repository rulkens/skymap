import type { EyeParam } from '../../../@types/params/EyeParam';
import type { BenchScene } from '../../../@types/scene/BenchScene';

/** Whether the panel shows a row in `scene`: rows of one scene only there, the rest always. */
export function isParamShown(param: EyeParam, scene: BenchScene): boolean {
  return param.scene === undefined || param.scene === scene;
}
