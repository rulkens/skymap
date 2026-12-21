import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeArmCloud.wesl?static';

export const PLACE_ARM_CLOUD_LAYOUT = bindGroupLayoutOf(SHADER, 0, {
  // 32-bit float: not filterable, read by textureLoad only.
  passThroughOrientationTex: { sampleType: 'unfilterable-float' },
});
