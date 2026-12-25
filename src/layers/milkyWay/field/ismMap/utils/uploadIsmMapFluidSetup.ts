import type { Ready } from '../../../../../@types/rendering/Ready';
import { ensureBufferBytes } from '../../../../../services/gpu/resources/ensureBufferBytes';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import type { IsmMapDef } from '../@types/IsmMapDef';
import type { IsmMapFluidSetupInput } from '../render/@types/IsmMapFluidSetupInput';
import { ISM_MAP_AZ } from '../data/ismMapAz';
import { ISM_MAP_RINGS } from '../data/ismMapRings';
import { ismTexture } from '../resident/utils/ismTexture';
import { ISM_MAP_FLUID_CONSTANTS } from '../render/uniforms/ismMapFluidConstants';
import { ISM_MAP_FLUID_STEP_INDEX } from '../render/uniforms/ismMapFluidStepIndex';
import { ismMapFluidEventWindow } from './ismMapFluidEventWindow';
import { packIsmMapFluidEvents } from './packIsmMapFluidEvents';

/**
 * What a fluid run uploads once, on its first chunk: the constants, the forcing field, the events
 * and the per-step index ring (one aligned slot per step, so a later chunk never overwrites what
 * an earlier one still reads). The chunks only bind them.
 */
export function uploadIsmMapFluidSetup(
  ism: Ready<IsmMapDef>,
  { fluid, grid, armForcing, events }: IsmMapFluidSetupInput,
): void {
  const { device, resources } = ism;
  writeUniformBuffer(device, resources.fluidConstants, ISM_MAP_FLUID_CONSTANTS, {
    ...fluid,
    rMin: grid.rMin,
    rMax: grid.rMax,
  });
  device.queue.writeTexture(
    { texture: ismTexture(ism, 'armForcing') },
    armForcing,
    { bytesPerRow: ISM_MAP_AZ * 4 },
    [ISM_MAP_AZ, ISM_MAP_RINGS],
  );
  const packedEvents = packIsmMapFluidEvents(events);
  // A zero-length write and bind range is valid: an empty run satisfies no event's age window.
  if (packedEvents.byteLength > 0) device.queue.writeBuffer(resources.fluidEvents, 0, packedEvents);

  const stride = device.limits.minUniformBufferOffsetAlignment;
  const stepIndex = ensureBufferBytes(device, resources.fluidStepIndex, fluid.steps * stride);
  for (let step = 0; step < fluid.steps; step++) {
    const { start, end } = ismMapFluidEventWindow(events, step, fluid.impulseDuration);
    writeUniformBuffer(
      device,
      stepIndex,
      ISM_MAP_FLUID_STEP_INDEX,
      { step, activeStart: start, activeEnd: end },
      step * stride,
    );
  }
}
