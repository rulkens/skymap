import type { GalaxyFieldModel } from './GalaxyFieldModel';

/**
 * The field-model worker's answer. `seq` numbers the reply, monotonic per worker; `changed` holds
 * the outputs that moved since the reply `base` named, or every output when `base` was not the
 * worker's last reply.
 */
export type FieldModelReply = {
  readonly seq: number;
  readonly changed: Partial<GalaxyFieldModel>;
};
