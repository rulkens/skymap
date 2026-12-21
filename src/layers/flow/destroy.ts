import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { FlowRuntime } from './@types/FlowRuntime';

/** WebGPU frees nothing on GC, so the renderer is released by hand. */
export function destroy(runtime: FlowRuntime): void {
  destroyRenderer(runtime.renderer);
}
