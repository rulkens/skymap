import type { LightTimeRuntime } from './@types/LightTimeRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/** WebGPU frees nothing on GC, so the renderer is released by hand. */
export function destroy(runtime: LightTimeRuntime): void {
  destroyRenderer(runtime.renderer);
}
