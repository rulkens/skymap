import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';

/** The mesh vertex nearest the axis radius `radiusMm` at azimuth `azimuthRad` (from +x toward +y),
 * on the front of the globe (z above `minZMm`). Distance is judged along the surface's own arc,
 * so a small radius does not let the azimuth go unread. */
export function surfacePointAt(
  part: EyeMeshPart,
  radiusMm: number,
  azimuthRad: number,
  minZMm: number,
): EyeAnchor {
  let best = -1;
  let bestCost = Infinity;
  for (let i = 0; i + 2 < part.positions.length; i += 3) {
    if (part.positions[i + 2]! <= minZMm) continue;
    const x = part.positions[i]!;
    const y = part.positions[i + 1]!;
    const r = Math.hypot(x, y);
    const turn = Math.atan2(
      Math.sin(Math.atan2(y, x) - azimuthRad),
      Math.cos(Math.atan2(y, x) - azimuthRad),
    );
    const cost = (r - radiusMm) ** 2 + (radiusMm * turn) ** 2;
    if (cost < bestCost) {
      bestCost = cost;
      best = i;
    }
  }
  if (best < 0) throw new Error('surfacePointAt: no vertex in front of the cut');
  const p = part.positions;
  const n = part.normals;
  return {
    at: [p[best]!, p[best + 1]!, p[best + 2]!],
    normal: [n[best]!, n[best + 1]!, n[best + 2]!],
  };
}
