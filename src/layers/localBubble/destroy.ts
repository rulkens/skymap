/** destroy — WebGPU frees nothing on GC, so the renderer is released by hand. */

import type { LocalBubbleRuntime } from './@types/LocalBubbleRuntime';
import { destroyRenderer } from '../../services/gpu/destroyRenderer';

export function destroy(runtime: LocalBubbleRuntime): void {
  destroyRenderer(runtime.renderer);
}
