/**
 * destroy — WebGPU frees nothing on GC, so every handle is released by
 * hand, in reverse construction order.
 */

import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: MilkyWayRuntime): void {
  runtime.fieldHost.destroy();
  destroyRenderer(runtime.additiveUpsample);
  runtime.cloudRenderer.destroy();
  runtime.cloud.destroy();
  runtime.pickRenderer.destroy();
}
