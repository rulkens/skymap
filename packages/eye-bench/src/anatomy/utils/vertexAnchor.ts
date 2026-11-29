import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { CellRoleMesh } from '../../../@types/anatomy/CellRoleMesh';
import { CELL_ANCHOR_END_GAP_UM } from '../data/anatomy.constants';

/** A cell part's vertex `v` as a label anchor: its place and unit normal, naming a thing `radiusUm` across. */
export function vertexAnchor(part: CellRoleMesh, v: number, radiusUm: number): CellAnchor {
  const { positions: p, normals: n } = part.mesh;
  const length = Math.hypot(n[3 * v]!, n[3 * v + 1]!, n[3 * v + 2]!) || 1;
  return {
    at: [p[3 * v]!, p[3 * v + 1]!, p[3 * v + 2]!],
    normal: [n[3 * v]! / length, n[3 * v + 1]! / length, n[3 * v + 2]! / length],
    partId: part.partId,
    radiusUm,
    gapUm: CELL_ANCHOR_END_GAP_UM,
  };
}
