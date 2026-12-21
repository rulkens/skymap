import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/constellations/vertex.wesl?static';
import FRAGMENT from '../shaders/constellations/fragment.wesl?static';

/**
 * The universal `@group(1)` FadeUniforms layout: every fade-aware pipeline lists this one object,
 * so a single bind group binds in all of them. Fragment-only: opacity multiplies fragment alpha.
 */
export const FADE_UNIFORMS_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 1);
