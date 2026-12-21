import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/aurora/bandBake/vertexFootprint.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/aurora/bandBake/fragmentFootprint.wesl?static';

export const BAND_STROKES_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
