import type { TraceEllipse } from '../../../../@types/galaxyStructure/TraceEllipse';
import type { DiscAlignment } from '../../../../famous-curator/@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../../famous-curator/@types/trace/DiscGeometry';
import { photoToDisc } from '../../../../famous-curator/ui/trace/utils/photoToDisc';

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
  const u = [ax - cx, ay - cy] as const;
  const v = [bx - cx, by - cy] as const;
  const sxx = u[0] * u[0] + v[0] * v[0];
  const syy = u[1] * u[1] + v[1] * v[1];
  const sxy = u[0] * u[1] + v[0] * v[1];
  const spread = Math.hypot((sxx - syy) / 2, sxy);
  return {
    x: cx,
    y: cy,
    a: Math.sqrt((sxx + syy) / 2 + spread),
    b: Math.sqrt(Math.max(0, (sxx + syy) / 2 - spread)),
    angle: 0.5 * Math.atan2(2 * sxy, sxx - syy),
  };
}
