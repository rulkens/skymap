import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/texturedBody/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/texturedBody/fragment.wesl?static';

export const TEXTURED_BODY_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
