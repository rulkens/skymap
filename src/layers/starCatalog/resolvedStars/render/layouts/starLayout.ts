import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/star/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/star/fragment.wesl?static';

export const STAR_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
