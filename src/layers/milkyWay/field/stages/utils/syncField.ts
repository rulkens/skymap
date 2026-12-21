import { ready } from '../../../../../services/gpu/ready';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import type { FieldSyncResult } from '../@types/FieldSyncResult';
import type { FieldRebuilt } from '../@types/FieldRebuilt';
import { GALAXY_FIELD_STAGES } from '../../data/galaxyFieldStages.constants';
import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';
import { ensureIsmMapResources } from '../../ismMap/resident/utils/ensureIsmMapResources';
import { ismMapGridRadiusOrDefault } from '../../ismMap/utils/ismMapGridRadiusOrDefault';
import type { FieldModelAsset } from '../../@types/FieldModelAsset';
import { fieldStageContext } from './fieldStageContext';
import { releaseField } from './releaseField';
import { runFieldStages } from './runFieldStages';
import { startFieldVolumeBake } from './startFieldVolumeBake';

const NOTHING: FieldSyncResult = { pending: false, rebuilt: {} };

/**
 * The planner's whole reconcile of the field, once a frame. Off: releases on the edge. On, with the
 * model committed: the on edge allocates the ISM textures and starts the noise bake, then every frame asks for each
 * renderer's pipelines (so they compile in parallel) and, once the ISM and placement renderers
 * are ready, runs the stage rows. Until then no row runs and none records a key, so a row
 * skipped while unready runs exactly once when ready, never twice. `pending` is the loading vote.
 */
export function syncField(
  rig: FieldRig,
  state: FieldState,
  tuning: FieldHostTuning | null,
  committed: FieldModelAsset | null,
  requestRender: () => void,
): FieldSyncResult {
  if (tuning === null) {
    if (state.active) releaseField(rig, state);
    return NOTHING;
  }
  // The field's resources wait for the model: the model's demand is what starts the field, so a
  // sky that never shows the disk never pays for it. A released model leaves the field resident.
  state.committed = committed;
  if (committed === null) return NOTHING;
  const { device } = rig.field;
  if (!state.active) {
    state.active = true;
    ensureIsmMapResources(rig.ism);
    startFieldVolumeBake(rig, state, requestRender);
  }
  const field = ready(device, rig.field);
  const ism = ready(device, rig.ism);
  const placement = ready(device, rig.placement);
  const { input } = committed;
  // Only a moved grid invalidates the CPU copy: content one rebuild stale over the same grid is kept.
  const grid = ismMapGridRadiusOrDefault(input.geometry);
  const copy = state.ismCopy.current();
  if (copy && (copy.rMin !== grid.rMin || copy.rMax !== grid.rMax)) state.ismCopy.release();

  const pending = state.bake.running || field === null;
  if (ism === null || placement === null) return { pending: true, rebuilt: {} };

  const ctx = fieldStageContext(rig, state)!;
  const sync = runFieldStages(GALAXY_FIELD_STAGES, state.ledger, ctx, 'sync');
  const step = runFieldStages(GALAXY_FIELD_STAGES, state.ledger, ctx, 'step');
  const rebuilt: FieldRebuilt = { ...sync, ...step };
  if (rebuilt.ismMapGrid) void state.ismCopy.load(rebuilt.ismMapGrid);
  return { pending, rebuilt };
}
