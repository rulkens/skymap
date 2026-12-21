import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/ring/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/ring/fragment.wesl?static';

export const RING_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
