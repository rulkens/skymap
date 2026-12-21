import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { MARKER_CAMERA_LAYOUT } from './structureMarkerCameraLayout';
import { MARKER_SOURCE_LAYOUT } from './structureMarkerSourceLayout';

/**
 * Halo, ring and ring-pick share this layout, so one bind group is valid against each. Group 1
 * is unused by the shaders but must be the canonical fade layout: draw-time validation compares
 * it with whatever fade group the previous HDR pass left bound there.
 */
export const MARKER_LAYOUT = [MARKER_CAMERA_LAYOUT, FADE_UNIFORMS_LAYOUT, MARKER_SOURCE_LAYOUT];
