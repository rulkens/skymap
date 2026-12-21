import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/bodies/meshShadow/vertex.wesl?static';

export const MESH_SHADOW_LAYOUT = bindGroupLayoutOf(VERTEX, 0);
