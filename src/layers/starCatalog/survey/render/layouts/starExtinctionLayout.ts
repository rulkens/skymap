import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/fragment.wesl?static';

/** `@group(3)` of the extincted survey pipelines: the τ row and kRgb, read by `vs` and `fsLinear`. */
export const STAR_EXTINCTION_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 3);
