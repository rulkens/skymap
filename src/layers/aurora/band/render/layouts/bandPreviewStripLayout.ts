import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/aurora/bandPreview/vertexStrip.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/bandPreview/fragmentStrip.wesl?static';

export const BAND_PREVIEW_STRIP_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
