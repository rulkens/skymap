import type { ZoneOfAvoidanceRuntime } from './@types/ZoneOfAvoidanceRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/** WebGPU frees nothing on GC, so both handles are released by hand. */
export function destroy(runtime: ZoneOfAvoidanceRuntime): void {
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.upsample);
}
