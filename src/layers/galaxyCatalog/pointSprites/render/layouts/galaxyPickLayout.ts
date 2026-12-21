import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/points/pickFragment.wesl?static';

export const GALAXY_PICK_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
