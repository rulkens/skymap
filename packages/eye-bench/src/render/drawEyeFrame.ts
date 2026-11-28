import { resizeCanvasToDisplay } from '../../../shared/src/services/gpu/device';
import type { EyeDrawFlags } from '../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';
import type { BodyFixedPose } from '../../../../src/@types/camera/pose/BodyFixedPose';
import { eyeViewOf } from '../camera/utils/eyeViewOf';
import { panelRectPx } from '../utils/dom/panelRectPx';

/** Draws, blooms (as the app's frame: on the HDR scene, before the tone map) and presents one
 * frame, the labels over it when `labelsOn`; returns the passes' GPU times. */
export function drawEyeFrame(
  { device, renderer, presenter, labels, timer, presentTimer, bloomTimer }: EyeBenchGpu,
  canvas: HTMLCanvasElement,
  camera: BodyFixedPose,
  pupilRadiusMm: number,
  flags: EyeDrawFlags,
  labelsOn: boolean,
  exposureEv: number,
  bloom: BloomSettings,
  nowMs: number,
  panel: HTMLElement | null,
): PassTimes {
  resizeCanvasToDisplay(canvas);
  presenter.resize(canvas.width, canvas.height);
  const view = eyeViewOf(camera, pupilRadiusMm, canvas.width / canvas.height);
  if (labelsOn) {
    labels.update(
      view,
      pupilRadiusMm,
      {
        width: canvas.width,
        height: canvas.height,
        pxScale: canvas.width / canvas.clientWidth,
        avoidPx: panelRectPx(panel, canvas),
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
