import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/aurora/bandPreview/vertexLines.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/bandPreview/fragmentLines.wesl?static';

export const BAND_PREVIEW_LINES_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
