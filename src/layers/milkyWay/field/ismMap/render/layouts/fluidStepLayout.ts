import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidStep.wesl?static';

export const FLUID_STEP_LAYOUT = bindGroupLayoutOf(SHADER, 0, {
  // 32-bit float: not filterable, read by textureLoad only.
  prevTex: { sampleType: 'unfilterable-float' },
  velocityTex: { sampleType: 'unfilterable-float' },
  starsVelocityTex: { sampleType: 'unfilterable-float' },
});
