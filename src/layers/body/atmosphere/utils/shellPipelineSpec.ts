import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { SHELL_LAYOUT } from '../render/layouts/shellLayout';
import { SHELL_VERTEX_LAYOUT } from '../render/layouts/shellVertexLayout';
import SHELL_VERTEX from '../../../../services/gpu/shaders/atmosphere/shell/vertex.wesl?static';
import SHELL_FRAGMENT from '../../../../services/gpu/shaders/atmosphere/shell/fragment.wesl?static';

// The draws differ ONLY in fragment entry point and blend; any drift in cull mode
// would make them cover different pixels and double-count or drop the limb.
// NO depthStencil for the main view: the step SAMPLES `foreground:0`'s depth rather than
// attaching it, and a pipeline naming a depth format is rejected by a pass that has none.
// A probe face attaches one, so the probe pair names it.
export function shellPipelineSpec(
  label: string,
  entryPoint: string,
  targetFormat: GPUTextureFormat,
  blend: GPUBlendState,
  depthStencil?: GPUDepthStencilState,
  fragmentModule: ShaderSource = SHELL_FRAGMENT,
): RenderPipelineSpec {
  return {
    label,
    layout: [SHELL_LAYOUT],
    vertex: { module: SHELL_VERTEX, entryPoint: 'vs', buffers: SHELL_VERTEX_LAYOUT },
    fragment: { module: fragmentModule, entryPoint, targets: [{ format: targetFormat, blend }] },
    primitive: {
      topology: 'triangle-list',
      // Both walls: the fragment splits duty by front_facing (see `fragment.wesl`).
      frontFace: 'ccw',
      cullMode: 'none',
    },
    ...(depthStencil === undefined ? {} : { depthStencil }),
  };
}
