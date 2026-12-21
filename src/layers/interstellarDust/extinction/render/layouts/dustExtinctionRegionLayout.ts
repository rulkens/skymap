import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/dustExtinction/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/dustExtinction/fragment.wesl?static';

/** `@group(2)`: the detail region's box, texture and sampler. */
export const DUST_EXTINCTION_REGION_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 2);
