import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';
import PICK_FRAGMENT from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ProceduralDiskPickPipelineOptions } from '../../@types/ProceduralDiskPickPipelineOptions';
import { resolveDepthCompare } from '../../../../../../utils/gpu/resolveDepthCompare';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { QUAD_INSTANCE_BUFFER } from '../../../quad/render/layouts/quadInstanceVertexLayout';
import { PROCEDURAL_DISK_LAYOUT } from '../layouts/proceduralDiskLayout';

/** Front-most wins, as the galaxy and ring picks do; the depth attachment is shared across the pick pass's draws. */
export function proceduralDiskPickPipeline(
  opts: ProceduralDiskPickPipelineOptions,
): RenderPipelineSpec {
  return {
    label: 'proceduralDisks-pick-pipeline',
    layout: [PROCEDURAL_DISK_LAYOUT, FOCUS_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [QUAD_INSTANCE_BUFFER] },
    // r32uint takes no blend.
    fragment: { module: PICK_FRAGMENT, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: 'depth24plus',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
