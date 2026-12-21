/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { MissionsRuntime } from './@types/MissionsRuntime';

export function destroy(runtime: MissionsRuntime): void {
  destroyRenderer(runtime.glintRenderer);
}
