const PANEL_RESERVE = 512;
/** Views narrower than this, CSS px, give the strip their whole width: the panel fills them. */
const NARROW_VIEW = 1024;

/**
 * The debug panel's width with its margin, CSS px (`DebugPanel.module.css`): the Fluid view
 *  is picked there, so the panel is open and would cover the strip's end.
 *
 * The band preview strip's width from the view's left edge, in target pixels.
 */
export function previewStripWidthPx(viewWidthPx: number, pixelRatio: number): number {
  const reserved = viewWidthPx >= NARROW_VIEW * pixelRatio ? PANEL_RESERVE * pixelRatio : 0;
  return viewWidthPx - reserved;
}
