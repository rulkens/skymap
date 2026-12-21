import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/constellations/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/constellations/fragment.wesl?static';

export const CONSTELLATION_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
