import type { PickDebugOverlayDef } from './PickDebugOverlayDef';
import type { Renderer } from './Renderer';

/**
 * Colour-maps the r32uint pick texture over the tone-mapped swap chain, drawn by
 * `drawPickBufferOverlay`. The pick texture is invisible by design; when hover or pick looks
 * wrong this shows what the pick pass rasterised, one hue per source and one brightness per
 * instance. Toggled by `debug.overlays['pick-buffer']`.
 */
export type PickDebugOverlayRenderer = Renderer<PickDebugOverlayDef>;
