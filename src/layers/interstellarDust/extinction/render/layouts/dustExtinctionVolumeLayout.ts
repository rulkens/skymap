import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/dustExtinction/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/dustExtinction/fragment.wesl?static';

/** `@group(1)`: the pyramid, its sampler, the jitter mask and the occupancy texture. */
export const DUST_EXTINCTION_VOLUME_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 1);
