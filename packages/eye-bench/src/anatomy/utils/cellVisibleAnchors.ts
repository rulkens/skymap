import type { AnatomyLabels } from '../../../@types/anatomy/AnatomyLabels';
import type { CellLabelSet } from '../../../@types/anatomy/CellLabelSet';
import type { CellLabelView } from '../../../@types/anatomy/CellLabelView';
import type { CellSightFrame } from '../../../@types/anatomy/CellSightFrame';
import type { EyeLabelView } from '../../../@types/anatomy/EyeLabelView';
import type { LayoutAnchor } from '../../../@types/anatomy/LayoutAnchor';
import { cameraFromClip } from '../../chromatin/utils/cameraFromClip';
import { cutInCell } from '../../chromatin/utils/cutInCell';
import { EYE_CENTRE_MM } from '../../data/eyeBench.constants';
import { CELL_LABEL_MIN_SPAN_CSS_PX, CELL_PARTS_MIN_SPAN_CSS_PX } from '../data/anatomy.constants';
import { CELL_LABELS } from '../data/cellLabels.constant';
import { isCellAnchorShown } from './isCellAnchorShown';
import { visibleAnchorsOf } from './visibleAnchorsOf';

/**
 * Per row of CELL_LABELS, its anchors in sight this frame (`isCellAnchorShown`), none before its
 * set has loaded, while the camera is under the eye's pigment epithelium, or for a cell's part
 * while that cell's body spans less than CELL_PARTS_MIN_SPAN_CSS_PX. Everything is in the
 * file's µm and projected by the very clip matrix its renderer draws with, so the dots sit on the
 * cells to the f32 rounding of that matrix (folded in f64, `cellClipFromEye`), not of the eye's.
 */
export function cellVisibleAnchors(
  eye: EyeLabelView | null,
  cells: CellLabelView | null,
  set: CellLabelSet | undefined,
  canvas: Parameters<AnatomyLabels['update']>[2],
  focalPx: number,
): (readonly LayoutAnchor[])[] {
  const none = CELL_LABELS.map(() => []);
  if (cells === null || set === undefined) return none;
  if (eye !== null && set.floorRadiusMm !== null) {
    const c = eye.view.cameraPosMm;
    const r = Math.hypot(c[0] - EYE_CENTRE_MM[0], c[1] - EYE_CENTRE_MM[1], c[2] - EYE_CENTRE_MM[2]);
    if (r > set.floorRadiusMm) return none;
  }
  const cameraUm = cameraFromClip(cells.clipFromCell);
  const sight: CellSightFrame = {
    parts: cells.flags.parts,
    cut: cutInCell(cells.flags.clipPlane, set.placement),
    cameraUm,
    minRadiusPerUm: (CELL_LABEL_MIN_SPAN_CSS_PX * canvas.pxScale) / (2 * focalPx),
    occluders: set.occluders,
  };
  const view = { viewProj: cells.clipFromCell, cameraPosMm: cameraUm };
  const bodyRadiusPerUm = (CELL_PARTS_MIN_SPAN_CSS_PX * canvas.pxScale) / (2 * focalPx);
  return set.anchors.map((anchors, i) => {
    const body = set.bodies[i];
    const far =
      body != null &&
      body.radius <
        bodyRadiusPerUm *
          Math.hypot(
            body.centre[0] - cameraUm[0],
            body.centre[1] - cameraUm[1],
            body.centre[2] - cameraUm[2],
          );
    return far
      ? []
      : visibleAnchorsOf(anchors, view, canvas, (anchor) => isCellAnchorShown(anchor, sight));
  });
}
