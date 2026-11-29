import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import type { AnatomyLabels } from '../../../@types/anatomy/AnatomyLabels';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { LayoutAnchor } from '../../../@types/anatomy/LayoutAnchor';
import { apparentThroughCornea } from './apparentThroughCornea';
import { facingAlpha } from './facingAlpha';
import { projectToPx } from './projectToPx';

/** A part's candidates a leader may end on this frame: a dot on screen, so none edge-on, behind
 * the camera, outside what the panel leaves free, or hidden (`isShown`). */
export function visibleAnchorsOf(
  anchors: readonly EyeAnchor[],
  view: EyeView,
  canvas: Parameters<AnatomyLabels['update']>[2],
  isShown: (anchor: EyeAnchor) => boolean,
): LayoutAnchor[] {
  const { width, height, freePx } = canvas;
  return anchors.flatMap((anchor, index): LayoutAnchor[] => {
    const facing = facingAlpha(anchor.at, anchor.normal, view.cameraPosMm);
    if (facing === 0) return [];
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
      return [];
    }
    return isShown(anchor) ? [{ index, px, facing }] : [];
  });
}
