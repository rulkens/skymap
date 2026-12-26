import type { TraceEllipse } from '../../@types/galaxyStructure/TraceEllipse';
import type { DiscAlignment } from '../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../@types/trace/DiscGeometry';
import { ellipseFromAxes } from '../ui/trace/utils/ellipseFromAxes';
import { photoToDisc } from '../ui/trace/utils/photoToDisc';

/**
 * An ellipse seen in the photo, given by its centre and the ends of two conjugate
 * semi-diameters (pixels), as it lies in the disc's plane.
 */
export function toDiscPlane(
  disc: DiscGeometry,
  alignment: DiscAlignment,
  centre: readonly [number, number],
  first: readonly [number, number],
  second: readonly [number, number],
): TraceEllipse {
  const [cx, cy] = photoToDisc(disc, alignment, ...centre);
  // The two photo semi-axes, carried into the disc plane: the columns of a 2x2 map.
  const [ax, ay] = photoToDisc(disc, alignment, ...first);
  const [bx, by] = photoToDisc(disc, alignment, ...second);
  const { a, b, angle } = ellipseFromAxes([ax - cx, ay - cy], [bx - cx, by - cy]);
  // Of the two ends of the long axis, the one within a quarter turn of +x.
  return { x: cx, y: cy, a, b, angle: angle - Math.PI * Math.round(angle / Math.PI) };
}
