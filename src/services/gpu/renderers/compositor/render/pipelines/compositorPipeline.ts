// Vertex and fragment are split so each stage compiles a strictly-smaller module; both import
// their shared structs from `shaders/compositor/io.wesl` so the interface stays byte-identical.
import VERTEX from '../../../../shaders/compositor/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/compositor/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { CompositorOptions } from '../../../../../../@types/rendering/CompositorOptions';
import { COMPOSITE_BLENDS } from '../../data/compositeBlends.constants';
import { COMPOSITOR_LAYOUT } from '../layouts/compositorLayout';

/** Blend, target format and the FILM override are baked in: one pipeline per variant. */
export function compositorPipeline(opts: CompositorOptions): RenderPipelineSpec {
  const { blend, dstFormat, film } = opts;
  return {
    label: `compositor-pipeline-${blend}:${dstFormat}:${film ? 'film' : 'plain'}`,
    layout: [COMPOSITOR_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      constants: film ? { FILM: 1 } : undefined,
      targets: [{ format: dstFormat, blend: COMPOSITE_BLENDS[blend].blend }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
