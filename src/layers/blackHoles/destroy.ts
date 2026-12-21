import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { BlackHolesRuntime } from './@types/BlackHolesRuntime';

/** The LUT slot is cancelled first so its commit cannot land on a freed renderer; WebGPU frees nothing on GC, so the renderers are released by hand. */
export function destroy(runtime: BlackHolesRuntime): void {
  runtime.lutSlot.cancel();
  destroyRenderer(runtime.lensRenderer);
  destroyRenderer(runtime.markerRenderer);
}
