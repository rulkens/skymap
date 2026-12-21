import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { AsteroidsRuntime } from './@types/AsteroidsRuntime';

/** releasing the slot aborts a fetch in flight and drops the catalog; then the GPU side. */
export function destroy(runtime: AsteroidsRuntime): void {
  runtime.slot.release();
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.pickRenderer);
  destroyRenderer(runtime.orbitRenderer);
  destroyRenderer(runtime.solver);
}
