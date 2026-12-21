/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import type { CosmicWebFilamentsRuntime } from './@types/CosmicWebFilamentsRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: CosmicWebFilamentsRuntime): void {
  destroyRenderer(runtime.renderer);
}
