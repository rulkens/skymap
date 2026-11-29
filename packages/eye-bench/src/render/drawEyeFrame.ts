import { resizeCanvasToDisplay } from '../../../shared/src/services/gpu/device';
import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';
import type { BodyFixedPose } from '../../../../src/@types/camera/pose/BodyFixedPose';
import type { InsetsPx } from '../../../../src/@types/layout/InsetsPx';
import type { Vec2 } from '../../../shared/src/@types/math/Vec2';
import { freeRectPx } from '../anatomy/utils/freeRectPx';
import { eyeViewOf } from '../camera/utils/eyeViewOf';
import { drawBenchFrame } from './drawBenchFrame';

/** Draws the eye's frame (`drawBenchFrame`), the labels over it when `labelsOn`, kept to what
 * `coverPx` leaves of the canvas; returns the passes' GPU times. */
export function drawEyeFrame(
  gpu: EyeBenchGpu,
  canvas: HTMLCanvasElement,
  camera: BodyFixedPose,
  pupilRadiusMm: number,
  shiftNdc: Readonly<Vec2>,
  coverPx: InsetsPx,
  flags: EyeDrawFlags,
  labelsOn: boolean,
  exposureEv: number,
  bloom: BloomSettings,
  nowMs: number,
): PassTimes {
  const { presenter, renderer, labels } = gpu;
  resizeCanvasToDisplay(canvas);
  presenter.resize(canvas.width, canvas.height);
  const view = eyeViewOf(camera, pupilRadiusMm, canvas.width / canvas.height, shiftNdc);
  if (labelsOn) {
    const pxScale = canvas.width / canvas.clientWidth;
    labels.update(
      view,
      pupilRadiusMm,
      {
        width: canvas.width,
        height: canvas.height,
        pxScale,
        freePx: freeRectPx(coverPx, canvas.width, canvas.height, pxScale),
      },
      nowMs,
      flags,
    );
  }
  return drawBenchFrame(
    gpu,
    (pass) => renderer.draw(pass, view, flags),
    labelsOn ? (overlay) => labels.draw(overlay) : undefined,
    exposureEv,
    bloom,
  );
}
