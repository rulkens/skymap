import type { ParamValues } from '../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../data/eyeParams.constant';

/** The store's seed: every row at its default (an action holds null). */
export function defaultParamValues(): ParamValues {
  return Object.fromEntries(
    EYE_PARAMS.map((param) => [param.id, 'default' in param ? param.default : null]),
  ) as ParamValues;
}
