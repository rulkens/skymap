import type { ModelPartId } from '../../../@types/model/ModelPartId';
import type { ParamValues } from '../../../@types/params/ParamValues';
import { modelPartOf } from './modelPartOf';

/** Whether the eye draws `id`: its toggle and every one above it are on. Children keep their own
 * values while a parent is off. */
export function isModelPartDrawn(values: ParamValues, id: ModelPartId): boolean {
  for (let at: ModelPartId | undefined = id; at !== undefined; ) {
    if (values[at] !== true) return false;
    at = modelPartOf(at).parent as ModelPartId | undefined;
  }
  return true;
}
