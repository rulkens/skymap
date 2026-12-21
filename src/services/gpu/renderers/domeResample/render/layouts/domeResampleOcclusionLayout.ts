import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/domeResample/vertex.wesl?static';
import FRAGMENT_OCCLUSION from '../../../../shaders/domeResample/fragmentOcclusion.wesl?static';

export const DOME_RESAMPLE_OCCLUSION_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT_OCCLUSION], 0, {
  // 32-bit float: not filterable, read by textureLoad only.
  faceMasks: { sampleType: 'unfilterable-float' },
});
