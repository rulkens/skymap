/** debugLinePipeline: screen-aligned thick lines, premultiplied OVER, no depth: the route and gizmo must read even when sky content covers them. */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { DebugLinePipelineOptions } from '../../@types/DebugLinePipelineOptions';
import VERTEX from '../../../../shaders/debugLines/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/debugLines/fragment.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../lib/blendStates';
import { DEBUG_LINE_INSTANCE_LAYOUT } from '../../../../lib/debugLineInstanceLayout';
import { UNIT_QUAD_VERTEX_LAYOUT } from '../../../../lib/unitQuad';
import { DEBUG_LINE_LAYOUT } from '../layouts/debugLineLayout';

export function debugLinePipeline(opts: DebugLinePipelineOptions): RenderPipelineSpec {
  return {
    label: 'debug-line-pipeline',
    layout: [DEBUG_LINE_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [UNIT_QUAD_VERTEX_LAYOUT, DEBUG_LINE_INSTANCE_LAYOUT],
    },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
