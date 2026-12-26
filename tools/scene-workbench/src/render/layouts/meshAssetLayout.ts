import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import FRAGMENT from '../shaders/texturedMesh/fragment.wesl?static';

export const MESH_ASSET_LAYOUT = bindGroupLayoutOf(FRAGMENT, 1);
