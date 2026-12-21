import type { SurfaceTileRendererOptions } from './SurfaceTileRendererOptions';
import type { SurfaceTileVariantName } from './SurfaceTileVariantName';

/** `surfaceTilePipeline`'s options: the renderer's, plus the fragment variant and the cull mode (a capture face mirrors winding, `viewFlipsWinding`). */
export type SurfaceTilePipelineOptions = SurfaceTileRendererOptions & {
  readonly variant: SurfaceTileVariantName;
  readonly cullMode: 'back' | 'front';
};
