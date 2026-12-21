/** destroy — WebGPU frees nothing on GC, so the renderers are released by hand. */

import type { BlackHolesRuntime } from './@types/BlackHolesRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: BlackHolesRuntime): void {
  destroyRenderer(runtime.lensRenderer);
  runtime.markerRenderer.destroy();
}
