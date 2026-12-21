import { ready } from '../../../../../services/gpu/ready';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldStageContext } from '../@types/FieldStageContext';
import type { FieldState } from '../@types/FieldState';

/** The context a stage row reads, or null until the input has synced and the ISM and placement renderers are compiled. */
export function fieldStageContext(rig: FieldRig, state: FieldState): FieldStageContext | null {
  const { device } = rig.field;
  const ism = ready(device, rig.ism);
  const placement = ready(device, rig.placement);
  if (!state.committed || !ism || !placement) return null;
  const { input, model } = state.committed;
  return { device, input, model, field: rig.field, ism, placement };
}
