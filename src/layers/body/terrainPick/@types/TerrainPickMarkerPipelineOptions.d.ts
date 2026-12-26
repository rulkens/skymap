import type { TerrainPickMarkerRendererOptions } from './TerrainPickMarkerRendererOptions';

/** `terrainPickMarkerPipeline`'s options: the renderer's, plus which of the two draws (they differ only in fragment entry point and depth state). */
export type TerrainPickMarkerPipelineOptions = TerrainPickMarkerRendererOptions & {
  readonly variant: 'occluded' | 'marker';
};
