import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../shaders/selectionRing/vertex.wesl?static';
import FRAGMENT_OCCLUDE from '../../../../shaders/selectionRing/fragmentOcclude.wesl?static';
import FRAGMENT from '../../../../shaders/selectionRing/fragment.wesl?static';

export const SELECTION_RING_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT_OCCLUDE, FRAGMENT], 0);
