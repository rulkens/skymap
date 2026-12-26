import { bindGroupLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/starCatalog/pickFragment.wesl?static';

/** The survey render pipelines' `@group(1)`: how a draw reads the cut's lists. */
export const STAR_CUT_DRAW_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 1);
