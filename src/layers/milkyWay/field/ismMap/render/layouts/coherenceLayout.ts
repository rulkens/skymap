import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHADER from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapOrientationCoherence.wesl?static';

export const COHERENCE_LAYOUT = bindGroupLayoutOf(SHADER, 0, {
  // 32-bit float: not filterable, read by textureLoad only.
  srcTex: { sampleType: 'unfilterable-float' },
});
