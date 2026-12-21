import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { ensureBufferBytes } from '../../../../../../services/gpu/resources/ensureBufferBytes';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import type { IsmMapFluidDispatchInput } from '../@types/IsmMapFluidDispatchInput';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ISM_MAP_WORKGROUP_SIZE } from '../../data/ismMapWorkgroupSize';
import { buildGalaxyIsmMapArmForcing } from '../../utils/buildGalaxyIsmMapArmForcing';
import { buildGalaxyIsmMapFluidEvents } from '../../utils/buildGalaxyIsmMapFluidEvents';
import { ismTexture } from '../../resident/utils/ismTexture';
import { ismMapFluidEventWindow } from '../../utils/ismMapFluidEventWindow';
import { packIsmMapFluidEvents } from '../../utils/packIsmMapFluidEvents';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { ISM_MAP_FLUID_CONSTANTS } from '../uniforms/ismMapFluidConstants';
import { ISM_MAP_FLUID_STEP_INDEX } from '../uniforms/ismMapFluidStepIndex';
import { FLUID_PACK_LAYOUT } from '../layouts/fluidPackLayout';
import { FLUID_STEP_LAYOUT } from '../layouts/fluidStepLayout';
import { FLUID_VELOCITY_LAYOUT } from '../layouts/fluidVelocityLayout';

const GROUPS_X = ISM_MAP_AZ / ISM_MAP_WORKGROUP_SIZE;
const GROUPS_Y = ISM_MAP_RINGS / ISM_MAP_WORKGROUP_SIZE;

/**
 * The fluid generator: N advection steps, then its straight repack into the map. A step is two
 * dispatches in the one pass (velocity into `fluidVelocity`, then advect and difference it); a
 * storage write is ordered against a later read within a pass. Step 0 only seeds, so it skips
 * the velocity dispatch. The inputs (constants, forcing, events, step index) are uploaded here
 * because they exist only for this rebuild.
 */
export const dispatchIsmMapFluid: DispatchFn<IsmMapDef, [input: IsmMapFluidDispatchInput]> = (
  pass,
  ism,
  { geometry, tuning, seed, grid },
) => {
  const { device, resources, pipelines } = ism;
  const fluid = tuning.ismMapFluid;
  const [stateA, stateB] = [ismTexture(ism, 'fluidStateA'), ismTexture(ism, 'fluidStateB')];
  const velocity = ismTexture(ism, 'fluidVelocity');
  const starsVelocity = ismTexture(ism, 'fluidStarsVelocity');

  writeUniformBuffer(device, resources.fluidConstants, ISM_MAP_FLUID_CONSTANTS, {
    ...fluid,
    rMin: grid.rMin,
    rMax: grid.rMax,
  });
  device.queue.writeTexture(
    { texture: ismTexture(ism, 'armForcing') },
    buildGalaxyIsmMapArmForcing(geometry, tuning),
    { bytesPerRow: ISM_MAP_AZ * 4 },
    [ISM_MAP_AZ, ISM_MAP_RINGS],
  );
  const events = buildGalaxyIsmMapFluidEvents(geometry, tuning, seed);
  const packedEvents = packIsmMapFluidEvents(events);
  // A zero-length write and bind range is valid: an empty run satisfies no event's age window.
  if (packedEvents.byteLength > 0) device.queue.writeBuffer(resources.fluidEvents, 0, packedEvents);

  const steps = fluid.steps;
  const stride = device.limits.minUniformBufferOffsetAlignment;
  const stepIndex = ensureBufferBytes(device, resources.fluidStepIndex, steps * stride);
  for (let step = 0; step < steps; step++) {
    const { start, end } = ismMapFluidEventWindow(events, step, fluid.impulseDuration);
    writeUniformBuffer(
      device,
      stepIndex,
      ISM_MAP_FLUID_STEP_INDEX,
      { step, activeStart: start, activeEnd: end },
      step * stride,
    );
  }

  for (let s = 0; s < steps; s++) {
    const prev = s % 2 === 0 ? stateA : stateB;
    const next = s % 2 === 0 ? stateB : stateA;
    // size 12: step, activeStart, activeEnd (the packed IsmMapFluidStepIndex).
    const stepEntry = { buffer: stepIndex, offset: s * stride, size: 12 };
    if (s > 0) {
      pass.setPipeline(pipelines.fluidVelocity);
      pass.setBindGroup(
        0,
        bindGroup(device, FLUID_VELOCITY_LAYOUT, {
          fluidConstants: resources.fluidConstants,
          prevTex: prev,
          stepIdx: stepEntry,
          events: { buffer: resources.fluidEvents, size: Math.max(packedEvents.byteLength, 4) },
          armForcingTex: ismTexture(ism, 'armForcing'),
          velocityTex: velocity,
          starsVelocityTex: starsVelocity,
        }),
      );
      pass.dispatchWorkgroups(GROUPS_X, GROUPS_Y);
    }
    pass.setPipeline(pipelines.fluidStep);
    pass.setBindGroup(
      0,
      bindGroup(device, FLUID_STEP_LAYOUT, {
        fluidConstants: resources.fluidConstants,
        prevTex: prev,
        nextTex: next,
        stepIdx: stepEntry,
        velocityTex: velocity,
        starsVelocityTex: starsVelocity,
      }),
    );
    pass.dispatchWorkgroups(GROUPS_X, GROUPS_Y);
  }

  // Step 0 only seeds, so the last dispatched step is steps - 1.
  const finalState = (steps - 1) % 2 === 0 ? stateB : stateA;
  pass.setPipeline(pipelines.fluidPack);
  pass.setBindGroup(
    0,
    bindGroup(device, FLUID_PACK_LAYOUT, { srcTex: finalState, dst: ismTexture(ism, 'map') }),
  );
  pass.dispatchWorkgroups(GROUPS_X, GROUPS_Y);
};
