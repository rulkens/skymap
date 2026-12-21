import VERTEX from '../../../../../services/gpu/shaders/flow/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/flow/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { FlowFieldPipelineOptions } from '../../@types/FlowFieldPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { FLOW_RENDER_LAYOUT } from '../layouts/flowRenderLayout';

export function flowRibbonPipeline(opts: FlowFieldPipelineOptions): RenderPipelineSpec {
  return {
    label: 'flow-render',
    layout: [FLOW_RENDER_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vsTrail' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fsTrail',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
