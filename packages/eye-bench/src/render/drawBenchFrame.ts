import type { BloomSettings } from '../../../../src/@types/settings/BloomSettings';
import type { EyeBenchGpu } from '../../@types/render/EyeBenchGpu';
import type { PassTimes } from '../../@types/render/PassTimes';

/** One frame of whichever scene `drawScene` records into the scene pass: bloomed (as the app's
 * frame: on the HDR scene, before the tone map) and presented, `drawOverlay` over it; returns the
 * passes' GPU times. The canvas and the presenter are already sized. */
export function drawBenchFrame(
  { device, presenter, timing, passTimings }: EyeBenchGpu,
  drawScene: (pass: GPURenderPassEncoder) => void,
  drawOverlay: ((pass: GPURenderPassEncoder) => void) | undefined,
  exposureEv: number,
  bloom: BloomSettings,
): PassTimes {
  const encoder = device.createCommandEncoder({ label: 'eye-bench-frame' });
  const timingFrame = timing.beginFrame();
  const pass = presenter.beginScene(encoder, timing.descriptorFor('scene'));
  drawScene(pass);
  pass.end();
  if (bloom.enabled) presenter.bloom(encoder, bloom, timing.descriptorFor('bloom'));
  presenter.present(encoder, exposureEv, drawOverlay, timing.descriptorFor('present'));
  timing.endFrame(timingFrame, encoder);
  device.queue.submit([encoder.finish()]);
  const rows = passTimings();
  const row = (slot: string) => rows.find((timed) => timed.slot === slot);
  return {
    eyeAverage: row('scene')?.ms ?? null,
    eyeLast: row('scene')?.lastMs ?? null,
    presentAverage: row('present')?.ms ?? null,
    bloomAverage: bloom.enabled ? (row('bloom')?.ms ?? null) : null,
  };
}
