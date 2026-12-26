import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/starPoints/vertex.wesl?static';

/** `@group(1)` of the extincted seeded-star pipeline: the τ row and kRgb, read by `vs`. */
export const STAR_EXTINCTION_POINTS_LAYOUT = bindGroupLayoutOf(VERTEX, 1);
