import type { LetterboxDef } from '../../../../../../@types/rendering/LetterboxDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { Size } from '../../../../../../@types/rendering/Size';

/**
 * Draw the film look's bars: a frame taller than `aspect` gets top and bottom bars, a wider one
 * left and right bars, so the picture keeps the ratio either way. Bar size is in TARGET pixels
 * (`target`), floored so the picture never loses a row to rounding.
 */
export function drawLetterbox(
  pass: GPURenderPassEncoder,
  letterbox: Ready<LetterboxDef>,
  { width, height }: Size,
  aspect: number,
): void {
  const rowPx = Math.floor((height - width / aspect) / 2);
  const columnPx = Math.floor((width - height * aspect) / 2);
  if (rowPx <= 0 && columnPx <= 0) return;
  pass.setPipeline(letterbox.pipelines.bars);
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
