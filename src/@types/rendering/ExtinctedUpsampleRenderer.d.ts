import type { ExtinctedUpsampleDef } from './ExtinctedUpsampleDef';
import type { Renderer } from './Renderer';

/** `UpsampleRenderer` for a glow the dust dims; drawn by `drawExtinctedUpsample`. A view with no dust row draws the plain `UpsampleRenderer` instead. */
export type ExtinctedUpsampleRenderer = Renderer<ExtinctedUpsampleDef>;
