import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';
import FRAGMENT from '../../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ProceduralDiskPipelineOptions } from '../../@types/ProceduralDiskPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../../services/gpu/lib/blendStates';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { PROCEDURAL_DISK_VERTEX_LAYOUT } from '../layouts/proceduralDiskVertexLayout';
import { PROCEDURAL_DISK_LAYOUT } from '../layouts/proceduralDiskLayout';

/** Emissive, so additive: overlapping impostors accumulate in the HDR target. */
export function proceduralDiskPipeline(opts: ProceduralDiskPipelineOptions): RenderPipelineSpec {
  return {
    label: 'proceduralDisks-pipeline',
    layout: [PROCEDURAL_DISK_LAYOUT, FOCUS_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [PROCEDURAL_DISK_VERTEX_LAYOUT] },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
