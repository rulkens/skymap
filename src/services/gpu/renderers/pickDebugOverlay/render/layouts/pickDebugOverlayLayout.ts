import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/pickDebugOverlay/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/pickDebugOverlay/fragment.wesl?static';

export const PICK_DEBUG_OVERLAY_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
