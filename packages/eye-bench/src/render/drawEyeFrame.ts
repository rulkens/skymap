import { resizeCanvasToDisplay } from '../../../shared/src/services/gpu/device';
import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { CellDrawFlags } from '../../../../src/layers/retinalCells/chain/@types/CellDrawFlags';
import type { CellRenderer } from '../../../../src/layers/retinalCells/chain/@types/CellRenderer';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';
import type { BodyFixedPose } from '../../../../src/@types/camera/pose/BodyFixedPose';
import type { InsetsPx } from '../../../../src/@types/layout/InsetsPx';
import type { Vec2 } from '../../../shared/src/@types/math/Vec2';
import { freeRectPx } from '../anatomy/utils/freeRectPx';
import { eyeViewOf } from '../camera/utils/eyeViewOf';
import { EYE_FROM_CELL } from '../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { cellClipFromEye } from '../cell/utils/cellClipFromEye';
import { chainRevealOf } from '../../../../src/layers/retinalCells/chain/utils/chainRevealOf';
import { chainTissueWindow } from '../../../../src/layers/retinalCells/chain/utils/chainTissueWindow';
import { CELLS_FADE_BAND_MM } from '../../../../src/layers/retinalCells/chain/data/cellsFadeBandMm.constant';
import { CHROMATIN_FADE_BAND_MM } from '../../../../src/layers/retinalCells/chromatin/data/chromatinFadeBandMm.constant';
import { drawBenchFrame } from './drawBenchFrame';

/** Draws the eye's frame (`drawBenchFrame`): the eye, and when `cells` is given and the camera is
 * within their fade band (`chainRevealOf`) the cell chain at its place inside it, after the eye in
 * the same pass and depth tested against it, revealed by the retina in front of it left undrawn
 * (`chainTissueWindow`, opening with the band); then the labels over it when `labelsOn`, kept to
 * what `coverPx` leaves of the canvas; returns the passes' GPU times. */
export function drawEyeFrame(
  gpu: EyeBenchGpu,
  canvas: HTMLCanvasElement,
  camera: BodyFixedPose,
  nearCapMm: number,
  pupilRadiusMm: number,
  shiftNdc: Readonly<Vec2>,
  coverPx: InsetsPx,
  flags: EyeDrawFlags,
  cells: { readonly renderer: CellRenderer; readonly flags: CellDrawFlags } | null,
  labelsOn: boolean,
  exposureEv: number,
  bloom: BloomSettings,
  nowMs: number,
): PassTimes {
  const { presenter, renderer, labels } = gpu;
  resizeCanvasToDisplay(canvas);
  presenter.resize(canvas.width, canvas.height);
  const aspect = canvas.width / canvas.height;
  const view = eyeViewOf(camera, pupilRadiusMm, aspect, shiftNdc, nearCapMm);
  // Past the fade band the chain, its window and its labels are not there at all, so the far view
  // draws exactly as with Cells off.
  const reveal = cells === null ? 0 : chainRevealOf(CELLS_FADE_BAND_MM, view.cameraPosMm);
  const shown = reveal > 0 ? cells : null;
  // The Chromatin toggle is its master switch; on, it comes in over its own, nearer band.
  const chainFlags = shown && {
    ...shown.flags,
    chromatin: shown.flags.chromatin * chainRevealOf(CHROMATIN_FADE_BAND_MM, view.cameraPosMm),
  };
  // One matrix for the cells and their labels, so a label's dot sits on the cell as drawn.
  const clipFromCell =
    shown === null ? null : cellClipFromEye(camera, aspect, shiftNdc, nearCapMm, EYE_FROM_CELL);
  if (labelsOn) {
    const pxScale = canvas.width / canvas.clientWidth;
    labels.update(
      { view, flags },
      shown === null || clipFromCell === null
        ? null
        : { asset: 'chain', clipFromCell, flags: shown.flags },
      {
        width: canvas.width,
        height: canvas.height,
        pxScale,
        freePx: freeRectPx(coverPx, canvas.width, canvas.height, pxScale),
      },
      nowMs,
    );
  }
  return drawBenchFrame(
    gpu,
    (pass) => {
      if (shown === null || chainFlags === null || clipFromCell === null) {
        renderer.draw(pass, view, flags);
        return;
      }
      renderer.draw(pass, view, { ...flags, tissueWindow: chainTissueWindow(reveal) });
      shown.renderer.draw(pass, view, chainFlags, clipFromCell);
    },
    labelsOn ? (overlay) => labels.draw(overlay) : undefined,
    exposureEv,
    bloom,
  );
}
