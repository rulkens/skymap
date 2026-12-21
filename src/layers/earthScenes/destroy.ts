/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { EarthScenesRuntime } from './@types/EarthScenesRuntime';

export function destroy(runtime: EarthScenesRuntime): void {
  destroyRenderer(runtime.glintRenderer);
}
