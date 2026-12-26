import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';
import PICK_FRAGMENT from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/pickFragment.wesl?static';
import FRAGMENT from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/fragment.wesl?static';

export const PROCEDURAL_DISK_LAYOUT = bindGroupLayoutOf([VERTEX, PICK_FRAGMENT, FRAGMENT], 0);
