/**
 * destroy — WebGPU frees nothing on GC, so every handle is released by
 * hand, in reverse construction order.
 */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import { releaseMilkyWayCloud } from './cloud/utils/releaseMilkyWayCloud';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';

export function destroy(runtime: MilkyWayRuntime): void {
  runtime.fieldHost.destroy();
  destroyRenderer(runtime.additiveUpsample);
  destroyRenderer(runtime.cloudRenderer);
  releaseMilkyWayCloud(runtime.cloud);
  destroyRenderer(runtime.pickRenderer);
}
