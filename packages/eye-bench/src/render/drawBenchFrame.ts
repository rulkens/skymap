import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';

/** One frame of whichever scene `drawScene` records into the scene pass: bloomed (as the app's
 * frame: on the HDR scene, before the tone map) and presented, `drawOverlay` over it; returns the
 * passes' GPU times. The canvas and the presenter are already sized. */
export function drawBenchFrame(
  { device, presenter, timer, presentTimer, bloomTimer }: EyeBenchGpu,
  drawScene: (pass: GPURenderPassEncoder) => void,
  drawOverlay: ((pass: GPURenderPassEncoder) => void) | undefined,
  exposureEv: number,
  bloom: BloomSettings,
): PassTimes {
  const encoder = device.createCommandEncoder({ label: 'eye-bench-frame' });
  const pass = presenter.beginScene(encoder, timer?.timestampWrites);
  drawScene(pass);
  pass.end();
  timer?.resolve(encoder);
  if (bloom.enabled) {
    presenter.bloom(encoder, bloom, bloomTimer?.timestampWrites);
    bloomTimer?.resolve(encoder);
  }
  presenter.present(encoder, exposureEv, drawOverlay, presentTimer?.timestampWrites);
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
