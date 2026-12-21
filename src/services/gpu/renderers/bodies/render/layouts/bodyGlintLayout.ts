import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/bodies/bodyGlint/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/bodyGlint/fragment.wesl?static';

export const BODY_GLINT_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
