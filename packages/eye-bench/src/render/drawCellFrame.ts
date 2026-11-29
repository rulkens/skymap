import { resizeCanvasToDisplay } from '../../../shared/src/services/gpu/device';
import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { BodyFixedPose } from '../../../../src/@types/camera/pose/BodyFixedPose';
import type { InsetsPx } from '../../../../src/@types/layout/InsetsPx';
import type { Vec2 } from '../../../shared/src/@types/math/Vec2';
import type { CellDrawFlags } from '../../../../src/layers/retinalCells/chain/@types/CellDrawFlags';
import type { CellRenderer } from '../../../../src/layers/retinalCells/chain/@types/CellRenderer';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';
import { freeRectPx } from '../anatomy/utils/freeRectPx';
import { benchViewOf } from '../camera/utils/benchViewOf';
import { BENCH_SCENES } from '../scene/data/benchScenes.constant';
import { drawBenchFrame } from './drawBenchFrame';

/** Draws the cell scene's frame (`drawBenchFrame`) in micrometres, its labels over it when
 * `labelsOn` (the cells' only: the scene has no eye), kept to what `coverPx` leaves; with no cell
 * loaded, the empty stage, so the eye's last frame does not linger behind the missing-data note. */
export function drawCellFrame(
  gpu: EyeBenchGpu,
  cell: CellRenderer | null,
  canvas: HTMLCanvasElement,
  camera: BodyFixedPose,
  shiftNdc: Readonly<Vec2>,
  coverPx: InsetsPx,
  flags: CellDrawFlags,
  labelsOn: boolean,
  exposureEv: number,
  bloom: BloomSettings,
  nowMs: number,
): PassTimes {
  resizeCanvasToDisplay(canvas);
  gpu.presenter.resize(canvas.width, canvas.height);
  const view = benchViewOf(camera, canvas.width / canvas.height, shiftNdc, BENCH_SCENES.cell);
  const drawLabels = labelsOn && cell !== null;
  if (drawLabels) {
    const pxScale = canvas.width / canvas.clientWidth;
    gpu.labels.update(
      null,
      { asset: 'cell', clipFromCell: view.viewProj, flags },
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
    (pass) => cell?.draw(pass, view, flags),
    drawLabels ? (overlay) => gpu.labels.draw(overlay) : undefined,
    exposureEv,
    bloom,
  );
}
