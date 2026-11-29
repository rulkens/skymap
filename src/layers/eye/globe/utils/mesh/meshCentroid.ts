import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';

/** The mean vertex position of `parts`, mm. */
export function meshCentroid(parts: readonly EyeMeshPart[]): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  let count = 0;
  for (const { positions } of parts) {
    for (let i = 0; i < positions.length; i += 3) {
      sum[0] += positions[i]!;
      sum[1] += positions[i + 1]!;
      sum[2] += positions[i + 2]!;
    }
    count += positions.length / 3;
  }
  return [sum[0] / count, sum[1] / count, sum[2] / count];
}
