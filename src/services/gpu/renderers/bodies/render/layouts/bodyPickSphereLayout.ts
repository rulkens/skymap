import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SPHERE_PICK from '../../../../shaders/bodies/spherePick.wesl?static';

export const BODY_PICK_SPHERE_LAYOUT = bindGroupLayoutOf(SPHERE_PICK, 0);
