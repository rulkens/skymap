import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { CellSightFrame } from '../../../@types/anatomy/CellSightFrame';
import { segmentHitsBvh } from '../../utils/mesh/segmentHitsBvh';
import { CELL_ANCHOR_END_GAP_UM } from '../data/anatomy.constants';

/** Whether a cell label may point at `anchor`: its part drawn, its point not cut away, the thing
 * it names big enough on screen (its bounding radius against the distance, the size rule), and no
 * drawn opaque part on the sight line; the cheap tests first, the trees last. */
export function isCellAnchorShown(anchor: CellAnchor, frame: CellSightFrame): boolean {
  const { at } = anchor;
  if (frame.parts[anchor.partId] !== true) return false;
  const [nx, ny, nz, w] = frame.cut;
  if (nx * at[0] + ny * at[1] + nz * at[2] > w) return false;
  const c = frame.cameraUm;
  const distance2 = (at[0] - c[0]) ** 2 + (at[1] - c[1]) ** 2 + (at[2] - c[2]) ** 2;
  if (anchor.radiusUm ** 2 < frame.minRadiusPerUm ** 2 * distance2) return false;
  for (const { partId, bvh } of frame.occluders) {
    if (frame.parts[partId] !== true) continue;
    // Only the anchor's own part may lie within its gap: a mitochondrion's centre is not hidden by
    // its own surface, but is by the nuclear envelope it hugs.
    const gap = partId === anchor.partId ? anchor.gapUm : CELL_ANCHOR_END_GAP_UM;
    if (segmentHitsBvh(bvh, c, at, gap, frame.cut)) return false;
  }
  return true;
}
