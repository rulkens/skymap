import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import type { AnatomyLabels } from '../../../@types/anatomy/AnatomyLabels';
import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { LayoutAnchor } from '../../../@types/anatomy/LayoutAnchor';
import { apparentThroughCornea } from './apparentThroughCornea';
import { facingAlpha } from './facingAlpha';
import { projectToPx } from './projectToPx';

/** A part's candidates a leader may end on this frame: a dot on screen, so none edge-on, behind
 * the camera, outside what the panel leaves free, or hidden (`isShown`); a blob's centre (`anySide`)
 * faces every way. `view` is in the anchors' own frame: the eye's mm, or a cell file's µm with its
 * clip matrix. */
export function visibleAnchorsOf<
  A extends Pick<EyeAnchor, 'at' | 'normal' | 'behindCornea'> & Pick<CellAnchor, 'anySide'>,
>(
  anchors: readonly A[],
  view: Pick<EyeView, 'viewProj' | 'cameraPosMm'>,
  canvas: Parameters<AnatomyLabels['update']>[2],
  isShown: (anchor: A) => boolean,
): LayoutAnchor[] {
  const { width, height, freePx } = canvas;
  // A loop, not a flatMap: a rejected candidate allocates nothing, and a cell has hundreds.
  const visible: LayoutAnchor[] = [];
  anchors.forEach((anchor, index) => {
    const facing = anchor.anySide ? 1 : facingAlpha(anchor.at, anchor.normal, view.cameraPosMm);
    if (facing === 0) return;
    const seenAt = anchor.behindCornea
      ? apparentThroughCornea(view.cameraPosMm, anchor.at)
      : anchor.at;
    const px = projectToPx(view.viewProj, seenAt, width, height);
    if (
      px == null ||
      px[0] < freePx.x0 ||
      px[0] > freePx.x1 ||
      px[1] < freePx.y0 ||
      px[1] > freePx.y1
    ) {
      return;
    }
    if (isShown(anchor)) visible.push({ index, px, facing });
  });
  return visible;
}
