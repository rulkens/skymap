/** Shared by the `place:spur` stage and the debug readback. */

import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import type { GalaxyDescription } from '../../../../../@types/galaxy/GalaxyDescription';
import type { GalaxyFieldMixtureResult } from '../../mixture/@types/GalaxyFieldMixtureResult';
import type { FieldStageContext } from '../../stages/@types/FieldStageContext';
import type { PlaceArmSpurCloudDispatchInput } from '../@types/PlaceArmSpurCloudDispatchInput';

export function buildSpurCloudDispatchInput(
  ctx: FieldStageContext,
  geo: GalaxyDescription,
  reservation: NonNullable<GalaxyFieldMixtureResult['spurCloudReservation']>,
): PlaceArmSpurCloudDispatchInput {
  return {
    seed: ctx.input.seed,
    offset: reservation.offset,
    count: reservation.count,
    flux: reservation.flux,
    spurArms: reservation.spurArms,
    geometry: geo,
    tuning: ctx.input.fieldTuning,
    fieldCompsBuffer: ensureBufferBytes(ctx.device, ctx.field.resources.fieldComps, 0),
  };
}
