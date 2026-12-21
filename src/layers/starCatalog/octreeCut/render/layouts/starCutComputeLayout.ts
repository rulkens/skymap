import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import CUT from '../../../../../services/gpu/shaders/octree/cut.wesl?static';

export const STAR_CUT_COMPUTE_LAYOUT = bindGroupLayoutOf(CUT, 0);
