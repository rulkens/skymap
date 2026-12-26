import type { AuroraBand } from '../@types/AuroraBand';
import type { BandPreviewFrame } from '../@types/BandPreviewFrame';
import type { BandPreviewScissor } from '../@types/BandPreviewScissor';

/** Where the strip lies: the lines' copies round the periodic axis run past its ends. */
export function bandPreviewLinesScissor(
  { viewportPx, stripWidthPx, zoom }: BandPreviewFrame,
  { size }: AuroraBand,
): BandPreviewScissor {
  const width = Math.min(viewportPx[0], Math.round(stripWidthPx));
  const height = Math.min(viewportPx[1], Math.ceil(((width * size[1]) / size[0]) * zoom));
  return { x: 0, y: viewportPx[1] - height, width, height };
}
