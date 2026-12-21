import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/placeDust.wesl?static';

export const PLACE_DUST_LAYOUT = bindGroupLayoutOf(SHADER, 0, {
  // 32-bit float: not filterable, read by textureLoad only.
  ismMapTex: { sampleType: 'unfilterable-float' },
  orientationTex: { sampleType: 'unfilterable-float' },
});
