import { resetGrowable } from '../../../../../services/gpu/resources/resetGrowable';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import { releaseIsmMapResources } from '../../ismMap/resident/utils/releaseIsmMapResources';
import { releasePlacementResources } from '../../placement/resident/utils/releasePlacementResources';
import { releaseFieldVolumes } from '../../volumes/utils/releaseFieldVolumes';

/**
 * The field's off edge: aborts a bake in flight, frees every lazily held GPU resource (volumes,
 * ISM textures, scan tables, probe staging, the grown component buffers) and forgets what the
 * stage rows ran, so switching back on rebuilds from scratch. A switch back to v1 pays nothing.
 */
export function releaseField(rig: FieldRig, state: FieldState): void {
  state.bake.abort?.abort();
  state.bake = { running: false, failed: false, abort: null };
  releaseFieldVolumes(rig.volumes);
  releaseIsmMapResources(rig.ism);
  releasePlacementResources(rig.placement);
  resetGrowable(rig.field.device, rig.field.resources.fieldComps);
  resetGrowable(rig.field.device, rig.field.resources.hiiComps);
  state.ledger.keys.clear();
  state.ledger.tokens.clear();
  state.ismCopy.release();
  state.input = null;
  state.youngMean = null;
  state.active = false;
}
