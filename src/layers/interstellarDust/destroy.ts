/** destroy — WebGPU frees nothing on GC. The region host detaches its texture from every sink before
 *  it frees it; releasing the slot aborts a fetch in flight and frees the committed pyramid. */

import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';

export function destroy(runtime: InterstellarDustRuntime): void {
  runtime.regions.destroy();
  runtime.volume.release();
}
