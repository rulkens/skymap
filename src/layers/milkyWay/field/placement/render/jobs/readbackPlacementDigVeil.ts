import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { ready } from '../../../../../../services/gpu/ready';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import { FIELD_COMPONENT_FLOATS } from '../../../header/utils/packFieldUniforms';
import type { PlaceDigVeilDispatchInput } from '../../@types/PlaceDigVeilDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { placementStaging } from '../../resident/utils/placementStaging';
import { dispatchPlaceDigVeil } from '../dispatch/dispatchPlaceDigVeil';

/** Probe only: places the DIG veil in its own encoder and reads its records back. */
export const readbackPlacementDigVeil: JobFn<
  PlacementDef,
  [input: PlaceDigVeilDispatchInput],
  Float32Array
> = async (placement, input) => {
  const { count } = input.budget;
  if (count <= 0) return new Float32Array(0);
  const view = ready(placement.device, placement);
  if (!view) throw new Error('readbackPlacementDigVeil: placement pipelines are not compiled');
  const bytes = count * FIELD_COMPONENT_FLOATS * 4;
  const staging = placementStaging(placement, 'digVeil');
  const records = await readbackThroughStaging(
    placement.device,
    staging,
    (encoder) => {
      const pass = encoder.beginComputePass({ label: 'galaxy:placeDigVeilDebugPass' });
      dispatchPlaceDigVeil(pass, view, input);
      pass.end();
      encoder.copyBufferToBuffer(
        input.hiiCompsBuffer,
        input.reservationOffset * FIELD_COMPONENT_FLOATS * 4,
        staging,
        0,
        bytes,
      );
    },
    (mapped) => new Float32Array(mapped.slice(0, bytes)),
  );
  return records as Float32Array;
};
