import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapFluidVelocity.wesl?static';

export const FLUID_VELOCITY_LAYOUT = bindGroupLayoutOf(SHADER, 0, {
  // 32-bit float: not filterable, read by textureLoad only.
  prevTex: { sampleType: 'unfilterable-float' },
  armForcingTex: { sampleType: 'unfilterable-float' },
});
