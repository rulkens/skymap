import type { CosmicWebFilamentsRuntime } from './@types/CosmicWebFilamentsRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/** WebGPU frees nothing on GC, so the renderer is released by hand. */
export function destroy(runtime: CosmicWebFilamentsRuntime): void {
  destroyRenderer(runtime.renderer);
}
