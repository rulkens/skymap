import type { CosmicHorizonRuntime } from './@types/CosmicHorizonRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/** WebGPU frees nothing on GC, so the renderer is released by hand. */
export function destroy(runtime: CosmicHorizonRuntime): void {
  destroyRenderer(runtime.renderer);
}
