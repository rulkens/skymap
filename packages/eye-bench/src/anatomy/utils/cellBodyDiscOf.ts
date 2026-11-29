import type { CellLabelSet } from '../../../@types/anatomy/CellLabelSet';
import type { CellLabelView } from '../../../@types/anatomy/CellLabelView';
import type { ScreenDisc } from '../../../@types/anatomy/ScreenDisc';
import { cameraFromClip } from '../../chromatin/utils/cameraFromClip';
import { CELL_PARTS_MIN_SPAN_CSS_PX } from '../data/anatomy.constants';
import { projectToPx } from './projectToPx';

/** The ganglion cell's body on screen, the outline the layout keeps text off where the eye's own
 * gives none (the camera inside it, or the cell scene), as the eye's silhouette is figured. Null
 * with the camera inside the body's sphere or it behind the camera, and while it is smaller than
 * its parts' names wait for (CELL_PARTS_MIN_SPAN_CSS_PX): a speck of an outline would shrink the
 * layout's margins (a share of the outline's radius) to nothing. */
export function cellBodyDiscOf(
  cells: CellLabelView,
  set: CellLabelSet,
  width: number,
  height: number,
  focalPx: number,
  pxScale: number,
): ScreenDisc | null {
  if (set.body === null) return null;
  const { centre, radius } = set.body;
  const c = cameraFromClip(cells.clipFromCell);
  const range = Math.hypot(centre[0] - c[0], centre[1] - c[1], centre[2] - c[2]);
  const centrePx = projectToPx(cells.clipFromCell, centre, width, height);
  if (range <= radius || centrePx === null) return null;
  const radiusPx = (focalPx * radius) / Math.sqrt(range ** 2 - radius ** 2);
  return 2 * radiusPx < CELL_PARTS_MIN_SPAN_CSS_PX * pxScale ? null : { centrePx, radiusPx };
}
