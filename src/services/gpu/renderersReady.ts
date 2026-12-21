import { pipelineReady } from '../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import type { Renderer } from '../../@types/rendering/Renderer';

/**
 * Whether every declared renderer's pipelines are compiled. Asks all of them, so each starts
 * compiling at once rather than one per frame. A missing renderer (not built yet) has none.
 */
export function renderersReady(
  device: GPUDevice,
  renderers: readonly (Renderer | null | undefined)[] | undefined,
): boolean {
  let ready = true;
  for (const renderer of renderers ?? []) {
    if (!renderer) continue;
    for (const spec of renderer.pipelineSpecs) if (!pipelineReady(device, spec)) ready = false;
  }
  return ready;
}
