import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { AuroraRuntime } from './@types/AuroraRuntime';

/**
 * WebGPU frees nothing on GC, so every handle is released by hand. The slot goes first:
 * releasing it frees the band the two draws read.
 */
export function destroy(runtime: AuroraRuntime): void {
  runtime.bandSlot.release();
  runtime.jitterMaskSlot.release();
  destroyRenderer(runtime.preview);
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.bandBake);
  destroyRenderer(runtime.upsample);
}
