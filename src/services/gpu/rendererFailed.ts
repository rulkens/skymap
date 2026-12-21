import { compilePipeline } from '../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import type { Renderer } from '../../@types/rendering/Renderer';

/**
 * True once any of `renderer`'s specs failed to compile. A failure is never retried
 * (`compilePipeline`), so callers skip the renderer for good instead of voting LOADING, which
 * would keep the loop ticking forever.
 */
export function rendererFailed(device: GPUDevice, renderer: Renderer): boolean {
  for (const spec of Object.values(renderer.pipelines)) {
    if (spec !== undefined && compilePipeline(device, spec).failed) return true;
  }
  return false;
}
