import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import BLIT from '../../../../shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';

export const CUBE_FACE_BLIT_LAYOUT = bindGroupLayoutOf(BLIT, 0);
