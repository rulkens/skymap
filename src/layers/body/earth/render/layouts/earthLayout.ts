import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/earth/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/earth/fragment.wesl?static';

/** Binding 0 uniforms, 1 sampler, then one texture per map kind: the `mapLayers` contract (`EARTH_MAP_KINDS` holds the binding numbers). */
export const EARTH_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
