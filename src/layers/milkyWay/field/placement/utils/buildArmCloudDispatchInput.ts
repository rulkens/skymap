/** Shared by the `place:arm` stage and the debug readback. */

import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { GalaxyDescription } from '../../../../../@types/galaxy/GalaxyDescription';
import type { GalaxyFieldMixtureResult } from '../../mixture/@types/GalaxyFieldMixtureResult';
import type { FieldStageContext } from '../../stages/@types/FieldStageContext';
import { ismTexture } from '../../ismMap/resident/utils/ismTexture';
import type { PlaceArmCloudDispatchInput } from '../@types/PlaceArmCloudDispatchInput';

export function buildArmCloudDispatchInput(
  ctx: FieldStageContext,
  geo: GalaxyDescription,
  reservation: NonNullable<GalaxyFieldMixtureResult['armCloudReservation']>,
): PlaceArmCloudDispatchInput {
  return {
    seed: ctx.input.seed,
    offset: reservation.offset,
    count: reservation.count,
    flux: reservation.flux,
    geometry: geo,
    tuning: ctx.input.fieldTuning,
    // A dead pass-through — `placeArmCloud.wesl` binds it and never samples
    // it, which is why `place:arm` declares no edge to `orientation:tex`.
    orientationTexture: ismTexture(ctx.ism, 'orientation'),
    fieldCompsBuffer: ensureBufferBytes(ctx.device, ctx.field.resources.fieldComps, 0),
  };
}
