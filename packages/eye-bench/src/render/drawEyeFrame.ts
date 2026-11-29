import { resizeCanvasToDisplay } from '../../../shared/src/services/gpu/device';
import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { CellDrawFlags } from '../../@types/cell/CellDrawFlags';
import type { CellRenderer } from '../../@types/cell/CellRenderer';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';
import type { BodyFixedPose } from '../../../../src/@types/camera/pose/BodyFixedPose';
import type { InsetsPx } from '../../../../src/@types/layout/InsetsPx';
import type { Vec2 } from '../../../shared/src/@types/math/Vec2';
import { freeRectPx } from '../anatomy/utils/freeRectPx';
import { eyeViewOf } from '../camera/utils/eyeViewOf';
import { EYE_FROM_CELL } from '../cell/data/eyeFromCell.constant';
import { cellClipFromEye } from '../cell/utils/cellClipFromEye';
import { chainTissueWindow } from '../cell/utils/chainTissueWindow';
import { drawBenchFrame } from './drawBenchFrame';

const CHAIN_TISSUE_WINDOW = chainTissueWindow();

/** Draws the eye's frame (`drawBenchFrame`): the eye, and when `cells` is given the cell chain at
 * its place inside it, after the eye in the same pass and depth tested against it, with the retina
 * in front of it left undrawn (`chainTissueWindow`); then the labels over it when `labelsOn`, kept
 * to what `coverPx` leaves of the canvas; returns the passes' GPU times. */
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
  // One matrix for the cells and their labels, so a label's dot sits on the cell as drawn.
  const clipFromCell =
    cells === null ? null : cellClipFromEye(camera, aspect, shiftNdc, nearCapMm, EYE_FROM_CELL);
  if (labelsOn) {
    const pxScale = canvas.width / canvas.clientWidth;
    labels.update(
      { view, flags },
      cells === null || clipFromCell === null
        ? null
        : { asset: 'chain', clipFromCell, flags: cells.flags },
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
      if (cells === null || clipFromCell === null) {
        renderer.draw(pass, view, flags);
        return;
      }
      renderer.draw(pass, view, { ...flags, tissueWindow: CHAIN_TISSUE_WINDOW });
      cells.renderer.draw(pass, view, cells.flags, clipFromCell);
    },
    labelsOn ? (overlay) => labels.draw(overlay) : undefined,
    exposureEv,
    bloom,
  );
}
