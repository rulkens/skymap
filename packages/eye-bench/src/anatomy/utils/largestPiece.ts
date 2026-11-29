import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';

/** The piece of a part with the most vertices, `except` aside; null when no other piece exists. */
export function largestPiece(part: CellRoleMesh, except: number | null): number | null {
  const sizes = new Uint32Array(part.components.count);
  for (const piece of part.components.ofVertex) sizes[piece] = sizes[piece]! + 1;
  let best: number | null = null;
  sizes.forEach((size, piece) => {
    if (piece !== except && (best === null || size > sizes[best]!)) best = piece;
  });
  return best;
}
