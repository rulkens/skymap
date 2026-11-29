import type { InsetsPx } from '../../../../../src/@types/layout/InsetsPx';
import type { ScreenRectPx } from '../../../../../src/@types/rendering/ScreenRectPx';

/** What the panel leaves of the canvas, in device px: the covers are CSS px, the canvas is not. */
export function freeRectPx(
  coverPx: InsetsPx,
  widthPx: number,
  heightPx: number,
  pxScale: number,
): ScreenRectPx {
  return {
    x0: coverPx.left * pxScale,
    y0: coverPx.top * pxScale,
    x1: widthPx - coverPx.right * pxScale,
    y1: heightPx - coverPx.bottom * pxScale,
  };
}
