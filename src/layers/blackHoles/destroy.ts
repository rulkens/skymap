import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { BlackHolesRuntime } from './@types/BlackHolesRuntime';

/** WebGPU frees nothing on GC, so the renderers are released by hand. */
export function destroy(runtime: BlackHolesRuntime): void {
  destroyRenderer(runtime.lensRenderer);
  destroyRenderer(runtime.markerRenderer);
}
