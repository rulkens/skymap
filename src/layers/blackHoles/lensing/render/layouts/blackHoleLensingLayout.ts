import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/blackHoleLensing/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/blackHoleLensing/fragment.wesl?static';

export const BLACK_HOLE_LENSING_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0, {
  // r32float is not filterable: the fragment only textureLoads the LUT.
  lutTex: { sampleType: 'unfilterable-float' },
});
