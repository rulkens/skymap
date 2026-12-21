import type { PipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';
import type { Renderer } from '../../@types/rendering/Renderer';

/**
 * One row's slice of a renderer that serves several rows: it names the specs that row fetches,
 * so the row declares its facet and never the parent's whole set. The parent owns the GPU
 * resources, so `destroy` is a no-op. A function is read on each ask, for a set that follows the
 * parent's own state.
 */
export function rendererFacet(
  label: string,
  specs: readonly PipelineSpec[] | (() => readonly PipelineSpec[]),
): Renderer {
  return {
    label,
    get pipelineSpecs() {
      return typeof specs === 'function' ? specs() : specs;
    },
    destroy() {},
  };
}
