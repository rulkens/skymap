import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';

/**
 * Where the cut plane crosses a ring part's ring, as cut-face anchors: the ring is the circle round
 * the optical axis its own anchors lie on (their mean radius and height; the mesh-found ones sit on
 * it to a vertex), solved exactly against the plane. None when the plane misses it, or is no cut or
 * parallel to the ring (then an anchor on it is `cutFaceTwinsOf`'s).
 */
export function ringSectionAnchors(
  ring: readonly EyeAnchor[],
  clipPlane: EyeOpenings['clipPlane'],
): EyeAnchor[] {
  const [nx, ny, nz, offset] = clipPlane;
  const radiusMm = ring.reduce((sum, { at }) => sum + Math.hypot(at[0], at[1]), 0) / ring.length;
  const zMm = ring.reduce((sum, { at }) => sum + at[2], 0) / ring.length;
  // nx r cos t + ny r sin t = offset - nz z, i.e. reach cos(t - phi) = rest.
  const reach = radiusMm * Math.hypot(nx, ny);
  const rest = offset - nz * zMm;
  if (reach === 0 || Math.abs(rest) > reach) return [];
  const phi = Math.atan2(ny, nx);
  const swing = Math.acos(rest / reach);
  return [phi + swing, phi - swing].map((t) => ({
    at: [radiusMm * Math.cos(t), radiusMm * Math.sin(t), zMm],
    normal: [nx, ny, nz],
    onCut: true,
  }));
}
