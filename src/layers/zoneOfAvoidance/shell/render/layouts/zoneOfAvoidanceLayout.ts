import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/zoneOfAvoidance/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/zoneOfAvoidance/fragment.wesl?static';
import FRAGMENT_PICK from '../../../../../services/gpu/shaders/zoneOfAvoidance/fragmentPick.wesl?static';

export const ZONE_OF_AVOIDANCE_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT, FRAGMENT_PICK], 0);
