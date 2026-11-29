import type { EyeTissueWindow } from '../../@types/tissueWindow/EyeTissueWindow';
import {
  TISSUE_WINDOW_BOUNDS_FLOATS,
  TISSUE_WINDOW_LOOK_FLOATS,
  TISSUE_WINDOW_MAX_POINTS,
  TISSUE_WINDOW_PATH_FLOATS,
  TISSUE_WINDOW_REACH_FLOATS,
} from '../../data/tissueWindow/tissueWindowLayout.constants';

/** Packs `EyeTissueWindow` (eye/tissueWindow.wesl), or all zero for none. The bounds sphere is the
 *  shader's early out and caps how far in front of the path the window reaches: it holds the path
 *  and the farthest of its reaches round it. */
export function writeTissueWindow(out: Float32Array, window: EyeTissueWindow | null): void {
  out.fill(0);
  if (window === null) return;
  const { pathMm, openMm, closedMm, clearMm, behindMm, glass } = window;
  if (pathMm.length < 2 || pathMm.length > TISSUE_WINDOW_MAX_POINTS) {
    throw new Error(`tissue window: ${pathMm.length} path points`);
  }
  out[TISSUE_WINDOW_LOOK_FLOATS] = glass;
  out.set([openMm, closedMm, clearMm, behindMm], TISSUE_WINDOW_REACH_FLOATS);
  pathMm.forEach((point, index) => out.set([...point, 1], TISSUE_WINDOW_PATH_FLOATS + 4 * index));
  const centre = [0, 1, 2].map(
    (axis) => pathMm.reduce((sum, point) => sum + point[axis]!, 0) / pathMm.length,
  );
  const farthest = Math.max(
    ...pathMm.map((point) => Math.hypot(...point.map((value, axis) => value - centre[axis]!))),
  );
  out.set([...centre, farthest + Math.max(closedMm, clearMm)], TISSUE_WINDOW_BOUNDS_FLOATS);
}
