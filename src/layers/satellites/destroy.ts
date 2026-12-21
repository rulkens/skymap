/** destroy — the worker, the pending wake and the GPU buffers are freed by hand; nothing here is GC'd. */
import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { SatellitesRuntime } from './@types/SatellitesRuntime';

export function destroy(runtime: SatellitesRuntime): void {
  runtime.cancelWake();
  runtime.propagator.stop();
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.pickRenderer);
  destroyRenderer(runtime.orbitRenderer);
}
