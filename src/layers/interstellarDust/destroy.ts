/** destroy — WebGPU frees nothing on GC. The slots go first (releasing one aborts a fetch in flight,
 *  so no late commit lands), then the region host, which detaches its texture from every sink
 *  before it frees it; the marches next, and the mask last, since their bind groups use it. */

import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';

export function destroy(runtime: InterstellarDustRuntime): void {
  runtime.volume.release();
  runtime.jitterMaskSlot.release();
  runtime.regions.destroy();
  runtime.extinction.destroy();
  runtime.glow.destroy();
  runtime.jitterMask.destroy();
}
