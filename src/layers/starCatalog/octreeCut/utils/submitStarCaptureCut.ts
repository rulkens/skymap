import type { Ready } from '../../../../@types/rendering/Ready';
import { resourcesFor } from '../../../../services/gpu/resources/resourcesFor';
import type { StarCatalogDef } from '../../survey/@types/StarCatalogDef';
import type { StarSurveyLedger } from '../../survey/@types/StarSurveyLedger';
import type { StarCutFrame } from '../@types/StarCutFrame';
import { dispatchStarCut } from '../render/dispatch/dispatchStarCut';
import { starCutSources } from './starCutSources';
import { writeStarCutUniforms } from './writeStarCutUniforms';

const NO_PLANES = new Float32Array(0);

/**
 * The capture cut of the frame's inputs (its eye, every direction, no fade) submitted at once on
 * its own encoder, queued ahead of the frame's: nothing tells a compute row a capture is
 * scheduled. The six faces of one capture share one cut, so a second call does nothing.
 */
export function submitStarCaptureCut(
  star: Ready<StarCatalogDef>,
  surveys: StarSurveyLedger,
  frame: StarCutFrame,
): void {
  const { inputs } = frame;
  if (inputs === null || frame.captured) return;
  frame.captured = true;
  const present = starCutSources(star, surveys, inputs);
  if (present.length === 0) return;
  const { device } = star;
  const encoder = device.createCommandEncoder({ label: 'star-cut-capture' });
  const pass = encoder.beginComputePass({ label: 'star-cut-capture' });
  for (const { row, entry, gpu } of present) {
    const capture = resourcesFor(device, star.resources.captureCuts, row.source, {
      octree: entry.octree,
      slots: entry.slots,
    });
    const fade = (entry.capture ??= { lastMs: null, skipped: false });
    // No frustum (six faces see every direction) and no fade (one static frame).
    writeStarCutUniforms(device, entry, capture, inputs, row, 1, NO_PLANES);
    fade.skipped = false;
    fade.lastMs = inputs.nowMs;
    dispatchStarCut(pass, star, entry, gpu, capture);
  }
  pass.end();
  device.queue.submit([encoder.finish()]);
}
