import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/devTools/terrainPickMarker/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/devTools/terrainPickMarker/fragment.wesl?static';

export const TERRAIN_PICK_MARKER_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
