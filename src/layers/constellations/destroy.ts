/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import type { ConstellationsRuntime } from './@types/ConstellationsRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: ConstellationsRuntime): void {
  destroyRenderer(runtime.renderer);
}
