import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { ready } from '../../../../../../services/gpu/ready';
import { readbackThroughStaging } from '../../../../../../services/gpu/resources/readbackThroughStaging';
import { FIELD_COMPONENT_FLOATS } from '../../../header/utils/packFieldUniforms';
import type { PlaceDustDispatchInput } from '../../@types/PlaceDustDispatchInput';
import type { PlacementDef } from '../../@types/PlacementDef';
import { placementStaging } from '../../resident/utils/placementStaging';
import { dispatchPlaceDust } from '../dispatch/dispatchPlaceDust';

/** Probe only: places the dust tier in its own encoder, then reads the records and the masses back. */
export const readbackPlacementDust: JobFn<
  PlacementDef,
  [input: PlaceDustDispatchInput],
  { readonly records: Float32Array; readonly mass: Float32Array }
> = async (placement, input) => {
  const { count } = input.budget;
  if (count <= 0) return { records: new Float32Array(0), mass: new Float32Array(0) };
  const view = ready(placement.device, placement);
  if (!view) throw new Error('readbackPlacementDust: placement pipelines are not compiled');
  const recordsBytes = count * FIELD_COMPONENT_FLOATS * 4;
  const recordsStaging = placementStaging(placement, 'dust');
  const massStaging = placementStaging(placement, 'dustMass');
  const records = await readbackThroughStaging(
    placement.device,
    recordsStaging,
    (encoder) => {
      const pass = encoder.beginComputePass({ label: 'galaxy:placeDustDebugPass' });
      dispatchPlaceDust(pass, view, input);
      pass.end();
      encoder.copyBufferToBuffer(
        input.fieldCompsBuffer,
        input.dustOffset * FIELD_COMPONENT_FLOATS * 4,
        recordsStaging,
        0,
        recordsBytes,
      );
    },
    (mapped) => new Float32Array(mapped.slice(0, recordsBytes)),
  );
  const mass = await readbackThroughStaging(
    placement.device,
    massStaging,
    (encoder) =>
      encoder.copyBufferToBuffer(placement.resources.dustMass, 0, massStaging, 0, count * 4),
    (mapped) => new Float32Array(mapped.slice(0, count * 4)),
  );
  return { records: records as Float32Array, mass: mass as Float32Array };
};
