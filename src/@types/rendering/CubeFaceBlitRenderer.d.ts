import type { CubeFaceBlitDef } from './CubeFaceBlitDef';
import type { Renderer } from './Renderer';

/**
 * Paints one capture face with a cube sampled through a basis: the once-baked solar-system
 * sky laid under a probe's own capture, so the probe's host is drawn over a sky rather than
 * over black. Drawn by `drawCubeFaceBlit`.
 */
export type CubeFaceBlitRenderer = Renderer<CubeFaceBlitDef>;
