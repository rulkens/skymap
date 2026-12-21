import { ready } from '../../../../../services/gpu/ready';
import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import type { FieldSyncResult } from '../@types/FieldSyncResult';
import type { FieldRebuilt } from '../@types/FieldRebuilt';
import { GALAXY_FIELD_STAGES } from '../../data/galaxyFieldStages.constants';
import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';
import { ensureIsmMapResources } from '../../ismMap/resident/utils/ensureIsmMapResources';
import { ismMapGridRadiusOrDefault } from '../../ismMap/utils/ismMapGridRadiusOrDefault';
import { fieldMixtureInputOf } from './fieldMixtureInputOf';
import { fieldStageContext } from './fieldStageContext';
import { releaseField } from './releaseField';
import { runFieldStages } from './runFieldStages';
import { startFieldVolumeBake } from './startFieldVolumeBake';
import { startStarGrainBake } from './startStarGrainBake';

const NOTHING: FieldSyncResult = { pending: false, rebuilt: {} };

/**
 * The planner's whole reconcile of the field, once a frame. Off: releases on the edge. On: the
 * on edge allocates the ISM textures and starts the noise bake, a moved grain contrast starts the grain bake, then every frame asks for each
 * renderer's pipelines (so they compile in parallel) and, once the volumes, ISM and placement
 * renderers are ready, runs the stage rows. Until then no row runs and none records a key, so a row
 * skipped while unready runs exactly once when ready, never twice. `pending` is the loading vote.
 */
export function syncField(
  rig: FieldRig,
  state: FieldState,
  tuning: FieldHostTuning | null,
  requestRender: () => void,
): FieldSyncResult {
  if (tuning === null) {
    if (state.active) releaseField(rig, state);
    return NOTHING;
  }
  const { device } = rig.field;
  if (!state.active) {
    state.active = true;
    ensureIsmMapResources(rig.ism);
    startFieldVolumeBake(rig, state, requestRender);
  }
  const field = ready(device, rig.field);
  const volumes = ready(device, rig.volumes);
  const ism = ready(device, rig.ism);
  const placement = ready(device, rig.placement);
  if (state.input?.tuning !== tuning) {
    state.input = { tuning, value: fieldMixtureInputOf(tuning) };
  }
  const input = state.input.value;
  // One contrast knob serves the whole HII tier (`hiiTextureLanes`); the grain bakes it into the volume.
  startStarGrainBake(rig, state, input.fieldTuning.hii.shells.textureContrast ?? 1, requestRender);
  // Only a moved grid invalidates the CPU copy: content one rebuild stale over the same grid is kept.
  const grid = ismMapGridRadiusOrDefault(input.geometry);
  const copy = state.ismCopy.current();
  if (copy && (copy.rMin !== grid.rMin || copy.rMax !== grid.rMax)) state.ismCopy.release();

  const pending = state.bake.running || state.grain.running || field === null;
  if (volumes === null || ism === null || placement === null) return { pending: true, rebuilt: {} };

  const ctx = fieldStageContext(rig, state)!;
  const sync = runFieldStages(GALAXY_FIELD_STAGES, state.ledger, ctx, 'sync');
  const step = runFieldStages(GALAXY_FIELD_STAGES, state.ledger, ctx, 'step');
  const rebuilt: FieldRebuilt = { ...sync, ...step };
  if (rebuilt.ismMapGrid) void state.ismCopy.load(rebuilt.ismMapGrid);
  return { pending, rebuilt };
}
