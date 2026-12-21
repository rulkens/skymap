/** cloudShellPipeline: the shell's straight-alpha OVER pipeline; `cullMode` is the one variant, so the pair cannot cover different pixels. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { CloudShellPipelineOptions } from '../../@types/CloudShellPipelineOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/bodies/cloudShell/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/cloudShell/fragment.wesl?static';
import { CLOUD_SHELL_LAYOUT } from '../layouts/cloudShellLayout';
import { CLOUD_SHELL_VERTEX_LAYOUT } from '../layouts/cloudShellVertexLayout';

export function cloudShellPipeline(opts: CloudShellPipelineOptions): RenderPipelineSpec {
  return {
    label: opts.cullMode === 'back' ? 'cloudShell-pipeline-outside' : 'cloudShell-pipeline-inside',
    layout: [CLOUD_SHELL_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: CLOUD_SHELL_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: opts.targetFormat,
          blend: {
            color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode: opts.cullMode },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: false,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
