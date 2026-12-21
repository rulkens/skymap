import type { FieldModelReply } from '../../@types/FieldModelReply';
import type { GalaxyFieldModel } from '../../@types/GalaxyFieldModel';

/**
 * The model the reply describes: `prev` with the changed outputs laid over it, so every output
 * the worker did not resend keeps its object identity. `prev` is null only on a first request,
 * which the worker always answers in full.
 */
export function mergeFieldModelReply(
  prev: GalaxyFieldModel | null,
  reply: FieldModelReply,
): GalaxyFieldModel {
  return { ...prev, ...reply.changed } as GalaxyFieldModel;
}
