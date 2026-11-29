import type { ModelPart } from '../../../@types/model/ModelPart';
import type { ModelPartId } from '../../../@types/model/ModelPartId';
import { MODEL_PARTS } from '../data/modelParts.constant';

const BY_ID = new Map<string, ModelPart>(MODEL_PARTS.map((part) => [part.id, part]));

/** The part tree's row for `id`. */
export function modelPartOf(id: ModelPartId): ModelPart {
  const part = BY_ID.get(id);
  if (part === undefined) throw new Error(`modelPartOf: no part '${id}'`);
  return part;
}
