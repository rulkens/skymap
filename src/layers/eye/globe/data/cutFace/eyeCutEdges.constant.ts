import type { EyeCutEdge } from '../../@types/cutFace/EyeCutEdge';
import type { EyeCutEdgeWidths } from '../../@types/cutFace/EyeCutEdgeWidths';

/**
 * EYE_CUT_EDGES — the cut-edge modes. The lip is half the sclera's thinnest wall (0.4 mm), so it
 * rounds the rim without reaching through it; the ghost reaches past a wall's thickness, enough to
 * read as dissolving rather than as a second edge.
 */
export const EYE_CUT_EDGES: Record<EyeCutEdge, EyeCutEdgeWidths> = {
  crisp: { bevelMm: 0, ghostMm: 0 },
  rounded: { bevelMm: 0.2, ghostMm: 0 },
  ghost: { bevelMm: 0, ghostMm: 0.8 },
};
