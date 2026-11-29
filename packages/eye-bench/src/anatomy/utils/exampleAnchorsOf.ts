import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import {
  CELL_EXAMPLE_SIZE_QUANTILE,
  CELL_EXAMPLES_PER_DIRECTION,
} from '../data/anatomy.constants';
import { boundingSphereOf } from './boundingSphereOf';
import { pieceVertices } from './pieceVertices';

/** The 26 directions to a cube's faces, edges and corners from its centre, unit length. */
const DIRECTIONS: readonly Vec3[] = [-1, 0, 1]
  .flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Vec3 => [x, y, z])))
  .filter(([x, y, z]) => x !== 0 || y !== 0 || z !== 0)
  .map(([x, y, z]) => {
    const length = Math.hypot(x, y, z);
    return [x / length, y / length, z / length];
  });

/**
 * One example of a part made of many pieces (a mitochondrion of hundreds), as candidates the
 * layout picks one of: of the largest pieces (CELL_EXAMPLE_SIZE_QUANTILE), the few lying farthest
 * out in each of DIRECTIONS (CELL_EXAMPLES_PER_DIRECTION), at their centres. The outermost pieces
 * sit just under the membrane, so from any side one is in plain view, mostly unhidden by the
 * rest; each candidate is sized by its own piece. Ties go to the lower piece number: deterministic.
 */
export function exampleAnchorsOf(part: CellRoleMesh): CellAnchor[] {
  const { count, ofVertex } = part.components;
  const p = part.mesh.positions;
  const sizes = new Float64Array(count);
  const sums = new Float64Array(3 * count);
  for (let v = 0; v < ofVertex.length; v++) {
    const piece = ofVertex[v]!;
    sizes[piece] = sizes[piece]! + 1;
    for (let k = 0; k < 3; k++) sums[3 * piece + k] = sums[3 * piece + k]! + p[3 * v + k]!;
  }
  const least = Float64Array.from(sizes).sort()[Math.floor(count * CELL_EXAMPLE_SIZE_QUANTILE)]!;
  const eligible = Array.from({ length: count }, (_, piece) => piece).filter(
    (piece) => sizes[piece]! >= least,
  );
  const chosen = new Map<number, CellAnchor>();
  for (const direction of DIRECTIONS) {
    const out = (piece: number): number =>
      (sums[3 * piece]! * direction[0] +
        sums[3 * piece + 1]! * direction[1] +
        sums[3 * piece + 2]! * direction[2]) /
      sizes[piece]!;
    const outermost = [...eligible].sort((a, b) => out(b) - out(a) || a - b);
    for (const piece of outermost.slice(0, CELL_EXAMPLES_PER_DIRECTION)) {
      if (chosen.has(piece)) continue;
      const { centre, radius } = boundingSphereOf([{ part, vertices: pieceVertices(part, piece) }]);
      // Its centre, which its own surface does not hide (the gap), so the dot sits on the blob.
      chosen.set(piece, {
        at: centre,
        normal: [0, 0, 0],
        anySide: true,
        partId: part.partId,
        radiusUm: radius,
        gapUm: radius,
      });
    }
  }
  return [...chosen.values()];
}
