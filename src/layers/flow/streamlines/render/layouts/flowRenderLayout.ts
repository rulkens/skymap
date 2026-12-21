import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/flow/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/flow/fragment.wesl?static';

export const FLOW_RENDER_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
