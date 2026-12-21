import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/sampledTrail/fragment.wesl?static';

export const SAMPLED_TRAIL_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0, {
  // One buffer holds every trail's uniforms; each draw binds its slot by offset.
  uniforms: { hasDynamicOffset: true },
});
