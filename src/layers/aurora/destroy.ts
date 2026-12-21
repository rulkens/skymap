/** destroy — WebGPU frees nothing on GC, so every handle is released by hand; the renderer
 *  frees the band it holds, the preview first since it draws from that band. */

import type { AuroraRuntime } from './@types/AuroraRuntime';

export function destroy(runtime: AuroraRuntime): void {
  runtime.preview.destroy();
  runtime.renderer.destroy();
  runtime.upsample.destroy();
}
