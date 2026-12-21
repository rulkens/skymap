/** localBubblePipeline: the additive shell pipeline for one mesh dtype (position and normal buffers share its stride and format). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LocalBubblePipelineOptions } from '../../@types/LocalBubblePipelineOptions';
import SHELL from '../../../../../services/gpu/shaders/localBubble/shell.wesl?static';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { BYTES_PER_COMPONENT, COMPONENTS_PER_VERTEX } from '../../data/shellMeshFormat';
import { SHELL_VERTEX_FORMAT } from '../../data/shellVertexFormats';
import { LOCAL_BUBBLE_LAYOUT } from '../layouts/localBubbleLayout';

export function localBubblePipeline(opts: LocalBubblePipelineOptions): RenderPipelineSpec {
  const stride = BYTES_PER_COMPONENT[opts.dtype] * COMPONENTS_PER_VERTEX;
  const format = SHELL_VERTEX_FORMAT[opts.dtype];
  return {
    label: `local-bubble-pipeline-${opts.dtype}`,
    layout: [LOCAL_BUBBLE_LAYOUT],
    vertex: {
      module: SHELL,
      entryPoint: 'vs',
      buffers: [
        { arrayStride: stride, attributes: [{ shaderLocation: 0, offset: 0, format }] },
        { arrayStride: stride, attributes: [{ shaderLocation: 1, offset: 0, format }] },
      ],
    },
    fragment: {
      module: SHELL,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
