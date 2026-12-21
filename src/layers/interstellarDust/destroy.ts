import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/** destroy — WebGPU frees nothing on GC. The slots go first (releasing one aborts a fetch in flight,
 *  so no late commit lands), then the region host, which detaches its texture before it frees it;
 *  the renderers last, the glow's with the jitter mask the march binds. */
export function destroy(runtime: InterstellarDustRuntime): void {
  runtime.volume.release();
  runtime.jitterMaskSlot.release();
  runtime.regions.destroy();
  destroyRenderer(runtime.extinction);
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.levels);
  destroyRenderer(runtime.upsample);
}
