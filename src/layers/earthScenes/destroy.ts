import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { EarthScenesRuntime } from './@types/EarthScenesRuntime';

/** WebGPU frees nothing on GC, so the renderer is released by hand. */
export function destroy(runtime: EarthScenesRuntime): void {
  destroyRenderer(runtime.glintRenderer);
}
