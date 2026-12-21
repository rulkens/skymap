/**
 * destroy — WebGPU frees nothing on GC, so every handle is released by
 * hand, in reverse construction order.
 */

import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import { destroyField } from './field/stages/utils/destroyField';
import { releaseMilkyWayCloud } from './cloud/utils/releaseMilkyWayCloud';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';

export function destroy(runtime: MilkyWayRuntime): void {
  destroyField(runtime.field, runtime.fieldState);
  destroyRenderer(runtime.additiveUpsample);
  destroyRenderer(runtime.cloudRenderer);
  releaseMilkyWayCloud(runtime.cloud);
  destroyRenderer(runtime.pickRenderer);
}
