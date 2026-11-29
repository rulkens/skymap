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

/** Draws, blooms (as the app's frame: on the HDR scene, before the tone map) and presents one
 * frame, the labels over it when `labelsOn`, kept to what `coverPx` leaves of the canvas;
 * returns the passes' GPU times. */
export function drawEyeFrame(
  { device, renderer, presenter, labels, timer, presentTimer, bloomTimer }: EyeBenchGpu,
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
  const encoder = device.createCommandEncoder({ label: 'eye-bench-frame' });
  const pass = presenter.beginScene(encoder, timer?.timestampWrites);
  renderer.draw(pass, view, flags);
  pass.end();
  timer?.resolve(encoder);
  if (bloom.enabled) {
    presenter.bloom(encoder, bloom, bloomTimer?.timestampWrites);
    bloomTimer?.resolve(encoder);
  }
  presenter.present(
    encoder,
    exposureEv,
    labelsOn ? (overlay) => labels.draw(overlay) : undefined,
    presentTimer?.timestampWrites,
  );
  presentTimer?.resolve(encoder);
  device.queue.submit([encoder.finish()]);
  timer?.collect();
  presentTimer?.collect();
  if (bloom.enabled) bloomTimer?.collect();
  return {
    eyeAverage: timer?.averageMs() ?? null,
    eyeLast: timer?.lastMs() ?? null,
    presentAverage: presentTimer?.averageMs() ?? null,
    bloomAverage: bloom.enabled ? (bloomTimer?.averageMs() ?? null) : null,
  };
}
