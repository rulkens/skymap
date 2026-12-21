/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import type { LightTimeRuntime } from './@types/LightTimeRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: LightTimeRuntime): void {
  destroyRenderer(runtime.renderer);
}
