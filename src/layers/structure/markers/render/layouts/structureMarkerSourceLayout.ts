import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import HALO from '../../../../../services/gpu/shaders/structureMarker/halo.wesl?static';
import RING from '../../../../../services/gpu/shaders/structureMarker/ring.wesl?static';
import RING_PICK from '../../../../../services/gpu/shaders/structureMarker/ringPick.wesl?static';

export const MARKER_SOURCE_LAYOUT = bindGroupLayoutOf([HALO, RING, RING_PICK], 2);
