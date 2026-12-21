import type { Ready } from '../../../../../@types/rendering/Ready';
import type { BodyPickDef } from '../@types/BodyPickDef';
import type { BodyPickPointCall } from '../@types/BodyPickPointCall';
import { createResource } from '../../../resources/createResource';
import { growableBuffer } from '../../../resources/growableBuffer';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { BODY_PICK_GLINT_STRIDE } from '../data/bodyPickGlintStride';
import { BODY_PICK_INITIAL_POINTS } from '../data/bodyPickInitialPoints';
import { BODY_PICK_SLOT_STRIDE } from '../data/bodyPickSlotStride';

/** The GPU bytes of point-pick call `slot`, made the first time a submit reaches that many calls. */
export function bodyPickPointCall(pick: Ready<BodyPickDef>, slot: number): BodyPickPointCall {
  const { device, resources } = pick;
  let call = resources.pointCalls.get(slot);
  if (call === undefined) {
    call = {
      uniforms: createResource(
        device,
        uniformBuffer(`body-pick-point-uniform-${slot}`, BODY_PICK_SLOT_STRIDE),
      ),
      instances: createResource(
        device,
        growableBuffer(
          `body-pick-point-instances-${slot}`,
          BODY_PICK_INITIAL_POINTS * BODY_PICK_GLINT_STRIDE,
          GPUBufferUsage.VERTEX,
        ),
      ),
    };
    resources.pointCalls.set(slot, call);
  }
  return call;
}
