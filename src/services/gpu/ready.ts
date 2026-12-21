import { compilePipeline } from '../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import type { LegacyRenderer } from '../../@types/rendering/LegacyRenderer';
import type { ReadyView } from '../../@types/rendering/ReadyView';
import type { Renderer } from '../../@types/rendering/Renderer';

const views = new WeakMap<Renderer, object>();

/**
 * `renderer` with its compiled pipelines attached, or null until every spec is compiled. Asking
 * starts any compile not yet started, so a caller that asks every frame costs nothing extra.
 * The view is built once per renderer; it shares the renderer's `resources` object, so a
 * resource a function swaps is seen through it.
 *
 * Phase 3 removes the LegacyRenderer branch: until then an unconverted renderer (its specs in
 * a `pipelineSpecs` array, possibly a getter that follows its state) is its own ready view.
 */
export function ready<T extends Renderer | LegacyRenderer>(
  device: GPUDevice,
  renderer: T,
): ReadyView<T> | null {
  if ('pipelineSpecs' in renderer) {
    let allReady = true;
    for (const spec of renderer.pipelineSpecs) {
      if (compilePipeline(device, spec).value === null) allReady = false;
    }
    return allReady ? (renderer as ReadyView<T>) : null;
  }
  const cached = views.get(renderer);
  if (cached) return cached as ReadyView<T>;
  const pipelines: Record<string, GPURenderPipeline | GPUComputePipeline | null> = {};
  let allReady = true;
  for (const [name, spec] of Object.entries(renderer.specs)) {
    // An optional spec a device does not need (`undefined`) declares no pipeline.
    if (spec === undefined) continue;
    pipelines[name] = compilePipeline(device, spec).value;
    if (pipelines[name] === null) allReady = false;
  }
  if (!allReady) return null;
  const view = { ...renderer, pipelines };
  views.set(renderer, view);
  return view as ReadyView<T>;
}
