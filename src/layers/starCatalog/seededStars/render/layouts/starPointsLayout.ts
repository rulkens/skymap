import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/starPoints/fragment.wesl?static';

export const STAR_POINTS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
