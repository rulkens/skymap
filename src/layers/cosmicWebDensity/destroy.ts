/** destroy — WebGPU frees nothing on GC, so every handle is released by hand. The slots go first
 *  (releasing one aborts a fetch in flight, so no late commit lands on the destroyed renderer or
 *  mask). The regions free their own textures: the renderer only borrows them. */

import type { CosmicWebDensityRuntime } from './@types/CosmicWebDensityRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: CosmicWebDensityRuntime): void {
  for (const slot of Object.values(runtime.slots)) slot.release();
  runtime.jitterMaskSlot.release();
  runtime.regions.destroy();
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.levels);
  destroyRenderer(runtime.upsample);
}
