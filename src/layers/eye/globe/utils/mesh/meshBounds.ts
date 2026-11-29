import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';

/** The axis-aligned box round `parts`, mm: its minimum and maximum corners. */
export function meshBounds(parts: readonly EyeMeshPart[]): readonly [Vec3, Vec3] {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { positions } of parts) {
    for (let i = 0; i < positions.length; i++) {
      const axis = i % 3;
      min[axis] = Math.min(min[axis]!, positions[i]!);
      max[axis] = Math.max(max[axis]!, positions[i]!);
    }
  }
  return [min, max];
}
