import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/scalarVolume/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/scalarVolume/fragment.wesl?static';

export const VOLUME_REGION_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 2);
