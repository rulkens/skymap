import { bindGroupLayoutOf } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import FRAGMENT from '../../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentBare.wesl?static';

/** Group 1: the site bodies' sun shadows on this ground (`lib/meshShadow.wesl`). */
export const SURFACE_TILE_MESH_SHADOW_LAYOUT = bindGroupLayoutOf(FRAGMENT, 1);
