import { destroyRenderer } from '../../../../../services/gpu/destroyRenderer';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import { releaseField } from './releaseField';

/** Layer teardown: the field's off edge, then each renderer's own resources. */
export function destroyField(rig: FieldRig, state: FieldState): void {
  releaseField(rig, state);
  destroyRenderer(rig.field);
  destroyRenderer(rig.volumes);
  destroyRenderer(rig.ism);
  destroyRenderer(rig.placement);
  if (rig.overlay) destroyRenderer(rig.overlay);
}
