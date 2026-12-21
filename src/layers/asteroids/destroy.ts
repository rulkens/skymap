/** destroy — releasing the slot aborts a fetch in flight and drops the catalog; then the GPU side. */
import { destroyRenderer } from '../../services/gpu/destroyRenderer';
import type { AsteroidsRuntime } from './@types/AsteroidsRuntime';

export function destroy(runtime: AsteroidsRuntime): void {
  runtime.slot.release();
  destroyRenderer(runtime.renderer);
  destroyRenderer(runtime.pickRenderer);
  destroyRenderer(runtime.orbitRenderer);
  destroyRenderer(runtime.solver);
}
