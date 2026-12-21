import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/stellarStreams/streaks/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/stellarStreams/streaks/fragment.wesl?static';

export const STELLAR_STREAMS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 0);
