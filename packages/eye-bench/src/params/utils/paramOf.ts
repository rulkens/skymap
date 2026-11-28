import type { EyeParam } from '../../../@types/params/EyeParam';
import type { ParamId } from '../../../@types/params/ParamId';
import { EYE_PARAMS } from '../data/eyeParams.constant';

const BY_ID = new Map<string, EyeParam>(EYE_PARAMS.map((param) => [param.id, param]));

/** The table row for `id`. */
export function paramOf(id: ParamId): EyeParam {
  const param = BY_ID.get(id);
  if (param === undefined) throw new Error(`paramOf: no parameter '${id}'`);
  return param;
}
