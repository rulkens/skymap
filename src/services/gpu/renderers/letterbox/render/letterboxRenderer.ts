/**
 * letterboxRenderer — the film look's mask as frame code, so a capture of the
 * swap texture carries it. One covering triangle drawn twice, each time under
 * a scissor rect cut to one bar; no bindings, no blend, opaque black.
 */

import type { LetterboxRenderer } from '../../../../../@types/rendering/LetterboxRenderer';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { letterboxPipeline } from './pipelines/letterboxPipeline';

export function createLetterboxRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): LetterboxRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'letterbox',
      pipelines: { bars: letterboxPipeline(opts) },
      resources: {},
    }),
  );
}
