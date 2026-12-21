/** destroy — WebGPU frees nothing on GC, so the renderers are released by hand. */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { BlackHolesRuntime } from './@types/BlackHolesRuntime';

export function destroy(runtime: BlackHolesRuntime): void {
  runtime.lensRenderer.destroy();
  destroyRenderer(runtime.markerRenderer);
}
