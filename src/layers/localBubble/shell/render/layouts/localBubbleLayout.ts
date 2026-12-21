import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import SHELL from '../../../../../services/gpu/shaders/localBubble/shell.wesl?static';

export const LOCAL_BUBBLE_LAYOUT = bindGroupLayoutOf(SHELL, 0);
