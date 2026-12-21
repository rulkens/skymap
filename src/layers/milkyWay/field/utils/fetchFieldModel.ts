import { runTask } from '../../../../services/taskPool/runTask';
import type { FieldModelAsset } from '../@types/FieldModelAsset';
import type { FieldHostTuning } from '../host/@types/FieldHostTuning';
import { fieldMixtureInputOf } from '../stages/utils/fieldMixtureInputOf';
import { mergeFieldModelReply } from './mergeFieldModelReply';

/**
 * The model for `tuning`, built by the field-model worker. `held` is the model the caller has
 * committed, if any: its `seq` is the base, so the worker answers with the outputs that moved
 * since it. A superseded request whose result the caller drops needs no undo: the next request's
 * base no longer matches the worker's last reply, so it is answered in full.
 */
export async function fetchFieldModel(
  tuning: FieldHostTuning,
  held: FieldModelAsset | null,
): Promise<FieldModelAsset> {
  const input = fieldMixtureInputOf(tuning);
  const reply = await runTask('fieldModel', input, held?.seq ?? -1);
  return { input, model: mergeFieldModelReply(held?.model ?? null, reply), seq: reply.seq };
}
