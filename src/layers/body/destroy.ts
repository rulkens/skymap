import type { BodyRuntime } from './@types/BodyRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/**
 * the wakes that would land on a stopped loop (the readout's trailing one, the
 * marker's pointer listener), then the tile stream (it owns two atlases once engaged), then the slots, then
 * the renderers they write, in reverse construction order. Core's asset queue lets an
 * in-flight fetch run out, so without the cancel its commit would land on a destroyed
 * renderer; WebGPU frees nothing on GC, so the renderers are released by hand.
 */
export function destroy(runtime: BodyRuntime): void {
  runtime.readoutGate.cancel();
  runtime.terrainPickCursor.destroy();
  runtime.surfaceTiles.stream.destroy();
  runtime.atlasSlot.cancel();
  runtime.earthMeshSlot.cancel();
  for (const slot of runtime.textureSlots.values()) slot.cancel();
  destroyRenderer(runtime.bodyGlintRenderer);
  destroyRenderer(runtime.atmosphereRenderer);
  destroyRenderer(runtime.cloudShellRenderer);
  destroyRenderer(runtime.ringRenderer);
  destroyRenderer(runtime.planetRenderer);
  destroyRenderer(runtime.texturedBodyRenderer);
  destroyRenderer(runtime.terrainPickMarkerRenderer);
  destroyRenderer(runtime.surfaceTileRenderer);
  destroyRenderer(runtime.earthRenderer);
}
