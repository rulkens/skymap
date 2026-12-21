import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { ready } from '../../../../../../services/gpu/ready';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import { FIELD_COMPONENT_FLOATS } from '../../../header/utils/packFieldUniforms';
import type { PlaceArmCloudDispatchInput } from '../../@types/PlaceArmCloudDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { placementStaging } from '../../resident/utils/placementStaging';
import { dispatchPlaceArmCloud } from '../dispatch/dispatchPlaceArmCloud';

/** Probe only: places the tier in its own encoder, then reads the records and flux weights back. An empty placement reads back empty. */
export const readbackPlacementArmCloud: JobFn<
  PlacementDef,
  [input: PlaceArmCloudDispatchInput],
  { readonly records: Float32Array; readonly fluxWeight: Float32Array }
> = async (placement, input) => {
  const { count } = input;
  if (count <= 0) return { records: new Float32Array(0), fluxWeight: new Float32Array(0) };
  const view = ready(placement.device, placement);
  if (!view) throw new Error('readbackPlacementArmCloud: placement pipelines are not compiled');
  const recordsBytes = count * FIELD_COMPONENT_FLOATS * 4;
  const recordsStaging = placementStaging(placement, 'armCloud');
  const fluxStaging = placementStaging(placement, 'armCloudFlux');
  const records = await readbackThroughStaging(
    placement.device,
    recordsStaging,
    (encoder) => {
      const pass = encoder.beginComputePass({ label: 'galaxy:placeArmCloudDebugPass' });
      dispatchPlaceArmCloud(pass, view, input);
      pass.end();
      encoder.copyBufferToBuffer(
        input.fieldCompsBuffer,
        input.offset * FIELD_COMPONENT_FLOATS * 4,
        recordsStaging,
        0,
        recordsBytes,
      );
    },
    (mapped) => new Float32Array(mapped.slice(0, recordsBytes)),
  );
  const fluxWeight = await readbackThroughStaging(
    placement.device,
    fluxStaging,
    (encoder) =>
      encoder.copyBufferToBuffer(placement.resources.armFlux, 0, fluxStaging, 0, count * 4),
    (mapped) => new Float32Array(mapped.slice(0, count * 4)),
  );
  return { records: records as Float32Array, fluxWeight: fluxWeight as Float32Array };
};
