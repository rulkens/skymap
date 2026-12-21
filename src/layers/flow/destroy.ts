/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { FlowRuntime } from './@types/FlowRuntime';

export function destroy(runtime: FlowRuntime): void {
  destroyRenderer(runtime.renderer);
}
