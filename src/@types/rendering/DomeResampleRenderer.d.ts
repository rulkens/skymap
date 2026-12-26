import type { DomeResampleDef } from './DomeResampleDef';
import type { Renderer } from './Renderer';

/**
 * Fisheye-resamples the dome's five per-face layers into one image, once per frame: the colour
 * faces into `hdr` (`drawDomeResample`), the occlusion masks into `dome-occlusion`
 * (`drawDomeOcclusionResample`).
 */
export type DomeResampleRenderer = Renderer<DomeResampleDef>;
