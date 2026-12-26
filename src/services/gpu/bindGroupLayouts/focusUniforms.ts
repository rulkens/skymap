import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/galaxyCatalog/points/vertex.wesl?static';
import FRAGMENT from '../shaders/galaxyCatalog/points/colorFragment.wesl?static';

/**
 * FocusUniforms (focus mode) at the points' `@group(3)`. Every focus-aware pipeline lists this
 * object (the impostor disks bind it at group 1), so the one shared focus bind group binds in all.
 * Vertex-only: the focus alpha folds into the per-vertex intensity.
 */
export const FOCUS_UNIFORMS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 3);
