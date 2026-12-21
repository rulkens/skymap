import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/stellarStreams/ribbonPick/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/stellarStreams/ribbonPick/fragment.wesl?static';

export const STELLAR_STREAMS_RIBBON_PICK_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
