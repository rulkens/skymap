import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';

/** The mesh vertex whose direction from `centre` is nearest `direction` (a unit vector). */
export function surfacePointToward(
  part: EyeMeshPart,
  centre: Readonly<Vec3>,
  direction: Readonly<Vec3>,
): EyeAnchor {
  let best = -1;
  let bestDot = -Infinity;
  for (let i = 0; i + 2 < part.positions.length; i += 3) {
    const dx = part.positions[i]! - centre[0];
    const dy = part.positions[i + 1]! - centre[1];
    const dz = part.positions[i + 2]! - centre[2];
    const dot =
      (dx * direction[0] + dy * direction[1] + dz * direction[2]) / Math.hypot(dx, dy, dz);
    if (dot > bestDot) {
      bestDot = dot;
      best = i;
    }
  }
  const p = part.positions;
  const n = part.normals;
  return {
    at: [p[best]!, p[best + 1]!, p[best + 2]!],
    normal: [n[best]!, n[best + 1]!, n[best + 2]!],
  };
}
