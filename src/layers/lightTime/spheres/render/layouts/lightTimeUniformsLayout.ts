import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/lightTime/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/lightTime/fragment.wesl?static';

export const LIGHT_TIME_UNIFORMS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
