/** destroy — WebGPU frees nothing on GC, so the renderers are released by hand. */

import type { EyeRuntime } from './@types/EyeRuntime';

export function destroy(runtime: EyeRuntime): void {
  runtime.glintRenderer.destroy();
  runtime.eye.slot.release();
}
