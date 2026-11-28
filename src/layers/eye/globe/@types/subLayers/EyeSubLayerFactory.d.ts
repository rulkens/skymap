import type { EyeSubLayerContext } from './EyeSubLayerContext';
import type { EyeSubLayerDraw } from './EyeSubLayerDraw';

/** Builds one sub-layer's draw from the renderer's shared context. */
export type EyeSubLayerFactory = (context: EyeSubLayerContext) => EyeSubLayerDraw;
