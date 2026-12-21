import type { PositionedStar } from '../@types/PositionedStar';
import { STAR_POINT_FLOATS } from '../data/starPointFloats.constants';

/**
 * The instance records for `stars`, in the order `starPoints/vertex.wesl` reads them. The vertex
 * attributes are not a WGSL struct, so `writeInstances` has no layout to write by. f64 to f32
 * narrowing is deliberate: the caller hands positions in already camera-relative.
 */
export function packStarPoints(stars: readonly PositionedStar[]): Float32Array {
  const out = new Float32Array(stars.length * STAR_POINT_FLOATS);
  stars.forEach((star, i) => {
    out.set(star.positionMpc, i * STAR_POINT_FLOATS);
    out.set(star.color, i * STAR_POINT_FLOATS + 3);
    out[i * STAR_POINT_FLOATS + 6] = star.absMag;
  });
  return out;
}
