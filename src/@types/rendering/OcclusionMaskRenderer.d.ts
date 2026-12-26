import type { OcclusionMaskDef } from './OcclusionMaskDef';
import type { Renderer } from './Renderer';

/**
 * Writes the occlusion mask (`shaders/occlusionMask`): per pixel, how much the foreground
 * covers and how far its nearest drawn surface is, in km. Drawn by `drawOcclusionMask`.
 */
export type OcclusionMaskRenderer = Renderer<OcclusionMaskDef>;
