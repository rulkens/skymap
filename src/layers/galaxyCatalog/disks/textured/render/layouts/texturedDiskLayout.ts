import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/vertex.wesl?static';
import FRAGMENT from '../../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/fragment.wesl?static';

export const TEXTURED_DISK_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
