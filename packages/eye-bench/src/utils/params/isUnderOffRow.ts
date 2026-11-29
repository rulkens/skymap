import type { EyeParam } from '../../../@types/params/EyeParam';
import type { ParamId } from '../../../@types/params/ParamId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { parentOf } from './parentOf';

/** Whether a row the panel nests under `param`'s (among the `shown` ones) is off: then the row is
 * greyed and inert, as what it switches is not drawn. A parent the scene does not show does not count. */
export function isUnderOffRow(
  param: EyeParam,
  shown: readonly EyeParam[],
  values: ParamValues,
): boolean {
  for (let at = parentOf(param); at !== undefined; ) {
    const row = shown.find((other) => other.id === at);
    if (row === undefined) return false;
    if (values[row.id as ParamId] !== true) return true;
    at = parentOf(row);
  }
  return false;
}
