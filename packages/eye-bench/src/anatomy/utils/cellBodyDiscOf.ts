import type { CellLabelSet } from '../../../@types/anatomy/CellLabelSet';
import type { CellLabelView } from '../../../@types/anatomy/CellLabelView';
import type { ScreenDisc } from '../../../@types/anatomy/ScreenDisc';
import { cameraFromClip } from '../../../../../src/layers/retinalCells/chromatin/utils/cameraFromClip';
import { CELL_PARTS_MIN_SPAN_CSS_PX } from '../data/anatomy.constants';
import { enclosingDisc } from './enclosingDisc';
import { projectToPx } from './projectToPx';

/** The outline the layout keeps text off where the eye's own gives none (the camera inside it, or
 * the cell scene), as the eye's silhouette is figured: the disc round every drawn cell body whose
 * centre is on screen, so a name does not land on the cell beside the one it names. Null with the
 * camera inside a body or none on screen, and while it is smaller than the parts' names wait for
 * (CELL_PARTS_MIN_SPAN_CSS_PX): a speck of an outline would shrink the layout's margins (a share of
 * the outline's radius) to nothing. */
export function cellBodyDiscOf(
  cells: CellLabelView,
  set: CellLabelSet,
  width: number,
  height: number,
  focalPx: number,
  pxScale: number,
): ScreenDisc | null {
  const c = cameraFromClip(cells.clipFromCell);
  let disc: ScreenDisc | null = null;
  for (const { parts, sphere } of set.cellBodies) {
    if (!parts.some((part) => cells.flags.parts[part] === true)) continue;
    const { centre, radius } = sphere;
    const range = Math.hypot(centre[0] - c[0], centre[1] - c[1], centre[2] - c[2]);
    if (range <= radius) return null;
    const centrePx = projectToPx(cells.clipFromCell, centre, width, height);
    if (centrePx === null) continue;
    const [x, y] = centrePx;
    if (x < 0 || x > width || y < 0 || y > height) continue;
    const radiusPx = (focalPx * radius) / Math.sqrt(range ** 2 - radius ** 2);
    disc = disc === null ? { centrePx, radiusPx } : enclosingDisc(disc, { centrePx, radiusPx });
  }
  return disc === null || 2 * disc.radiusPx < CELL_PARTS_MIN_SPAN_CSS_PX * pxScale ? null : disc;
}
