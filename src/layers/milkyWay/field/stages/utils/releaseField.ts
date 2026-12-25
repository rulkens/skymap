import { clearBuffer } from '../../../../../services/gpu/resources/clearBuffer';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import { releaseIsmMapResources } from '../../ismMap/resident/utils/releaseIsmMapResources';
import { releasePlacementResources } from '../../placement/resident/utils/releasePlacementResources';
import { releaseFieldVolumes } from '../../volumes/utils/releaseFieldVolumes';

/**
 * The field's off edge: aborts the bakes in flight, frees every lazily held GPU resource (volumes,
 * ISM textures, scan tables, probe staging, the grown component buffers) and aborts the fluid run, forgets what the
 * stage rows ran, so switching back on rebuilds from scratch. A switch back to v1 pays nothing.
 */
export function releaseField(rig: FieldRig, state: FieldState): void {
  state.bake.abort?.abort();
  state.bake = { running: false, failed: false, abort: null };
  state.grain.abort?.abort();
  state.grain = { contrast: null, running: false, abort: null };
  state.ismMap.release();
  releaseFieldVolumes(rig.volumes);
  releaseIsmMapResources(rig.ism);
  releasePlacementResources(rig.placement);
  clearBuffer(rig.field.resources.fieldComps);
  clearBuffer(rig.field.resources.hiiComps);
  state.ledger.keys.clear();
  state.ledger.tokens.clear();
  state.ismCopy.release();
  state.committed = null;
  state.youngMean = null;
  state.active = false;
}
