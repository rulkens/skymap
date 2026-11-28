import type { SliderParam } from '../../../@types/params/SliderParam';
import type { ValueParam } from '../../../@types/params/ValueParam';

/** `value` inside the row's range: a heading wraps into (min, max], anything else clamps. A
 * heading already inside its range is returned as it is, not re-derived from the wrap. */
export function clampParamValue(param: SliderParam | ValueParam, value: number): number {
  if ('wraps' in param && param.wraps === true) {
    if (value > param.min && value <= param.max) return value;
    const span = param.max - param.min;
    const wrapped = ((((value - param.min) % span) + span) % span) + param.min;
    return wrapped === param.min ? param.max : wrapped;
  }
  return Math.min(param.max, Math.max(param.min, value));
}
