import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/domeResample/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/domeResample/fragment.wesl?static';

export const DOME_RESAMPLE_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
