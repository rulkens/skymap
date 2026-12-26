import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/labels/vertexOccludeMask.wesl?static';
import FRAGMENT from '../../../../shaders/labels/fragmentOccludeMask.wesl?static';

export const LABEL_OCCLUSION_MASK_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 1, {
  // 32-bit float: not filterable, read by textureLoad only.
  occlusionMaskTex: { sampleType: 'unfilterable-float' },
});
