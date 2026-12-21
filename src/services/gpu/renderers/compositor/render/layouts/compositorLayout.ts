import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/compositor/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/compositor/fragment.wesl?static';

export const COMPOSITOR_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
