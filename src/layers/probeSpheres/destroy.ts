/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { ProbeSpheresRuntime } from './@types/ProbeSpheresRuntime';

export function destroy(runtime: ProbeSpheresRuntime): void {
  destroyRenderer(runtime.glintRenderer);
}
