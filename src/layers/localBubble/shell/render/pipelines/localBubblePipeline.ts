/** localBubblePipeline: the additive shell pipeline for one mesh dtype (position and normal buffers share its stride and format). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LocalBubblePipelineOptions } from '../../@types/LocalBubblePipelineOptions';
import SHELL from '../../../../../services/gpu/shaders/localBubble/shell.wesl?static';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { LOCAL_BUBBLE_VERTEX_LAYOUTS } from '../layouts/localBubbleVertexLayout';
import { LOCAL_BUBBLE_LAYOUT } from '../layouts/localBubbleLayout';

export function localBubblePipeline(opts: LocalBubblePipelineOptions): RenderPipelineSpec {
  return {
    label: `local-bubble-pipeline-${opts.dtype}`,
    layout: [LOCAL_BUBBLE_LAYOUT],
    vertex: {
      module: SHELL,
      entryPoint: 'vs',
      buffers: LOCAL_BUBBLE_VERTEX_LAYOUTS[opts.dtype],
    },
    fragment: {
      module: SHELL,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
