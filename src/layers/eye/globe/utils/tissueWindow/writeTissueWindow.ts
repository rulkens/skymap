import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { EyeTissueWindow } from '../../@types/tissueWindow/EyeTissueWindow';
import {
  TISSUE_WINDOW_BOUNDS_FLOATS,
  TISSUE_WINDOW_LOOK_FLOATS,
  TISSUE_WINDOW_MAX_POINTS,
  TISSUE_WINDOW_PATH_FLOATS,
  TISSUE_WINDOW_REACH_FLOATS,
  TISSUE_WINDOW_SEGMENTS_FLOATS,
} from '../../data/tissueWindow/tissueWindowLayout.constants';

// Squared length under which a segment counts as a point (tissueWindow.wesl ALONG_SIGHT_SQ_MM).
const POINT_SEGMENT_SQ_MM = 1e-12;

/** Packs `EyeTissueWindow` (eye/tissueWindow.wesl) for a camera at `cameraPosMm`, or all zero for
 *  none. The path goes in camera-relative, in f64 before the f32 store, with the per-segment
 *  scalars the shader's loop would otherwise rebuild per fragment. The bounds sphere is the
 *  shader's early out and caps how far in front of the path the window reaches: it holds the path
 *  and the farthest of its reaches round it. */
export function writeTissueWindow(
  out: Float32Array,
  window: EyeTissueWindow | null,
  cameraPosMm: Readonly<Vec3>,
): void {
  out.fill(0);
  if (window === null) return;
  const { pathMm, openMm, closedMm, clearMm, behindMm, glass } = window;
  if (pathMm.length < 2 || pathMm.length > TISSUE_WINDOW_MAX_POINTS) {
    throw new Error(`tissue window: ${pathMm.length} path points`);
  }
  out.set([glass, pathMm.length], TISSUE_WINDOW_LOOK_FLOATS);
  out.set([openMm, closedMm, clearMm, behindMm], TISSUE_WINDOW_REACH_FLOATS);
  const relative = pathMm.map((point) => point.map((value, axis) => value - cameraPosMm[axis]!));
  const dot = (a: readonly number[], b: readonly number[]) =>
    a.reduce((sum, value, axis) => sum + value * b[axis]!, 0);
  relative.forEach((q, index) => out.set([...q, dot(q, q)], TISSUE_WINDOW_PATH_FLOATS + 4 * index));
  for (let index = 0; index + 1 < relative.length; index++) {
    const start = relative[index]!;
    const along = relative[index + 1]!.map((value, axis) => value - start[axis]!);
    const lengthSq = dot(along, along);
    out.set(
      [lengthSq, dot(start, along), 1 / Math.max(lengthSq, POINT_SEGMENT_SQ_MM)],
      TISSUE_WINDOW_SEGMENTS_FLOATS + 4 * index,
    );
  }
  const centre = [0, 1, 2].map(
    (axis) => pathMm.reduce((sum, point) => sum + point[axis]!, 0) / pathMm.length,
  );
  const farthest = Math.max(
    ...pathMm.map((point) => Math.hypot(...point.map((value, axis) => value - centre[axis]!))),
  );
  out.set([...centre, farthest + Math.max(closedMm, clearMm)], TISSUE_WINDOW_BOUNDS_FLOATS);
}
