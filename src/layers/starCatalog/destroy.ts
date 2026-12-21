import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { StarCatalogRuntime } from './@types/StarCatalogRuntime';

/**
 * WebGPU releases nothing on GC, so every renderer is destroyed by
 * hand, in reverse construction order; the chunk streams go first, so no
 * landing chunk writes into a destroyed renderer.
 */
export function destroy(runtime: StarCatalogRuntime): void {
  for (const stream of runtime.chunkStreams.values()) stream.destroy();
  runtime.chunkStreams.clear();
  destroyRenderer(runtime.aggregateUpsample);
  destroyRenderer(runtime.starPointRenderer);
  destroyRenderer(runtime.starRenderer);
  destroyRenderer(runtime.pickRenderer);
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.extinction);
}
