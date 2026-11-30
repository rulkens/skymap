import type { ModelPart } from '../../../@types/model/ModelPart';
import type { ModelPartId } from '../../../@types/model/ModelPartId';
import type { ModelStep } from '../../../@types/model/ModelStep';
import { modelPartOf } from './modelPartOf';

/** The step whose group lists `part`: the one its parent heads. A part above every switch sits in
 * the Eye step, or, heading a step itself (Cells), on that step's header alone. */
export function modelStepOf(part: ModelPart): ModelStep {
  if (part.parent === undefined) return part.step ?? 'Eye';
  const { step } = modelPartOf(part.parent as ModelPartId);
  if (step === undefined) throw new Error(`modelStepOf: '${part.parent}' heads no step`);
  return step;
}
