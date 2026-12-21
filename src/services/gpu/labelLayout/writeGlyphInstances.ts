/**
 * writeGlyphInstances — one label's glyph quads as rows of the glyph columns, from row `start`;
 * the caller checks they fit.
 */

import type { GlyphColumns } from '../../../@types/rendering/GlyphColumns';
import type { GlyphQuad } from '../../../@types/rendering/GlyphQuad';

export function writeGlyphInstances(
  quads: readonly GlyphQuad[],
  labelIndex: number,
  fontIndex: number,
  out: GlyphColumns,
  start: number,
): void {
  let row = start;
  for (const q of quads) {
    out.localOffset[row * 2] = q.localOffsetX;
    out.localOffset[row * 2 + 1] = q.localOffsetY;
    out.localSize[row * 2] = q.localSizeW;
    out.localSize[row * 2 + 1] = q.localSizeH;
    out.uvRect[row * 4] = q.uvU0;
    out.uvRect[row * 4 + 1] = q.uvV0;
    out.uvRect[row * 4 + 2] = q.uvU1;
    out.uvRect[row * 4 + 3] = q.uvV1;
    out.labelIndex[row] = labelIndex;
    out.fontIndex[row] = fontIndex;
    row++;
  }
}
