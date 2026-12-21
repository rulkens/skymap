import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/lidarPoint/vertex.wesl?static';

/** Group 0 of every scene pipeline; only the vertex stages read `cam`, and each declares it at binding 0 (lidarPoint stands for all). */
export const SCENE_CAMERA_LAYOUT = bindGroupLayoutOf(VERTEX, 0);
