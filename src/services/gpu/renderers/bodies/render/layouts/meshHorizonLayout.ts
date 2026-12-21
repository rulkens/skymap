import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/bodies/meshBody/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/meshBody/fragment.wesl?static';

export const MESH_HORIZON_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 2);
