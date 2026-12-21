import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import PICK from '../../../../shaders/labels/pick.wesl?static';

export const LABEL_PICK_LAYOUT = bindGroupLayoutOf(PICK, 0);
