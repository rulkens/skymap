import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { ensureBufferBytes } from '../../../../../../services/gpu/resources/ensureBufferBytes';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import type { IsmMapFluidChunkInput } from '../@types/IsmMapFluidChunkInput';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ISM_MAP_WORKGROUP_SIZE } from '../../data/ismMapWorkgroupSize';
import { ismTexture } from '../../resident/utils/ismTexture';
import { ISM_MAP_FLUID_EVENT_STRIDE } from '../../utils/packIsmMapFluidEvents';
import { FLUID_STEP_LAYOUT } from '../layouts/fluidStepLayout';
import { FLUID_VELOCITY_LAYOUT } from '../layouts/fluidVelocityLayout';

const GROUPS_X = ISM_MAP_AZ / ISM_MAP_WORKGROUP_SIZE;
const GROUPS_Y = ISM_MAP_RINGS / ISM_MAP_WORKGROUP_SIZE;

/**
 * A chunk of the fluid generator: steps `from` to `to` of one run, in one pass. A step is two
 * dispatches (velocity into `fluidVelocity`, then advect and difference it); a storage write is
 * ordered against a later read within a pass. Step 0 only seeds, so it skips the velocity
 * dispatch. Binds the step-index ring the run's setup wrote; writes nothing itself.
 */
export const dispatchIsmMapFluid: DispatchFn<IsmMapDef, [input: IsmMapFluidChunkInput]> = (
  pass,
  ism,
  { from, to, events },
) => {
  const { device, resources, pipelines } = ism;
  const [stateA, stateB] = [ismTexture(ism, 'fluidStateA'), ismTexture(ism, 'fluidStateB')];
  const velocity = ismTexture(ism, 'fluidVelocity');
  const starsVelocity = ismTexture(ism, 'fluidStarsVelocity');
  const stride = device.limits.minUniformBufferOffsetAlignment;
  const stepIndex = ensureBufferBytes(device, resources.fluidStepIndex, to * stride);
  const eventBytes = events.length * ISM_MAP_FLUID_EVENT_STRIDE * 4;

  for (let s = from; s < to; s++) {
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
          events: { buffer: resources.fluidEvents, size: Math.max(eventBytes, 4) },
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
};
