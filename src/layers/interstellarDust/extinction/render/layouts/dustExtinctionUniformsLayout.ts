import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/dustExtinction/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/dustExtinction/fragment.wesl?static';

/** `@group(0)`: the view slot's DustExtinctionUniforms. */
export const DUST_EXTINCTION_UNIFORMS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
