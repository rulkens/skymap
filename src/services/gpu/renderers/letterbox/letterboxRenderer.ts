/**
 * letterboxRenderer — the film look's mask as frame code, so a capture of the
 * swap texture carries it. One covering triangle drawn twice, each time under
 * a scissor rect cut to one bar; no bindings, no blend, opaque black. A frame
 * taller than the aspect gets top and bottom bars, a wider one left and right
 * bars, so the picture keeps the ratio either way. Bar size is in TARGET
 * pixels, floored so the picture never loses a row to rounding.
 */

import type { LetterboxRenderer } from '../../../../@types/rendering/LetterboxRenderer';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { Size } from '../../../../@types/rendering/Size';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { letterboxPipeline } from './letterboxRendererPipelines';

export function createLetterboxRenderer(init: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
}): LetterboxRenderer {
  const { device, targetFormat } = init;

  const spec = letterboxPipeline(targetFormat);

  function draw(pass: GPURenderPassEncoder, { width, height }: Size, aspect: number): void {
    const rowPx = Math.floor((height - width / aspect) / 2);
    const columnPx = Math.floor((width - height * aspect) / 2);
    if (rowPx <= 0 && columnPx <= 0) return;
    pass.setPipeline(pipeline(device, spec));
    if (rowPx > 0) {
      pass.setScissorRect(0, 0, width, rowPx);
      pass.draw(3);
      pass.setScissorRect(0, height - rowPx, width, rowPx);
      pass.draw(3);
    } else {
      pass.setScissorRect(0, 0, columnPx, height);
      pass.draw(3);
      pass.setScissorRect(width - columnPx, 0, columnPx, height);
      pass.draw(3);
    }
    pass.setScissorRect(0, 0, width, height);
  }

  function destroy(): void {}

  const renderer: LetterboxRenderer = {
    label: 'letterboxRenderer',
    draw,
    pipelineSpecs: [spec],
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
