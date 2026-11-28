import type { ParamValues } from '../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../data/eyeParams.constant';

const ROWS = EYE_PARAMS.filter((param) => 'muscleOverride' in param);

/** The muscle fragment's override constants from the Muscle sliders (`EyeDrawFlags.muscleLook`). */
export function muscleLookOf(values: ParamValues): Record<string, number> {
  const look: Record<string, number> = {};
  for (const { id, muscleOverride } of ROWS) {
    const value = values[id] as number;
    look[muscleOverride.name] = 'of' in muscleOverride ? muscleOverride.of(value) : value;
  }
  return look;
}
