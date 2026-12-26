import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import { destroyField } from './field/stages/utils/destroyField';
import { releaseMilkyWayCloud } from './cloud/utils/releaseMilkyWayCloud';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';

/**
 * WebGPU frees nothing on GC, so every handle is released by
 * hand, in reverse construction order.
 */
export function destroy(runtime: MilkyWayRuntime): void {
  runtime.fieldModelSlot.cancel();
  destroyField(runtime.field, runtime.fieldState);
  destroyRenderer(runtime.extinctedUpsampleRenderer);
  destroyRenderer(runtime.upsampleRenderer);
  destroyRenderer(runtime.cloudRenderer);
  releaseMilkyWayCloud(runtime.cloud);
  destroyRenderer(runtime.pickRenderer);
}
