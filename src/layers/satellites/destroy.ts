import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { SatellitesRuntime } from './@types/SatellitesRuntime';

/** the worker, the pending wake and the GPU buffers are freed by hand; nothing here is GC'd. */
export function destroy(runtime: SatellitesRuntime): void {
  runtime.cancelWake();
  runtime.propagator.stop();
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.pickRenderer);
  destroyRenderer(runtime.orbitRenderer);
}
