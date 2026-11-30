import type { EyeParam } from '../../../@types/params/EyeParam';
import type { ModelPartId } from '../../../@types/model/ModelPartId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { isModelPartDrawn } from '../../model/utils/isModelPartDrawn';

/** Whether a row above `param`'s is off: then the row is greyed and inert, keeping its value, as
 * what it switches is not drawn. The draw rule's own walk, so the panel and the picture agree. */
export function isUnderOffRow(param: EyeParam, values: ParamValues): boolean {
  const parent = param.kind === 'toggle' ? param.parent : undefined;
  return parent !== undefined && !isModelPartDrawn(values, parent as ModelPartId);
}
