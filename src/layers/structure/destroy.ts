import type { StructureRuntime } from './@types/StructureRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

/**
 * WebGPU frees nothing on GC, so both marker renderers are released
 * by hand. The slot holds CPU data only, and no Layer releases one at teardown.
 */
export function destroy(runtime: StructureRuntime): void {
  destroyRenderer(runtime.nearRenderer);
  destroyRenderer(runtime.cosmoRenderer);
}
